import pytest
from pydantic import ValidationError
from sqlalchemy import text

from backend.app.core.config import Settings, settings
from backend.app.core.limiter import limiter
from backend.app.db import engine
from backend.tests.conftest import PASSWORD


@pytest.fixture
def limits_on():
    limiter.reset()
    limiter.enabled = True
    yield
    limiter.enabled = False
    limiter.reset()


async def test_health(client):
    assert (await client.get("/health")).status_code == 200
    assert (await client.get("/health/ready")).status_code == 200


async def test_not_ready_without_tables(client):
    async with engine.begin() as conn:
        await conn.execute(text("ALTER TABLE orders RENAME TO orders_away"))
    try:
        assert (await client.get("/health/ready")).status_code == 503
    finally:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE orders_away RENAME TO orders"))


@pytest.mark.parametrize(
    "secret",
    ["dev-only-change-me-before-any-public-deploy", "dev-compose-secret-change-me", "short"],
)
def test_published_or_short_secret_stops_the_app(secret):
    with pytest.raises(ValidationError):
        Settings(_env_file=None, ENVIRONMENT="development", SECRET_KEY=secret)


def test_production_needs_a_secret_and_development_makes_its_own():
    with pytest.raises(ValidationError):
        Settings(_env_file=None, ENVIRONMENT="production", SECRET_KEY="")
    first = Settings(_env_file=None, ENVIRONMENT="development", SECRET_KEY="")
    second = Settings(_env_file=None, ENVIRONMENT="development", SECRET_KEY="")
    assert first.SECRET_KEY != second.SECRET_KEY


def test_demo_mode_is_off_unless_asked_for(monkeypatch):
    monkeypatch.delenv("DEMO_MODE")
    assert Settings(_env_file=None).DEMO_MODE is False


async def test_both_login_routes_share_one_limit(client, customer, limits_on, monkeypatch):
    monkeypatch.setattr(settings, "DEMO_MODE", False)
    codes = []
    for _ in range(6):
        body = {"email": customer.email, "password": "wrong"}
        codes.append((await client.post("/api/v1/auth/login", json=body)).status_code)
        form = {"username": customer.email, "password": "wrong"}
        codes.append((await client.post("/api/v1/auth/login-form", data=form)).status_code)
    assert codes == [400] * 10 + [429] * 2


async def test_demo_visitor_can_keep_switching_accounts(client, customer, limits_on):
    body = {"email": customer.email, "password": PASSWORD}
    codes = {(await client.post("/api/v1/auth/login", json=body)).status_code for _ in range(20)}
    assert codes == {200}


async def test_reset_password_is_limited(client, limits_on):
    body = {"token": "guess", "new_password": "Guessing-1"}
    codes = [
        (await client.post("/api/v1/auth/reset-password", json=body)).status_code for _ in range(6)
    ]
    assert codes == [400] * 5 + [429]
