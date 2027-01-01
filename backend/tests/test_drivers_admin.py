import pytest

from backend.app.models import UserRole
from backend.tests.conftest import PASSWORD, add_user, auth_header, in_stock


async def test_assign_pending_rejected(shop):
    assert (await shop.assign(await shop.order())).status_code == 409


async def test_reject_returns_the_job_and_tells_admins(shop, admin, outbox):
    order_id = await shop.assigned_order()
    rejected = await shop.post("driver", f"/drivers/orders/{order_id}/reject")
    assert rejected.json()["status"] == "PAID"
    assert rejected.json()["driver_id"] is None
    assert outbox[-1][:2] == (admin.email, f"Kaigo: order #{order_id} needs a driver")


async def test_driver_cannot_reject_after_starting(shop):
    order_id = await shop.assigned_order()
    await shop.post("driver", f"/drivers/orders/{order_id}/start")
    response = await shop.post("driver", f"/drivers/orders/{order_id}/reject")
    assert response.status_code == 409


async def test_driver_idor(shop, client):
    order_id = await shop.assigned_order()
    rival = await add_user("Rival", UserRole.DRIVER)
    headers = await auth_header(client, rival.email)
    for step in ("start", "reject", "deliver"):
        response = await client.post(f"/api/v1/drivers/orders/{order_id}/{step}", headers=headers)
        assert response.status_code == 404


async def test_driver_deliver_flow(shop):
    order_id = await shop.assigned_order()
    started = await shop.post("driver", f"/drivers/orders/{order_id}/start")
    assert started.json()["status"] == "IN_PROGRESS"
    for latitude in (6.4281, 6.4300):
        point = {"latitude": latitude, "longitude": 3.4219}
        moved = await shop.post("driver", f"/drivers/orders/{order_id}/location", json=point)
        assert moved.json()["last_latitude"] == latitude
    delivered = await shop.post("driver", f"/drivers/orders/{order_id}/deliver")
    assert delivered.json()["status"] == "DELIVERED"
    assert delivered.json()["delivered_at"]
    late = await shop.post("driver", f"/drivers/orders/{order_id}/location", json=point)
    assert late.status_code == 409


async def test_driver_sees_who_to_call_and_the_customer_does_not_need_it(shop):
    order_id = await shop.assigned_order()
    [job] = (await shop.get("driver", "/drivers/orders")).json()
    assert (job["customer_name"], job["customer_phone"]) == ("Ada", "+234 800 111 1111")
    assert (await shop.get("customer", f"/orders/{order_id}")).json()["customer_phone"] is None


@pytest.mark.parametrize("started", [False, True])
async def test_admin_can_give_a_job_to_another_driver(shop, started):
    order_id = await shop.assigned_order()
    if started:
        await shop.post("driver", f"/drivers/orders/{order_id}/start")
    second = await add_user("Second", UserRole.DRIVER)
    assert (await shop.assign(order_id, second.id)).status_code == 409
    assert (await shop.post("admin", f"/admin/orders/{order_id}/unassign")).status_code == 200
    assert (await shop.assign(order_id, second.id)).json()["driver_id"] == second.id
    gone = await shop.post("driver", f"/drivers/orders/{order_id}/deliver")
    assert gone.status_code == 404


async def test_switching_off_a_driver_frees_their_jobs(shop, client, driver):
    waiting, started = await shop.assigned_order(), await shop.assigned_order()
    await shop.post("driver", f"/drivers/orders/{started}/start")
    off = await shop.post("admin", f"/admin/users/{driver.id}/deactivate")
    assert off.json()["is_active"] is False
    assert [await shop.status(o) for o in (waiting, started)] == ["PAID", "PAID"]
    assert (await shop.get("driver", "/drivers/orders")).status_code == 401
    assert (await shop.assign(waiting)).status_code == 404

    await shop.post("admin", f"/admin/users/{driver.id}/reactivate")
    assert (await shop.assign(waiting)).status_code == 200
    assert (await shop.get("driver", "/drivers/orders")).status_code == 401  # must sign in again
    await auth_header(client, driver.email)


async def test_last_admin_cannot_deactivate(shop, admin):
    response = await shop.post("admin", f"/admin/users/{admin.id}/deactivate")
    assert response.status_code == 409


async def test_create_driver(shop, client):
    body = {"name": "Emeka", "email": "emeka@example.com", "password": PASSWORD}
    assert (await shop.post("admin", "/admin/drivers", json=body)).status_code == 201
    assert (await shop.post("admin", "/admin/drivers", json=body)).status_code == 409
    await auth_header(client, "emeka@example.com")


async def test_dashboard_adds_up(shop):
    delivered = await shop.assigned_order()
    for step in ("start", "deliver"):
        await shop.post("driver", f"/drivers/orders/{delivered}/{step}")
    await shop.order()
    board = (await shop.get("admin", "/admin/dashboard")).json()
    assert board["orders_by_status"]["DELIVERED"] == 1
    assert board["orders_by_status"]["PENDING"] == 1
    assert board["orders_by_status"]["CANCELLED"] == 0
    assert board["delivered"] == [{"fuel_type": "PETROL_PMS", "quantity": 20, "unit": "L"}]
    assert (board["customers"], board["active_drivers"]) == (1, 1)
    assert board["recent_actions"][0]["admin_name"] == "Chidi"


@pytest.mark.parametrize("quantity", ["Infinity", "NaN", -1, 1e12, 1.234])
async def test_impossible_stock_rejected(shop, quantity):
    response = await shop.client.put(
        "/api/v1/admin/stock/PETROL_PMS",
        json={"quantity": quantity},
        headers=await shop.as_("admin"),
    )
    assert response.status_code == 422


async def test_set_stock(shop):
    response = await shop.client.put(
        "/api/v1/admin/stock/PETROL_PMS",
        json={"quantity": 500.5},
        headers=await shop.as_("admin"),
    )
    assert response.json() == {"fuel_type": "PETROL_PMS", "quantity": 500.5, "unit": "L"}
    assert float(await in_stock()) == 500.5
