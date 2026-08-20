from backend.app.core.security import hash_token
from backend.app.db import SessionLocal
from backend.app.models import User
from backend.tests.conftest import PASSWORD
from sqlalchemy import select


async def test_register_cannot_login_until_verified(client):
    created = await client.post(
        "/api/v1/auth/register",
        json={"name": "Ngozi", "email": "ngozi@example.com", "password": PASSWORD},
    )
    assert created.status_code == 201
    denied = await client.post(
        "/api/v1/auth/login",
        json={"email": "ngozi@example.com", "password": PASSWORD},
    )
    assert denied.status_code == 403

    async with SessionLocal() as db:
        user = (await db.execute(select(User).where(User.email == "ngozi@example.com"))).scalar_one()
        # Token is hashed; mint a known token by overwriting for the verify endpoint.
        raw = "verify-token-for-tests"
        user.verification_token_hash = hash_token(raw)
        await db.commit()

    verified = await client.get("/api/v1/auth/verify-email", params={"token": raw})
    assert verified.status_code == 200
    ok = await client.post(
        "/api/v1/auth/login",
        json={"email": "ngozi@example.com", "password": PASSWORD},
    )
    assert ok.status_code == 200
    body = ok.json()
    assert body["role"] == "USER"
    assert "access_token" in body


async def test_duplicate_email_rejected(client):
    payload = {"name": "Ngozi", "email": "dup@example.com", "password": PASSWORD}
    assert (await client.post("/api/v1/auth/register", json=payload)).status_code == 201
    again = await client.post("/api/v1/auth/register", json=payload)
    assert again.status_code == 400


async def test_weak_password_rejected(client):
    response = await client.post(
        "/api/v1/auth/register",
        json={"name": "Weak", "email": "weak@example.com", "password": "password"},
    )
    assert response.status_code == 400


async def test_forgot_password_does_not_reveal_accounts(client):
    missing = await client.post("/api/v1/auth/forgot-password", json={"email": "nobody@example.com"})
    present = await client.post("/api/v1/auth/forgot-password", json={"email": "ada@example.com"})
    assert missing.status_code == 200
    assert present.status_code == 200
    assert missing.json()["message"] == present.json()["message"]


async def test_invalid_reset_token_rejected(client):
    response = await client.post(
        "/api/v1/auth/reset-password",
        json={"token": "nope", "new_password": PASSWORD},
    )
    assert response.status_code == 400


async def test_user_cannot_hit_admin(client, customer):
    login = await client.post(
        "/api/v1/auth/login", json={"email": customer.email, "password": PASSWORD}
    )
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    response = await client.get("/api/v1/admin/dashboard", headers=headers)
    assert response.status_code == 403
