import hashlib
import hmac
import json

from backend.tests.conftest import auth_header, future_schedule


def _order_body():
    return {
        "fuel_type": "PETROL_PMS",
        "quantity_liters": 10,
        "delivery_address": "12 Admiralty Way, Lekki Phase 1",
        "scheduled_time": future_schedule(),
    }


async def test_simulate_marks_paid(client, customer):
    headers = await auth_header(client, customer.email)
    created = await client.post("/api/v1/orders", json=_order_body(), headers=headers)
    order_id = created.json()["id"]
    paid = await client.post(f"/api/v1/payments/{order_id}/simulate", headers=headers)
    assert paid.status_code == 200
    assert paid.json()["status"] == "PAID"


async def test_anonymous_cannot_verify(client, customer):
    headers = await auth_header(client, customer.email)
    created = await client.post("/api/v1/orders", json=_order_body(), headers=headers)
    order_id = created.json()["id"]
    response = await client.post(f"/api/v1/payments/{order_id}/verify")
    assert response.status_code == 401


async def test_initialize_other_users_order_404(client, customer, admin):
    headers = await auth_header(client, customer.email)
    created = await client.post("/api/v1/orders", json=_order_body(), headers=headers)
    order_id = created.json()["id"]
    admin_headers = await auth_header(client, admin.email)
    response = await client.post(f"/api/v1/payments/{order_id}/initialize", headers=admin_headers)
    assert response.status_code == 404


async def test_webhook_invalid_signature_401(client, customer):
    headers = await auth_header(client, customer.email)
    created = await client.post("/api/v1/orders", json=_order_body(), headers=headers)
    body = json.dumps({"event": "charge.success", "data": {"reference": "x", "amount": 1, "currency": "NGN"}})
    response = await client.post(
        "/api/v1/payments/webhook",
        content=body,
        headers={"x-paystack-signature": "deadbeef", "content-type": "application/json"},
    )
    assert response.status_code == 401


async def test_webhook_amount_mismatch_does_not_mark_paid(client, customer):
    headers = await auth_header(client, customer.email)
    created = await client.post("/api/v1/orders", json=_order_body(), headers=headers)
    order_id = created.json()["id"]
    await client.post(f"/api/v1/payments/{order_id}/simulate", headers=headers)
    # Simulate already paid — use a fresh pending order for mismatch
    created2 = await client.post("/api/v1/orders", json=_order_body(), headers=headers)
    order = created2.json()
    from backend.app.db import SessionLocal
    from backend.app.models import Order
    from sqlalchemy import select

    async with SessionLocal() as db:
        row = (await db.execute(select(Order).where(Order.id == order["id"]))).scalar_one()
        row.reference = "kaigo_mismatch_ref"
        await db.commit()
        amount = row.total_kobo

    payload = {
        "event": "charge.success",
        "data": {"reference": "kaigo_mismatch_ref", "amount": amount - 1, "currency": "NGN"},
    }
    raw = json.dumps(payload, separators=(",", ":")).encode()
    secret = "sk_test_kaigo_webhook"
    signature = hmac.new(secret.encode(), raw, hashlib.sha512).hexdigest()
    response = await client.post(
        "/api/v1/payments/webhook",
        content=raw,
        headers={"x-paystack-signature": signature, "content-type": "application/json"},
    )
    assert response.status_code == 400

    detail = await client.get(f"/api/v1/orders/{order['id']}", headers=headers)
    assert detail.json()["status"] == "PENDING"


async def test_webhook_valid_signature_marks_paid(client, customer):
    headers = await auth_header(client, customer.email)
    created = await client.post("/api/v1/orders", json=_order_body(), headers=headers)
    order = created.json()
    from backend.app.db import SessionLocal
    from backend.app.models import Order
    from sqlalchemy import select

    async with SessionLocal() as db:
        row = (await db.execute(select(Order).where(Order.id == order["id"]))).scalar_one()
        row.reference = "kaigo_good_ref"
        await db.commit()
        amount = row.total_kobo

    payload = {
        "event": "charge.success",
        "data": {"reference": "kaigo_good_ref", "amount": amount, "currency": "NGN"},
    }
    raw = json.dumps(payload, separators=(",", ":")).encode()
    signature = hmac.new(b"sk_test_kaigo_webhook", raw, hashlib.sha512).hexdigest()
    response = await client.post(
        "/api/v1/payments/webhook",
        content=raw,
        headers={"x-paystack-signature": signature, "content-type": "application/json"},
    )
    assert response.status_code == 200, response.text
    detail = await client.get(f"/api/v1/orders/{order['id']}", headers=headers)
    assert detail.json()["status"] == "PAID"
