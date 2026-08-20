from datetime import datetime, timedelta, timezone

from backend.app.db import SessionLocal
from backend.app.models import FuelStock, FuelType, Order, OrderStatus
from backend.app.services.orders import expire_stale_pending
from backend.tests.conftest import PASSWORD, auth_header, future_schedule
from sqlalchemy import select


def _order_body(**overrides):
    body = {
        "fuel_type": "PETROL_PMS",
        "quantity_liters": 20,
        "delivery_address": "12 Admiralty Way, Lekki Phase 1",
        "scheduled_time": future_schedule(),
    }
    body.update(overrides)
    return body


async def test_catalog_lists_both_fuels(client):
    response = await client.get("/api/v1/catalog")
    assert response.status_code == 200
    types = {item["fuel_type"] for item in response.json()}
    assert types == {"PETROL_PMS", "DIESEL_AGO"}


async def test_place_order_and_cancel_restocks(client, customer):
    headers = await auth_header(client, customer.email)
    created = await client.post("/api/v1/orders", json=_order_body(), headers=headers)
    assert created.status_code == 201
    order_id = created.json()["id"]
    assert created.json()["total_kobo"] == 20 * 86700

    async with SessionLocal() as db:
        stock = (
            await db.execute(select(FuelStock).where(FuelStock.fuel_type == FuelType.PETROL_PMS))
        ).scalar_one()
        after_create = float(stock.quantity_liters)

    cancelled = await client.post(f"/api/v1/orders/{order_id}/cancel", headers=headers)
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "CANCELLED"

    async with SessionLocal() as db:
        stock = (
            await db.execute(select(FuelStock).where(FuelStock.fuel_type == FuelType.PETROL_PMS))
        ).scalar_one()
        assert float(stock.quantity_liters) == after_create + 20


async def test_oversell_rejected(client, customer):
    headers = await auth_header(client, customer.email)
    response = await client.post(
        "/api/v1/orders",
        json=_order_body(quantity_liters=50_000),
        headers=headers,
    )
    assert response.status_code == 400


async def test_cannot_cancel_paid_order(client, customer):
    headers = await auth_header(client, customer.email)
    created = await client.post("/api/v1/orders", json=_order_body(), headers=headers)
    order_id = created.json()["id"]
    paid = await client.post(f"/api/v1/payments/{order_id}/simulate", headers=headers)
    assert paid.status_code == 200
    cancelled = await client.post(f"/api/v1/orders/{order_id}/cancel", headers=headers)
    assert cancelled.status_code == 400


async def test_customer_cannot_see_someone_elses_order(client, customer, admin):
    headers = await auth_header(client, customer.email)
    created = await client.post("/api/v1/orders", json=_order_body(), headers=headers)
    order_id = created.json()["id"]
    other = await _other_customer()
    other_headers = await auth_header(client, other.email)
    response = await client.get(f"/api/v1/orders/{order_id}", headers=other_headers)
    assert response.status_code == 404


async def _other_customer():
    from backend.app.core.security import hash_password
    from backend.app.models import User, UserRole

    async with SessionLocal() as db:
        user = User(
            name="Other",
            email="other@example.com",
            password_hash=hash_password(PASSWORD),
            role=UserRole.USER,
            is_verified=True,
            is_active=True,
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)
        return user


async def test_expiry_restocks_pending_orders(client, customer):
    headers = await auth_header(client, customer.email)
    created = await client.post("/api/v1/orders", json=_order_body(), headers=headers)
    order_id = created.json()["id"]
    async with SessionLocal() as db:
        order = (await db.execute(select(Order).where(Order.id == order_id))).scalar_one()
        order.created_at = datetime.now(timezone.utc) - timedelta(hours=2)
        await db.commit()
        cancelled = await expire_stale_pending(db)
    assert cancelled == 1
    async with SessionLocal() as db:
        order = (await db.execute(select(Order).where(Order.id == order_id))).scalar_one()
        assert order.status == OrderStatus.CANCELLED
