import jwt
import pytest

from backend.app.core.config import settings
from backend.tests.conftest import PASSWORD, auth_header


def token_in(body: str) -> str:
    return body.rsplit("token=", 1)[1]


async def register(client, email="ngozi@example.com", password=PASSWORD):
    return await client.post(
        "/api/v1/auth/register", json={"name": "Ngozi", "email": email, "password": password}
    )


async def log_in(client, email, password=PASSWORD):
    return await client.post("/api/v1/auth/login", json={"email": email, "password": password})


async def test_register_cannot_login_until_verified(client, outbox):
    assert (await register(client)).status_code == 201
    assert (await log_in(client, "ngozi@example.com")).status_code == 403

    token = token_in(outbox[0][2])
    verified = await client.post("/api/v1/auth/verify-email", json={"token": token})
    assert verified.status_code == 200
    ok = await log_in(client, "ngozi@example.com")
    assert ok.status_code == 200
    assert ok.json()["role"] == "USER"


async def test_duplicate_email_rejected(client):
    assert (await register(client)).status_code == 201
    assert (await register(client, email="NGOZI@example.com")).status_code == 409


@pytest.mark.parametrize("password", ["password", "password1", "12345678!", "sh0rt!"])
async def test_weak_password_rejected(client, password):
    assert (await register(client, password=password)).status_code in (400, 422)


@pytest.mark.parametrize(
    "password", ["Correct-Horse-9", "under_score_1", "p4ss.word", "pässwörd9€"]
)
async def test_any_symbol_counts_as_special(client, password):
    assert (await register(client, password=password)).status_code == 201


async def test_password_longer_than_bcrypt_reads_is_refused(client):
    response = await register(client, password="a1!" + "x" * 80)
    assert response.status_code == 400
    assert "72 bytes" in response.json()["detail"]


async def test_forgot_password_does_not_reveal_accounts(client, customer):
    missing = await client.post(
        "/api/v1/auth/forgot-password", json={"email": "nobody@example.com"}
    )
    present = await client.post("/api/v1/auth/forgot-password", json={"email": customer.email})
    assert missing.status_code == present.status_code == 200
    assert missing.json() == present.json()


async def test_invalid_reset_token_rejected(client):
    response = await client.post(
        "/api/v1/auth/reset-password", json={"token": "nope", "new_password": PASSWORD}
    )
    assert response.status_code == 400


async def test_reset_ends_old_logins_and_works_once(client, customer, outbox):
    old_login = await auth_header(client, customer.email)
    await client.post("/api/v1/auth/forgot-password", json={"email": customer.email})
    reset = {"token": token_in(outbox[0][2]), "new_password": "Brand-New-1"}

    assert (await client.post("/api/v1/auth/reset-password", json=reset)).status_code == 200
    assert (await client.get("/api/v1/users/me", headers=old_login)).status_code == 401
    assert (await log_in(client, customer.email)).status_code == 400
    assert (await log_in(client, customer.email, "Brand-New-1")).status_code == 200
    assert (await client.post("/api/v1/auth/reset-password", json=reset)).status_code == 400


async def test_changing_password_ends_old_logins(client, customer):
    headers = await auth_header(client, customer.email)
    change = {"password": "Brand-New-1", "current_password": PASSWORD}
    changed = await client.patch("/api/v1/users/me", json=change, headers=headers)
    assert changed.status_code == 200
    assert (await client.get("/api/v1/users/me", headers=headers)).status_code == 401


@pytest.mark.parametrize("change", [{"password": "Brand-New-1"}, {"email": "new@example.com"}])
async def test_password_and_email_need_the_current_password(client, customer, change):
    headers = await auth_header(client, customer.email)
    for attempt in (change, change | {"current_password": "wrong"}):
        response = await client.patch("/api/v1/users/me", json=attempt, headers=headers)
        assert response.status_code == 403


async def test_new_email_counts_only_once_confirmed(client, customer, outbox):
    headers = await auth_header(client, customer.email)
    change = {"email": "New@example.com", "current_password": PASSWORD}
    changed = (await client.patch("/api/v1/users/me", json=change, headers=headers)).json()
    assert changed["email"] == customer.email
    assert changed["pending_email"] == "new@example.com"

    address, _, body = outbox[0]
    assert address == "new@example.com"
    await client.post("/api/v1/auth/verify-email", json={"token": token_in(body)})
    me = (await client.get("/api/v1/users/me", headers=headers)).json()
    assert (me["email"], me["pending_email"]) == ("new@example.com", None)


async def test_email_taken_while_waiting_to_be_confirmed(client, customer, outbox):
    headers = await auth_header(client, customer.email)
    change = {"email": "ngozi@example.com", "current_password": PASSWORD}
    await client.patch("/api/v1/users/me", json=change, headers=headers)
    await register(client, email="ngozi@example.com")
    response = await client.post(
        "/api/v1/auth/verify-email", json={"token": token_in(outbox[0][2])}
    )
    assert response.status_code == 409


async def test_token_signed_with_another_key_is_refused(client, admin):
    claims = {"sub": str(admin.id), "role": "ADMIN", "ver": 0, "exp": 9_999_999_999}
    for key, expected in (("dev-only-change-me-before-any-public-deploy", 401), (None, 200)):
        token = jwt.encode(claims, key or settings.SECRET_KEY, algorithm="HS256")
        response = await client.get(
            "/api/v1/admin/dashboard", headers={"Authorization": f"Bearer {token}"}
        )
        assert response.status_code == expected


async def test_user_cannot_hit_admin(client, customer):
    headers = await auth_header(client, customer.email)
    assert (await client.get("/api/v1/admin/dashboard", headers=headers)).status_code == 403


async def test_login_form_works_for_swagger(client, customer):
    form = {"username": customer.email, "password": PASSWORD}
    response = await client.post("/api/v1/auth/login-form", data=form)
    assert response.status_code == 200
    assert response.json()["access_token"]


async def test_profile_cannot_set_role_or_active(client, customer):
    headers = await auth_header(client, customer.email)
    body = {"name": "Ada Lovelace", "is_active": False, "role": "ADMIN"}
    me = (await client.patch("/api/v1/users/me", json=body, headers=headers)).json()
    assert (me["name"], me["role"], me["is_active"]) == ("Ada Lovelace", "USER", True)


@pytest.mark.parametrize("field", ["name", "email", "password"])
async def test_required_profile_fields_cannot_be_null(client, customer, field):
    headers = await auth_header(client, customer.email)
    response = await client.patch("/api/v1/users/me", json={field: None}, headers=headers)
    assert response.status_code == 422


async def test_phone_can_be_cleared(client, customer):
    headers = await auth_header(client, customer.email)
    me = await client.patch("/api/v1/users/me", json={"phone": None}, headers=headers)
    assert me.json()["phone"] is None
