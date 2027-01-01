import hashlib
import hmac
import json
import os
from datetime import UTC, datetime, timedelta
from decimal import Decimal

# Set before the app is imported, because settings are read once.
os.environ |= {
    "ENVIRONMENT": "test",
    "DATABASE_URL": os.environ.get("TEST_DATABASE_URL", "sqlite+aiosqlite:///:memory:"),
    "SECRET_KEY": "test-secret-key-kaigo-please-ignore",
    "BCRYPT_ROUNDS": "4",
    "DEMO_MODE": "true",
    "SMTP_HOST": "",
    "PAYSTACK_SECRET_KEY": "sk_test_kaigo_webhook",
    "PAYSTACK_WEBHOOK_SECRET": "",
    "FRONTEND_ORIGIN": "http://test",
}

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from backend.app.core.config import settings
from backend.app.core.security import _hash
from backend.app.db import Base, SessionLocal, engine
from backend.app.main import app
from backend.app.models import FuelStock, FuelType, Order, Payment, User, UserRole
from backend.app.services import notifications

PASSWORD = "KaigoDev1!"
PASSWORD_HASH = _hash(PASSWORD)
STARTING_QUANTITY = Decimal("10000")

on_postgres = settings.DATABASE_URL.startswith("postgresql")


@pytest.fixture(autouse=True)
async def _schema():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    async with SessionLocal() as db:
        db.add_all(FuelStock(fuel_type=f, quantity=STARTING_QUANTITY) for f in FuelType)
        await db.commit()
    yield
    await notifications.drain()


@pytest.fixture
async def client():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        yield ac


@pytest.fixture
def outbox(monkeypatch):
    """Every email the app sends, as (address, subject, body)."""
    sent: list[tuple[str, str, str]] = []
    for module in ("accounts", "failed_delivery", "orders", "payments"):
        monkeypatch.setattr(
            f"backend.app.services.{module}.send_email", lambda *email: sent.append(email)
        )
    return sent


async def add_user(name: str, role: UserRole, **fields) -> User:
    async with SessionLocal() as db:
        user = User(
            name=name,
            email=f"{name.lower()}@example.com",
            password_hash=PASSWORD_HASH,
            role=role,
            is_verified=True,
            **fields,
        )
        db.add(user)
        await db.commit()
        return user


@pytest.fixture
async def customer():
    return await add_user("Ada", UserRole.USER, phone="+234 800 111 1111")


@pytest.fixture
async def driver():
    return await add_user("Bola", UserRole.DRIVER)


@pytest.fixture
async def admin():
    return await add_user("Chidi", UserRole.ADMIN)


async def auth_header(client: AsyncClient, email: str, password: str = PASSWORD) -> dict[str, str]:
    response = await client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def future_schedule() -> str:
    return (datetime.now(UTC) + timedelta(hours=2)).isoformat()


def order_body(**overrides) -> dict:
    return {
        "fuel_type": "PETROL_PMS",
        "quantity": 20,
        "delivery_address": "12 Admiralty Way, Lekki Phase 1",
        "scheduled_time": future_schedule(),
    } | overrides


class Shop:
    """The steps most tests need before they get to their point."""

    def __init__(self, client: AsyncClient, customer: User, driver: User, admin: User):
        self.client, self.driver_id = client, driver.id
        self._people = {"customer": customer, "driver": driver, "admin": admin}
        self._headers: dict[str, dict[str, str]] = {}

    def add(self, who: str, person: User) -> None:
        self._people[who] = person

    async def as_(self, who: str) -> dict[str, str]:
        if who not in self._headers:
            self._headers[who] = await auth_header(self.client, self._people[who].email)
        return self._headers[who]

    async def post(self, who: str, path: str, **kwargs):
        return await self.client.post(f"/api/v1{path}", headers=await self.as_(who), **kwargs)

    async def get(self, who: str, path: str):
        return await self.client.get(f"/api/v1{path}", headers=await self.as_(who))

    async def order(self, **overrides) -> int:
        response = await self.post("customer", "/orders", json=order_body(**overrides))
        assert response.status_code == 201, response.text
        return response.json()["id"]

    async def paid_order(self) -> int:
        order_id = await self.order()
        response = await self.post("customer", f"/payments/{order_id}/simulate")
        assert response.status_code == 200, response.text
        return order_id

    async def assigned_order(self) -> int:
        order_id = await self.paid_order()
        response = await self.assign(order_id)
        assert response.status_code == 200, response.text
        return order_id

    async def started_order(self) -> int:
        order_id = await self.assigned_order()
        response = await self.post("driver", f"/drivers/orders/{order_id}/start")
        assert response.status_code == 200, response.text
        return order_id

    async def fail(self, who: str, order_id: int, reason: str = "Nobody was there"):
        return await self.post(who, f"/drivers/orders/{order_id}/fail", json={"reason": reason})

    async def assign(self, order_id: int, driver_id: int | None = None):
        return await self.post(
            "admin", f"/admin/orders/{order_id}/assign/{driver_id or self.driver_id}"
        )

    async def status(self, order_id: int) -> str:
        return (await self.get("customer", f"/orders/{order_id}")).json()["status"]


@pytest.fixture
def shop(client, customer, driver, admin):
    return Shop(client, customer, driver, admin)


@pytest.fixture
async def second_driver(shop):
    """Also signs in through `shop`, as "second"."""
    second = await add_user("Efe", UserRole.DRIVER)
    shop.add("second", second)
    return second


# --- payments ----------------------------------------------------------------------------


@pytest.fixture
def paystack_api(monkeypatch):
    """Stands in for Paystack. Checkout always opens; `paid` holds what it says was paid."""
    paid: dict[str, dict] = {}

    async def call(method: str, path: str, **kwargs) -> dict:
        if path == "/transaction/initialize":
            return {"authorization_url": f"https://checkout.test/{kwargs['json']['reference']}"}
        return paid.get(path.rsplit("/", 1)[1], {"status": "abandoned"})

    monkeypatch.setattr("backend.app.services.paystack._call", call)
    return paid


async def open_checkout(shop: Shop, order_id: int) -> str:
    """Returns the payment reference, which is what Paystack would send back."""
    response = await shop.post("customer", f"/payments/{order_id}/checkout")
    assert response.status_code == 200, response.text
    return response.json()["payment_url"].rsplit("/", 1)[1]


def charge(reference: str, amount: int, currency: str = "NGN") -> bytes:
    data = {"reference": reference, "amount": amount, "currency": currency}
    return json.dumps({"event": "charge.success", "data": data}).encode()


async def send_webhook(client: AsyncClient, raw: bytes, signature: str | None = None):
    signature = signature or hmac.new(b"sk_test_kaigo_webhook", raw, hashlib.sha512).hexdigest()
    return await client.post(
        "/api/v1/payments/webhook", content=raw, headers={"x-paystack-signature": signature}
    )


# --- looking at the database directly ----------------------------------------------------


async def in_stock(fuel_type: FuelType = FuelType.PETROL_PMS) -> Decimal:
    async with SessionLocal() as db:
        stmt = select(FuelStock.quantity).where(FuelStock.fuel_type == fuel_type)
        return (await db.execute(stmt)).scalar_one()


async def payments_of(order_id: int) -> list[Payment]:
    async with SessionLocal() as db:
        stmt = select(Payment).where(Payment.order_id == order_id).order_by(Payment.id)
        return list((await db.execute(stmt)).scalars())


async def make_stale(order_id: int) -> None:
    async with SessionLocal() as db:
        order = await db.get(Order, order_id)
        order.created_at = datetime.now(UTC) - timedelta(hours=2)
        await db.commit()
