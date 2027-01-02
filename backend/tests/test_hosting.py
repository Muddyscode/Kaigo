"""What only matters once Kaigo is on the public internet."""

import asyncio
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select, update

from backend.app.core.config import Settings, settings
from backend.app.core.limiter import visitor_address
from backend.app.db import SessionLocal
from backend.app.main import app
from backend.app.models import FuelStock, Order, OrderStatus, User, UserRole
from backend.app.services import demo
from backend.app.web import serve_web_app
from backend.tests.conftest import PASSWORD, add_user, auth_header, in_stock


@pytest.mark.parametrize(
    ("given", "used"),
    [
        (
            "postgres://u:p%40ss@db.host/kaigo?sslmode=require&channel_binding=require",
            "postgresql+asyncpg://u:p%40ss@db.host/kaigo?ssl=require",
        ),
        ("postgresql://u:p@db.host:5432/kaigo", "postgresql+asyncpg://u:p@db.host:5432/kaigo"),
        ("sqlite+aiosqlite:///./kaigo_dev.db", "sqlite+aiosqlite:///./kaigo_dev.db"),
    ],
)
def test_database_address_can_be_pasted_as_the_host_shows_it(given, used):
    assert used == Settings(DATABASE_URL=given, SECRET_KEY="x" * 40).DATABASE_URL


@pytest.mark.parametrize(
    ("hops", "forwarded", "expected"),
    [
        (0, "1.1.1.1", "9.9.9.9"),  # no proxy, so the header is only the visitor's claim
        (1, "6.6.6.6, 1.1.1.1", "1.1.1.1"),  # 6.6.6.6 was made up to dodge the limit
        (2, "6.6.6.6, 1.1.1.1, 10.0.0.1", "1.1.1.1"),
        (1, "", "9.9.9.9"),
    ],
)
def test_visitor_address_cannot_be_invented(monkeypatch, hops, forwarded, expected):
    monkeypatch.setattr(settings, "PROXY_HOPS", hops)
    request = SimpleNamespace(
        headers={"x-forwarded-for": forwarded}, client=SimpleNamespace(host="9.9.9.9")
    )
    assert visitor_address(request) == expected


def visit(site: FastAPI) -> AsyncClient:
    return AsyncClient(transport=ASGITransport(app=site), base_url="http://test")


@pytest.fixture
def site(tmp_path) -> FastAPI:
    web = tmp_path / "web"
    (web / "img").mkdir(parents=True)
    (web / "index.html").write_text("the front page")
    (web / "app.html").write_text("the app")
    (web / "img" / "cap.webp").write_text("a cap")
    (tmp_path / "secret").write_text("private")
    site = FastAPI()
    serve_web_app(site, str(web))
    return site


async def test_web_app_is_served_without_leaking_files(site):
    async with visit(site) as visitor:
        assert (await visitor.get("/")).text == "the front page"
        assert (await visitor.get("/app/orders/7")).text == "the app"
        picture = await visitor.get("/img/cap.webp")
        assert (picture.text, "max-age" in picture.headers["cache-control"]) == ("a cap", True)
        for missing in ("/api/v1/nothing", "/js/from-an-older-version.js"):
            assert (await visitor.get(missing)).status_code == 404
        assert (await visitor.get("/%2e%2e/secret")).text == "the app"


async def test_a_page_the_browser_already_has_is_not_sent_again(site):
    async with visit(site) as visitor:
        tag = (await visitor.get("/")).headers["etag"]
        for known in (tag, f"W/{tag}"):
            again = await visitor.get("/", headers={"If-None-Match": known})
            assert (again.status_code, again.content) == (304, b"")
        assert (await visitor.get("/", headers={"If-None-Match": '"old"'})).status_code == 200


async def test_a_visitor_during_start_up_waits_instead_of_seeing_an_error(client, monkeypatch):
    database = asyncio.Event()
    monkeypatch.setattr(app.state, "preparing", asyncio.create_task(database.wait()), raising=False)
    assert (await client.get("/health")).status_code == 200
    early = asyncio.create_task(client.get("/api/v1/catalog"))
    await asyncio.sleep(0.05)
    assert not early.done()
    database.set()
    assert (await early).status_code == 200


async def shared_account(name: str, email: str, role: UserRole) -> User:
    user = await add_user(name, role)
    async with SessionLocal() as db:
        await db.execute(update(User).where(User.id == user.id).values(email=email))
        await db.commit()
    return user


async def test_a_visitor_cannot_lock_others_out_of_the_demo(shop, client, monkeypatch):
    shared = await shared_account("Shared", "user@example.com", UserRole.USER)
    headers = await auth_header(client, "user@example.com")
    change = {"password": "Mine-Now-123", "current_password": PASSWORD}
    response = await client.patch("/api/v1/users/me", json=change, headers=headers)
    assert response.status_code == 403
    off = f"/admin/users/{shared.id}/deactivate"
    assert (await shop.post("admin", off)).status_code == 403
    monkeypatch.setattr(settings, "DEMO_MODE", False)
    assert (await shop.post("admin", off)).status_code == 200


async def test_what_visitors_leave_is_removed_after_a_day(shop, customer, driver):
    shared = await shared_account("Shared", "user@example.com", UserRole.USER)
    old, new = await shop.started_order(), await shop.paid_order()
    recent = await add_user("Recent", UserRole.USER)
    two_days_ago = datetime.now(UTC) - timedelta(days=2)
    async with SessionLocal() as db:
        await db.execute(update(Order).where(Order.id == old).values(created_at=two_days_ago))
        await db.execute(update(User).where(User.id != recent.id).values(created_at=two_days_ago))
        await db.execute(update(FuelStock).values(quantity=3))
        await db.commit()
        await demo.tidy(db)
        orders = set((await db.execute(select(Order.id))).scalars())
        people = set((await db.execute(select(User.id))).scalars())
    assert orders == {new}
    # The customer still has an order from today. The driver has nothing left, so goes.
    assert {shared.id, recent.id, customer.id} <= people
    assert driver.id not in people
    assert await in_stock() == demo.FULL_TANK


async def test_demo_opens_on_a_busy_evening(shop):
    for name, email, role, _ in demo.ACCOUNTS:
        await shared_account(name, email, role)
    async with SessionLocal() as db:
        await db.execute(update(FuelStock).values(quantity=demo.FULL_TANK))
        await demo.tidy(db)
        await demo.tidy(db)  # a second time adds nothing
        orders = list(await db.scalars(select(Order)))
        assert len(orders) == len(demo.NEIGHBOURS)
        waiting = [order for order in orders if order.status is OrderStatus.PAID]
        assert len(waiting) == 2
        # Yesterday's evening goes, and a new one takes its place.
        two_days_ago = datetime.now(UTC) - timedelta(days=2)
        await db.execute(update(Order).values(created_at=two_days_ago))
        await db.commit()
    async with SessionLocal() as db:
        await demo.tidy(db)
        today = await db.scalars(select(Order.created_at))
        assert all(placed_at > two_days_ago + timedelta(days=1) for placed_at in today)
