import os
from datetime import datetime, timedelta, timezone

os.environ["TESTING"] = "true"
os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"
os.environ["SECRET_KEY"] = "test-secret-key-kaigo-please-ignore"
os.environ["DEMO_PAYMENTS"] = "true"
os.environ["SMTP_HOST"] = ""
os.environ["PAYSTACK_SECRET_KEY"] = "sk_test_kaigo_webhook"
os.environ["FRONTEND_ORIGIN"] = "http://test"

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from backend.app.core.security import hash_password
from backend.app.db import Base, SessionLocal, engine
from backend.app.main import app
from backend.app.models import FuelStock, FuelType, User, UserRole

PASSWORD = "KaigoDev1!"


@pytest.fixture(autouse=True)
async def _schema():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with SessionLocal() as db:
        db.add(FuelStock(fuel_type=FuelType.PETROL_PMS, quantity_liters=10_000))
        db.add(FuelStock(fuel_type=FuelType.DIESEL_AGO, quantity_liters=10_000))
        await db.commit()
    yield
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest.fixture
async def client():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


async def _insert_user(*, name: str, email: str, role: UserRole, verified: bool = True) -> User:
    async with SessionLocal() as db:
        user = User(
            name=name,
            email=email,
            password_hash=hash_password(PASSWORD),
            role=role,
            is_verified=verified,
            is_active=True,
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)
        return user


@pytest.fixture
async def customer():
    return await _insert_user(name="Ada", email="ada@example.com", role=UserRole.USER)


@pytest.fixture
async def driver():
    return await _insert_user(name="Bola", email="bola@example.com", role=UserRole.DRIVER)


@pytest.fixture
async def admin():
    return await _insert_user(name="Chidi", email="chidi@example.com", role=UserRole.ADMIN)


async def auth_header(client: AsyncClient, email: str) -> dict[str, str]:
    response = await client.post("/api/v1/auth/login", json={"email": email, "password": PASSWORD})
    assert response.status_code == 200, response.text
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def future_schedule() -> str:
    return (datetime.now(timezone.utc) + timedelta(hours=2)).isoformat()
