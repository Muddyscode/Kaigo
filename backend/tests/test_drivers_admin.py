from backend.app.core.security import hash_password
from backend.app.db import SessionLocal
from backend.app.models import User, UserRole
from backend.tests.conftest import PASSWORD, auth_header, future_schedule


def _order_body():
    return {
        "fuel_type": "DIESEL_AGO",
        "quantity_liters": 40,
        "delivery_address": "15 Akin Adesola Street, Victoria Island",
        "scheduled_time": future_schedule(),
    }


async def test_assign_pending_rejected(client, customer, driver, admin):
    user_headers = await auth_header(client, customer.email)
    created = await client.post("/api/v1/orders", json=_order_body(), headers=user_headers)
    admin_headers = await auth_header(client, admin.email)
    response = await client.post(
        f"/api/v1/admin/orders/{created.json()['id']}/assign/{driver.id}",
        headers=admin_headers,
    )
    assert response.status_code == 400


async def test_happy_path_assign_accept_reject_returns_paid(client, customer, driver, admin):
    user_headers = await auth_header(client, customer.email)
    created = await client.post("/api/v1/orders", json=_order_body(), headers=user_headers)
    order_id = created.json()["id"]
    await client.post(f"/api/v1/payments/{order_id}/simulate", headers=user_headers)
    admin_headers = await auth_header(client, admin.email)
    assigned = await client.post(
        f"/api/v1/admin/orders/{order_id}/assign/{driver.id}",
        headers=admin_headers,
    )
    assert assigned.status_code == 200
    assert assigned.json()["status"] == "ACCEPTED"
    driver_headers = await auth_header(client, driver.email)
    rejected = await client.post(f"/api/v1/drivers/orders/{order_id}/reject", headers=driver_headers)
    assert rejected.status_code == 200
    assert rejected.json()["status"] == "PAID"
    assert rejected.json()["driver_id"] is None


async def test_driver_idor(client, customer, driver, admin):
    user_headers = await auth_header(client, customer.email)
    created = await client.post("/api/v1/orders", json=_order_body(), headers=user_headers)
    order_id = created.json()["id"]
    await client.post(f"/api/v1/payments/{order_id}/simulate", headers=user_headers)
    admin_headers = await auth_header(client, admin.email)
    await client.post(f"/api/v1/admin/orders/{order_id}/assign/{driver.id}", headers=admin_headers)

    async with SessionLocal() as db:
        other = User(
            name="Rival",
            email="rival@example.com",
            password_hash=hash_password(PASSWORD),
            role=UserRole.DRIVER,
            is_verified=True,
            is_active=True,
        )
        db.add(other)
        await db.commit()
        await db.refresh(other)

    rival_headers = await auth_header(client, "rival@example.com")
    response = await client.post(f"/api/v1/drivers/orders/{order_id}/deliver", headers=rival_headers)
    assert response.status_code == 404


async def test_last_admin_cannot_deactivate(client, admin):
    headers = await auth_header(client, admin.email)
    response = await client.post(f"/api/v1/admin/users/{admin.id}/deactivate", headers=headers)
    assert response.status_code == 400


async def test_dashboard_counts(client, admin):
    headers = await auth_header(client, admin.email)
    response = await client.get("/api/v1/admin/dashboard", headers=headers)
    assert response.status_code == 200
    body = response.json()
    assert "orders_by_status" in body
    assert body["customers"] >= 0


async def test_driver_deliver_flow(client, customer, driver, admin):
    user_headers = await auth_header(client, customer.email)
    created = await client.post("/api/v1/orders", json=_order_body(), headers=user_headers)
    order_id = created.json()["id"]
    await client.post(f"/api/v1/payments/{order_id}/simulate", headers=user_headers)
    admin_headers = await auth_header(client, admin.email)
    await client.post(f"/api/v1/admin/orders/{order_id}/assign/{driver.id}", headers=admin_headers)
    driver_headers = await auth_header(client, driver.email)
    accepted = await client.post(f"/api/v1/drivers/orders/{order_id}/accept", headers=driver_headers)
    assert accepted.json()["status"] == "IN_PROGRESS"
    loc = await client.post(
        f"/api/v1/drivers/orders/{order_id}/location",
        json={"latitude": 6.4281, "longitude": 3.4219},
        headers=driver_headers,
    )
    assert loc.status_code == 200
    assert loc.json()["last_latitude"] == 6.4281
    delivered = await client.post(f"/api/v1/drivers/orders/{order_id}/deliver", headers=driver_headers)
    assert delivered.json()["status"] == "DELIVERED"
