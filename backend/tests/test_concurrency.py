"""Requests that arrive at the same moment.

SQLite runs one writer at a time and ignores row locks, so these mean something only on Postgres:

    TEST_DATABASE_URL=postgresql+asyncpg://... pytest backend/tests/test_concurrency.py

Each race is run many times, because one lucky order of events proves nothing.
"""

import asyncio
from collections import Counter

import pytest

from backend.app.db import SessionLocal
from backend.app.models import PaymentStatus, User, UserRole
from backend.app.services import accounts
from backend.app.services.orders import expire_unpaid
from backend.tests.conftest import (
    STARTING_QUANTITY,
    add_user,
    auth_header,
    charge,
    in_stock,
    make_stale,
    on_postgres,
    open_checkout,
    payments_of,
    send_webhook,
)
from backend.tests.test_payments import TOTAL

pytestmark = pytest.mark.skipif(not on_postgres, reason="needs Postgres row locks")

ROUNDS = 15


async def test_orders_together_never_oversell(shop):
    headers = await shop.as_("admin")
    body = {"quantity": 100}
    await shop.client.put("/api/v1/admin/stock/PETROL_PMS", json=body, headers=headers)
    await shop.as_("customer")
    from backend.tests.conftest import order_body

    body = order_body(quantity=30)
    results = await asyncio.gather(
        *(shop.post("customer", "/orders", json=body) for _ in range(25))
    )
    assert Counter(r.status_code for r in results) == {201: 3, 409: 22}
    assert await in_stock() == 10


async def test_cancelling_at_once_restocks_once(shop):
    for _ in range(ROUNDS):
        order_id = await shop.order()
        results = await asyncio.gather(
            *(shop.post("customer", f"/orders/{order_id}/cancel") for _ in range(4))
        )
        assert Counter(r.status_code for r in results) == {200: 1, 409: 3}
    assert await in_stock() == STARTING_QUANTITY


async def _assert_money_and_order_agree(shop, order_id: int) -> None:
    """Either the order is paid for, or it is cancelled and the money is owed back."""
    [payment] = await payments_of(order_id)
    outcome = (await shop.status(order_id), payment.status)
    assert outcome in {
        ("PAID", PaymentStatus.SUCCEEDED),
        ("CANCELLED", PaymentStatus.REFUND_DUE),
    }


async def test_payment_and_cancel_at_once(shop, client, paystack_api):
    for _ in range(ROUNDS):
        order_id = await shop.order()
        message = charge(await open_checkout(shop, order_id), TOTAL)
        webhook, _ = await asyncio.gather(
            send_webhook(client, message), shop.post("customer", f"/orders/{order_id}/cancel")
        )
        assert webhook.status_code == 200
        await _assert_money_and_order_agree(shop, order_id)


async def test_payment_and_expiry_at_once(shop, client, paystack_api):
    async def expire():
        async with SessionLocal() as db:
            await expire_unpaid(db)

    for _ in range(ROUNDS):
        order_id = await shop.order()
        message = charge(await open_checkout(shop, order_id), TOTAL)
        await make_stale(order_id)
        await asyncio.gather(send_webhook(client, message), expire())
        await _assert_money_and_order_agree(shop, order_id)


async def test_two_expiry_workers_restock_once(shop):
    for _ in range(10):
        await make_stale(await shop.order())

    async def expire():
        async with SessionLocal() as db:
            return await expire_unpaid(db)

    assert sum(await asyncio.gather(expire(), expire(), expire())) == 10
    assert await in_stock() == STARTING_QUANTITY


async def test_same_webhook_at_once_is_settled_once(shop, client, paystack_api, outbox):
    for _ in range(ROUNDS):
        order_id = await shop.order()
        message = charge(await open_checkout(shop, order_id), TOTAL)
        results = await asyncio.gather(*(send_webhook(client, message) for _ in range(4)))
        outcomes = Counter(r.json()["status"] for r in results)
        assert outcomes == {"paid": 1, "already_processed": 3}
    receipts = [email for email in outbox if email[1] == "Kaigo payment received"]
    assert len(receipts) == ROUNDS


async def test_two_checkouts_paid_at_once(shop, client, paystack_api):
    for _ in range(ROUNDS):
        order_id = await shop.order()
        references = [await open_checkout(shop, order_id) for _ in range(2)]
        await asyncio.gather(*(send_webhook(client, charge(r, TOTAL)) for r in references))
        statuses = {p.status for p in await payments_of(order_id)}
        assert statuses == {PaymentStatus.SUCCEEDED, PaymentStatus.REFUND_DUE}


async def test_two_admins_assigning_at_once(shop, driver):
    second = await add_user("Second", UserRole.DRIVER)
    for _ in range(ROUNDS):
        order_id = await shop.paid_order()
        results = await asyncio.gather(
            shop.assign(order_id, driver.id), shop.assign(order_id, second.id)
        )
        assert sorted(r.status_code for r in results) == [200, 409]
        told_yes = next(r.json()["driver_id"] for r in results if r.status_code == 200)
        order = (await shop.get("admin", f"/orders/{order_id}")).json()
        assert order["driver_id"] == told_yes


async def test_delivered_and_failed_at_once(shop, second_driver):
    """A double tap on the driver's phone must not deliver an order and also send it out again."""
    for _ in range(ROUNDS):
        order_id = await shop.started_order()
        delivered, failed = await asyncio.gather(
            shop.post("driver", f"/drivers/orders/{order_id}/deliver"),
            shop.fail("driver", order_id),
        )
        outcome = (delivered.status_code, failed.status_code, await shop.status(order_id))
        assert outcome in {(200, 409, "DELIVERED"), (404, 204, "ACCEPTED")}


async def test_failing_at_once_counts_once(shop, second_driver):
    for _ in range(ROUNDS):
        order_id = await shop.started_order()
        results = await asyncio.gather(*(shop.fail("driver", order_id) for _ in range(3)))
        assert Counter(r.status_code for r in results) == {204: 1, 404: 2}
        order = (await shop.get("customer", f"/orders/{order_id}")).json()
        assert (order["status"], order["driver_id"]) == ("ACCEPTED", second_driver.id)
        assert len(order["failed_deliveries"]) == 1


async def test_second_driver_being_switched_off(shop, admin, driver):
    """The order must never end up with a driver who can no longer sign in."""
    for round_number in range(ROUNDS):
        leaving = await add_user(f"Going{round_number}", UserRole.DRIVER)
        order_id = await shop.started_order()
        failed, off = await asyncio.gather(
            shop.fail("driver", order_id),
            shop.post("admin", f"/admin/users/{leaving.id}/deactivate"),
        )
        assert (failed.status_code, off.status_code) == (204, 200)
        # Given to them and then taken back, or refunded because nobody else was left.
        assert await shop.status(order_id) in {"PAID", "UNDELIVERED"}


async def test_assigning_a_driver_being_switched_off(shop, admin):
    for round_number in range(ROUNDS):
        leaving = await add_user(f"Leaving{round_number}", UserRole.DRIVER)
        order_id = await shop.paid_order()
        results = await asyncio.gather(
            shop.assign(order_id, leaving.id),
            shop.post("admin", f"/admin/users/{leaving.id}/deactivate"),
        )
        assert results[0].status_code in (200, 404)
        assert results[1].status_code == 200
        assert await shop.status(order_id) == "PAID"


async def test_two_admins_cannot_switch_each_other_off(client, shop, admin):
    other = await add_user("Dayo", UserRole.ADMIN)
    for _ in range(ROUNDS):
        await asyncio.gather(
            client.post(
                f"/api/v1/admin/users/{other.id}/deactivate",
                headers=await auth_header(client, admin.email),
            ),
            client.post(
                f"/api/v1/admin/users/{admin.id}/deactivate",
                headers=await auth_header(client, other.email),
            ),
        )
        async with SessionLocal() as db:
            people = [await db.get(User, person.id) for person in (admin, other)]
            assert any(person.is_active for person in people)
            for person in people:
                await accounts.reactivate(db, people[0], person.id)
