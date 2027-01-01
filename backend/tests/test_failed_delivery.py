from sqlalchemy import select

from backend.app.db import SessionLocal
from backend.app.models import DriverLocation, PaymentStatus, UserRole
from backend.tests.conftest import (
    STARTING_QUANTITY,
    add_user,
    charge,
    in_stock,
    open_checkout,
    payments_of,
    send_webhook,
)
from backend.tests.test_payments import TOTAL


async def order_of(shop, order_id: int) -> dict:
    return (await shop.get("customer", f"/orders/{order_id}")).json()


async def fail_twice(shop, order_id: int) -> None:
    assert (await shop.fail("driver", order_id)).status_code == 204
    await shop.post("second", f"/drivers/orders/{order_id}/start")
    assert (await shop.fail("second", order_id, "The road is flooded")).status_code == 204


async def test_a_second_driver_is_sent(shop, second_driver, outbox):
    order_id = await shop.started_order()
    assert (await shop.fail("driver", order_id)).status_code == 204

    order = await order_of(shop, order_id)
    assert (order["status"], order["driver_name"]) == ("ACCEPTED", "Efe")
    assert [f["reason"] for f in order["failed_deliveries"]] == ["Nobody was there"]
    assert await in_stock() == STARTING_QUANTITY - 20  # still set aside for this customer
    assert {email[0] for email in outbox[-2:]} == {"efe@example.com", "ada@example.com"}

    await shop.post("second", f"/drivers/orders/{order_id}/start")
    assert (await shop.post("second", f"/drivers/orders/{order_id}/deliver")).status_code == 200
    assert (await order_of(shop, order_id))["refunded_kobo"] == 0


async def test_failing_twice_refunds_and_restocks(shop, second_driver, outbox):
    order_id = await shop.started_order()
    await fail_twice(shop, order_id)

    order = await order_of(shop, order_id)
    assert (order["status"], order["driver_id"]) == ("UNDELIVERED", None)
    assert (order["refunded_kobo"], order["refund_due_kobo"]) == (TOTAL, 0)
    assert await in_stock() == STARTING_QUANTITY
    assert "Your money has been returned" in outbox[-1][2]
    board = (await shop.get("admin", "/admin/dashboard")).json()
    assert (board["refunds_due"], board["revenue_kobo"]) == ([], 0)


async def test_nobody_else_working_refunds_straight_away(shop):
    order_id = await shop.started_order()
    await shop.fail("driver", order_id)
    assert (await order_of(shop, order_id))["status"] == "UNDELIVERED"


async def test_card_money_is_owed_until_someone_returns_it(
    shop, client, second_driver, paystack_api
):
    order_id = await shop.order()
    message = charge(await open_checkout(shop, order_id), TOTAL)
    await send_webhook(client, message)
    await shop.assign(order_id)
    await shop.post("driver", f"/drivers/orders/{order_id}/start")
    await fail_twice(shop, order_id)

    order = await order_of(shop, order_id)
    assert (order["refunded_kobo"], order["refund_due_kobo"]) == (0, TOTAL)
    [owed] = (await shop.get("admin", "/admin/dashboard")).json()["refunds_due"]
    assert (owed["order_id"], owed["received_kobo"]) == (order_id, TOTAL)


async def test_a_repeated_webhook_after_the_refund_changes_nothing(
    shop, client, second_driver, paystack_api
):
    """Otherwise a message Paystack sends again would have us return the money twice."""
    order_id = await shop.order()
    message = charge(await open_checkout(shop, order_id), TOTAL)
    await send_webhook(client, message)
    [payment] = await payments_of(order_id)
    async with SessionLocal() as db:
        payment.status = PaymentStatus.REFUNDED
        db.add(payment)
        await db.commit()
    assert (await send_webhook(client, message)).json()["status"] == "already_processed"
    assert [p.status for p in await payments_of(order_id)] == [PaymentStatus.REFUNDED]


async def test_the_freest_driver_is_chosen(shop, client, second_driver):
    busy_order = await shop.paid_order()
    await shop.assign(busy_order, second_driver.id)
    free = await add_user("Free", UserRole.DRIVER)
    await add_user("Off", UserRole.DRIVER, is_active=False)
    order_id = await shop.started_order()
    await shop.fail("driver", order_id)
    assert (await order_of(shop, order_id))["driver_id"] == free.id


async def test_the_next_driver_does_not_inherit_the_last_position(shop, second_driver):
    order_id = await shop.started_order()
    point = {"latitude": 6.4281, "longitude": 3.4219}
    await shop.post("driver", f"/drivers/orders/{order_id}/location", json=point)
    await shop.fail("driver", order_id)
    assert (await order_of(shop, order_id))["last_latitude"] is None
    async with SessionLocal() as db:
        assert (await db.execute(select(DriverLocation))).first() is None


async def test_only_a_delivery_on_its_way_can_fail(shop, second_driver):
    order_id = await shop.assigned_order()
    assert (await shop.fail("driver", order_id)).status_code == 409
    assert (await shop.fail("second", order_id)).status_code == 404
    await shop.post("driver", f"/drivers/orders/{order_id}/start")
    assert (await shop.fail("driver", order_id, "  ")).status_code == 422
