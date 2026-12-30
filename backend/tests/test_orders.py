from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest

from backend.app.core.config import settings
from backend.app.db import SessionLocal
from backend.app.models import FuelType, OrderStatus, UserRole
from backend.app.services.order_state import ALLOWED
from backend.app.services.orders import expire_unpaid
from backend.tests.conftest import (
    STARTING_QUANTITY,
    add_user,
    auth_header,
    in_stock,
    make_stale,
    order_body,
)


async def test_catalog_lists_what_we_sell(client):
    response = await client.get("/api/v1/catalog")
    assert response.status_code == 200
    units = {item["fuel_type"]: item["unit"] for item in response.json()}
    assert units == {"PETROL_PMS": "L", "DIESEL_AGO": "L", "GAS_LPG": "kg"}


async def test_place_order_and_cancel_restocks(shop):
    created = await shop.post("customer", "/orders", json=order_body())
    assert created.status_code == 201
    assert created.json()["total_kobo"] == 20 * settings.PETROL_PRICE_KOBO
    assert await in_stock() == STARTING_QUANTITY - 20

    cancelled = await shop.post("customer", f"/orders/{created.json()['id']}/cancel")
    assert cancelled.json()["status"] == "CANCELLED"
    assert await in_stock() == STARTING_QUANTITY


async def test_cancelling_twice_restocks_once(shop):
    order_id = await shop.order()
    await shop.post("customer", f"/orders/{order_id}/cancel")
    assert (await shop.post("customer", f"/orders/{order_id}/cancel")).status_code == 409
    assert await in_stock() == STARTING_QUANTITY


async def test_oversell_rejected(shop):
    response = await shop.post("customer", "/orders", json=order_body(quantity=10_001))
    assert response.status_code == 409
    assert await in_stock() == STARTING_QUANTITY


@pytest.mark.parametrize("quantity", [0, -5, 0.001, 0.5, 50_001, 1e30, "NaN", "Infinity"])
async def test_impossible_quantities_rejected(shop, quantity):
    response = await shop.post("customer", "/orders", json=order_body(quantity=quantity))
    assert response.status_code in (400, 422)


async def test_a_total_past_the_old_number_limit(shop):
    """30,000 L of petrol is N26m: over 2.1 billion kobo, which a 32-bit column cannot hold."""
    await shop.client.put(
        "/api/v1/admin/stock/PETROL_PMS",
        json={"quantity": 40_000},
        headers=await shop.as_("admin"),
    )
    created = await shop.post("customer", "/orders", json=order_body(quantity=30_000))
    assert created.status_code == 201
    assert created.json()["total_kobo"] == 30_000 * settings.PETROL_PRICE_KOBO > 2**31


async def test_kobo_round_half_up(shop):
    created = await shop.post("customer", "/orders", json=order_body(quantity=1.01))
    expected = (Decimal("1.01") * settings.PETROL_PRICE_KOBO).to_integral_value()
    assert created.json()["total_kobo"] == expected


async def test_past_schedule_rejected(shop):
    yesterday = (datetime.now(UTC) - timedelta(days=1)).isoformat()
    response = await shop.post("customer", "/orders", json=order_body(scheduled_time=yesterday))
    assert response.status_code == 400


@pytest.mark.parametrize("body", [{"scheduled_time": None}, {}])
async def test_no_time_means_as_soon_as_possible(shop, body):
    order = order_body()
    del order["scheduled_time"]
    created = await shop.post("customer", "/orders", json=order | body)
    assert created.status_code == 201
    assert created.json()["scheduled_time"] is None


async def test_a_chosen_time_is_kept(shop):
    when = datetime.now(UTC).replace(microsecond=0) + timedelta(days=2)
    created = await shop.post(
        "customer", "/orders", json=order_body(scheduled_time=when.isoformat())
    )
    assert datetime.fromisoformat(created.json()["scheduled_time"]) == when


async def test_gas_is_sold_by_weight(shop, outbox):
    created = await shop.post(
        "customer", "/orders", json=order_body(fuel_type="GAS_LPG", quantity=12.5)
    )
    assert created.json()["unit"] == "kg"
    assert created.json()["total_kobo"] == 12.5 * settings.GAS_PRICE_KOBO
    assert "12.5 kg of cooking gas" in outbox[-1][2]
    too_much = await shop.post(
        "customer", "/orders", json=order_body(fuel_type="GAS_LPG", quantity=20_000)
    )
    assert too_much.json()["detail"] == "Not enough cooking gas in stock"


async def test_cannot_cancel_paid_order(shop):
    order_id = await shop.paid_order()
    assert (await shop.post("customer", f"/orders/{order_id}/cancel")).status_code == 409


async def test_customer_cannot_see_someone_elses_order(shop, client):
    order_id = await shop.order()
    other = await add_user("Other", UserRole.USER)
    headers = await auth_header(client, other.email)
    for method, path in (("GET", ""), ("POST", "/cancel")):
        response = await client.request(method, f"/api/v1/orders/{order_id}{path}", headers=headers)
        assert response.status_code == 404
    assert (await client.get("/api/v1/orders", headers=headers)).json() == []


async def test_expiry_restocks_only_stale_unpaid_orders(shop):
    stale, fresh, paid = await shop.order(), await shop.order(), await shop.paid_order()
    await make_stale(stale)
    await make_stale(paid)
    async with SessionLocal() as db:
        assert await expire_unpaid(db) == 1
        assert await expire_unpaid(db) == 0
    assert [await shop.status(o) for o in (stale, fresh, paid)] == ["CANCELLED", "PENDING", "PAID"]
    assert await in_stock() == STARTING_QUANTITY - 40


async def test_history_records_each_step(shop):
    order_id = await shop.assigned_order()
    history = (await shop.get("customer", f"/orders/{order_id}")).json()["history"]
    assert [step["to_status"] for step in history] == ["PENDING", "PAID", "ACCEPTED"]


async def test_orders_come_in_pages(shop):
    ids = [await shop.order() for _ in range(5)]
    first = (await shop.get("customer", "/orders?limit=2")).json()
    second = (await shop.get("customer", f"/orders?limit=2&before_id={first[-1]['id']}")).json()
    assert [o["id"] for o in first + second] == ids[:0:-1]


async def test_diesel_has_its_own_tank(shop):
    await shop.order(fuel_type="DIESEL_AGO")
    assert await in_stock(FuelType.PETROL_PMS) == STARTING_QUANTITY
    assert await in_stock(FuelType.DIESEL_AGO) == STARTING_QUANTITY - 20


def test_finished_orders_cannot_move():
    assert set(ALLOWED) == set(OrderStatus)
    finished = (OrderStatus.DELIVERED, OrderStatus.CANCELLED, OrderStatus.UNDELIVERED)
    assert all(ALLOWED[status] == set() for status in finished)
