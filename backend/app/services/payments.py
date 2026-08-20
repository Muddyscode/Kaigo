import hashlib
import hmac
import json
import uuid

import httpx
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.config import settings
from backend.app.models import Order, OrderStatus, User
from backend.app.services.orders import load_order, mark_paid


def paystack_signature(raw_body: bytes) -> str:
    return hmac.new(
        settings.PAYSTACK_SECRET_KEY.encode("utf-8"),
        raw_body,
        hashlib.sha512,
    ).hexdigest()


def verify_paystack_signature(raw_body: bytes, header_value: str) -> bool:
    if not settings.PAYSTACK_SECRET_KEY or not header_value:
        return False
    expected = paystack_signature(raw_body)
    return hmac.compare_digest(expected, header_value)


async def initialize_payment(db: AsyncSession, user: User, order_id: int) -> dict:
    order = await load_order(db, order_id)
    if order is None or order.user_id != user.id:
        raise HTTPException(status_code=404, detail="Pending order not found")
    if order.status != OrderStatus.PENDING:
        raise HTTPException(status_code=400, detail="Order is not pending payment")
    if not settings.PAYSTACK_SECRET_KEY:
        raise HTTPException(
            status_code=503,
            detail="Paystack is not configured. Use demo simulate-payment in development.",
        )

    reference = f"kaigo_{uuid.uuid4().hex}_{order.id}"
    payload = {
        "email": user.email,
        "amount": order.total_kobo,
        "currency": "NGN",
        "reference": reference,
        "callback_url": f"{settings.FRONTEND_ORIGIN}/orders/{order.id}",
    }
    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.post(
            f"{settings.PAYSTACK_BASE_URL}/transaction/initialize",
            json=payload,
            headers={"Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}"},
        )
    data = response.json()
    if not data.get("status"):
        raise HTTPException(status_code=400, detail="Failed to initialize payment")
    order.reference = data["data"]["reference"]
    await db.commit()
    return {
        "payment_url": data["data"]["authorization_url"],
        "reference": data["data"]["reference"],
    }


async def simulate_payment(db: AsyncSession, user: User, order_id: int) -> Order:
    if not settings.DEMO_PAYMENTS:
        raise HTTPException(status_code=403, detail="Demo payments are disabled")
    order = await load_order(db, order_id)
    if order is None or order.user_id != user.id:
        raise HTTPException(status_code=404, detail="Pending order not found")
    reference = order.reference or f"kaigo_demo_{uuid.uuid4().hex}_{order.id}"
    return await mark_paid(db, order, reference)


async def verify_owned_payment(db: AsyncSession, user: User, order_id: int) -> Order:
    order = await load_order(db, order_id)
    if order is None or order.user_id != user.id:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.status == OrderStatus.PAID:
        return order
    if not order.reference or not settings.PAYSTACK_SECRET_KEY:
        raise HTTPException(status_code=400, detail="Payment cannot be verified")
    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.get(
            f"{settings.PAYSTACK_BASE_URL}/transaction/verify/{order.reference}",
            headers={"Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}"},
        )
    data = response.json()
    if not data.get("status") or data.get("data", {}).get("status") != "success":
        raise HTTPException(status_code=400, detail="Payment verification failed")
    _assert_amount(order, data["data"])
    return await mark_paid(db, order, order.reference)


async def handle_webhook(db: AsyncSession, raw_body: bytes, signature: str) -> dict:
    if not verify_paystack_signature(raw_body, signature):
        raise HTTPException(status_code=401, detail="Invalid signature")
    payload = json.loads(raw_body.decode("utf-8"))
    if payload.get("event") != "charge.success":
        return {"status": "ignored"}
    data = payload.get("data") or {}
    reference = data.get("reference")
    if not reference:
        raise HTTPException(status_code=400, detail="Missing reference")
    order = (await db.execute(select(Order).where(Order.reference == reference))).scalar_one_or_none()
    if order is None:
        return {"status": "unknown_reference"}
    if order.status == OrderStatus.PAID:
        return {"status": "already_paid"}
    _assert_amount(order, data)
    await mark_paid(db, order, reference)
    return {"status": "paid", "order_id": order.id}


def _assert_amount(order: Order, data: dict) -> None:
    amount = int(data.get("amount") or 0)
    currency = (data.get("currency") or "").upper()
    if amount != order.total_kobo or currency != "NGN":
        raise HTTPException(status_code=400, detail="Payment amount mismatch")
