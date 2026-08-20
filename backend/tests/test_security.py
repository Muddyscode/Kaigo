from backend.tests.conftest import PASSWORD, auth_header


async def test_health(client):
    live = await client.get("/health")
    ready = await client.get("/health/ready")
    assert live.status_code == 200
    assert ready.status_code == 200


async def test_profile_cannot_set_role_or_active(client, customer):
    headers = await auth_header(client, customer.email)
    response = await client.patch(
        "/api/v1/users/me",
        json={"name": "Ada Lovelace", "is_active": False, "role": "ADMIN"},
        headers=headers,
    )
    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "Ada Lovelace"
    assert body["role"] == "USER"
    assert body["is_active"] is True


async def test_login_form_works_for_swagger(client, customer):
    response = await client.post(
        "/api/v1/auth/login-form",
        data={"username": customer.email, "password": PASSWORD},
    )
    assert response.status_code == 200
    assert response.json()["access_token"]
