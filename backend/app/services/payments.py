"""Payment rules.

Paystack may tell us about a payment late, twice, at the same moment the customer cancels, or
all three. `_settle` is the single answer to all of them: each attempt is settled once, the
order becomes PAID at most once, and money no order can use is recorded as REFUND_DUE.
"""

import json
import logging
import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.config import settings
from backend.app.core.errors import (
    Conflict,
    DomainError,
    Forbidden,
    InvalidRequest,
    NotFound,
    UpstreamError,
)
from backend.app.models import Order, OrderStatus, Payment, PaymentProvider, PaymentStatus, User
from backend.app.services import paystack
from backend.app.services.notifications import send_email
from backend.app.services.order_state import change_status, lock_order
from backend.app.services.orders import announce, load_order

logger = logging.getLogger(__name__)

# REFUNDED belongs here: Paystack repeating an old message must not make us owe the money again.
SETTLED = (PaymentStatus.SUCCEEDED, PaymentStatus.REFUND_DUE, PaymentStatus.REFUNDED)
CHECKOUTS_TO_CHECK = 5


async def _lock_own_order(db: AsyncSession, customer: User, order_id: int) -> Order:
    order = await lock_order(db, order_id)
    if order is None or order.user_id != customer.id:
        raise NotFound("Order not found")
    return order


def _new_attempt(db: AsyncSession, order: Order, provider: PaymentProvider) -> Payment:
    if order.status != OrderStatus.PENDING:
        raise Conflict(f"Order is {order.status.value} and is not waiting for payment")
    payment = Payment(
        order_id=order.id,
        provider=provider,
        reference=f"kaigo_{uuid.uuid4().hex}",
        amount_kobo=order.total_kobo,
        status=PaymentStatus.INITIALIZED,
    )
    db.add(payment)
    return payment


def _apply(
    db: AsyncSession, order: Order, payment: Payment, *, received_kobo: int, currency: str
) -> None:
    """Decide what a payment that really arrived means. The order must be locked."""
    payment.received_kobo = received_kobo
    payment.settled_at = datetime.now(UTC)
    if received_kobo != payment.amount_kobo or currency != "NGN":
        payment.status = PaymentStatus.REFUND_DUE
        payment.note = f"Expected {payment.amount_kobo} NGN kobo"
    elif order.status == OrderStatus.PENDING:
        payment.status = PaymentStatus.SUCCEEDED
        change_status(db, order, OrderStatus.PAID, actor_id=order.user_id)
    else:
        payment.status = PaymentStatus.REFUND_DUE
        payment.note = f"Order was already {order.status.value}"


async def _settle(
    db: AsyncSession, reference: str, *, received_kobo: int, currency: str
) -> tuple[str, int | None]:
    """Returns what happened and the order it happened to. Safe to call any number of times."""
    by_reference = select(Payment).where(Payment.reference == reference)
    payment = (await db.execute(by_reference)).scalar_one_or_none()
    if payment is None:
        logger.warning("Payment for an unknown reference was ignored")
        return "unknown_reference", None

    order = await lock_order(db, payment.order_id)
    assert order is not None
    # Another request may have settled this payment while we waited for the lock.
    await db.refresh(payment)
    if payment.status in SETTLED:
        await db.commit()  # nothing changed; lets go of the lock
        return "already_processed", order.id

    _apply(db, order, payment, received_kobo=received_kobo, currency=currency)
    outcome = payment.status
    await db.commit()

    order = await announce(db, order.id)
    if outcome == PaymentStatus.SUCCEEDED:
        send_email(
            order.customer.email,
            "Kaigo payment received",
            f"We received your payment for order #{order.id}. We are finding you a driver.",
        )
        return "paid", order.id
    logger.warning("Payment %s needs a refund: %s", payment.id, payment.note)
    send_email(
        order.customer.email,
        "Kaigo: we owe you a refund",
        f"A payment for order #{order.id} arrived but could not be used. We will return it.",
    )
    return "refund_due", order.id


async def start_checkout(db: AsyncSession, customer: User, order_id: int) -> str:
    order = await _lock_own_order(db, customer, order_id)
    payment = _new_attempt(db, order, PaymentProvider.PAYSTACK)
    # Saved before Paystack hears about it, so its message can never arrive for a reference we
    # do not know. This also lets go of the lock before the slow network call.
    await db.commit()
    try:
        return await paystack.start_checkout(
            email=customer.email,
            amount_kobo=payment.amount_kobo,
            reference=payment.reference,
            callback_url=f"{settings.FRONTEND_ORIGIN}/app/orders/{order_id}",
        )
    except DomainError as exc:
        payment.status = PaymentStatus.FAILED
        payment.note = exc.detail
        await db.commit()
        raise


async def confirm_payment(db: AsyncSession, customer: User, order_id: int) -> Order:
    """Ask Paystack directly, for when the customer is back before the webhook is."""
    order = await load_order(db, order_id)
    if order is None or order.user_id != customer.id:
        raise NotFound("Order not found")
    open_references = [
        p.reference
        for p in reversed(order.payments)
        if p.provider == PaymentProvider.PAYSTACK and p.status == PaymentStatus.INITIALIZED
    ]
    await db.commit()  # hold no database connection open while waiting on the network
    for reference in open_references[:CHECKOUTS_TO_CHECK]:
        try:
            transaction = await paystack.fetch_transaction(reference)
        except UpstreamError:
            continue  # another attempt may be the paid one, and the webhook still comes
        if transaction.get("status") == "success":
            await _settle(db, reference, **_received(transaction))
    order = await load_order(db, order_id)
    assert order is not None
    return order


async def simulate_payment(db: AsyncSession, customer: User, order_id: int) -> Order:
    if not settings.DEMO_MODE:
        raise Forbidden("Demo payments are disabled")
    order = await _lock_own_order(db, customer, order_id)
    payment = _new_attempt(db, order, PaymentProvider.DEMO)
    _apply(db, order, payment, received_kobo=payment.amount_kobo, currency="NGN")
    await db.commit()
    return await announce(db, order_id)


async def give_back(db: AsyncSession, order: Order, *, note: str) -> Payment:
    """Return the money of an order that will not be delivered. The order must be locked.

    A demo payment goes back at once. A real one becomes money owed, which the admin board lists
    until someone returns it: this app never moves real money on its own.
    """
    stmt = select(Payment).where(
        Payment.order_id == order.id, Payment.status == PaymentStatus.SUCCEEDED
    )
    payment = (await db.execute(stmt)).scalar_one()
    is_demo = payment.provider == PaymentProvider.DEMO
    payment.status = PaymentStatus.REFUNDED if is_demo else PaymentStatus.REFUND_DUE
    payment.note = note
    return payment


async def handle_webhook(db: AsyncSession, raw_body: bytes) -> dict:
    """The signature has been checked. Anything but a 200 makes Paystack send it again."""
    try:
        event = json.loads(raw_body)
    except ValueError as exc:
        raise InvalidRequest("Body is not JSON") from exc
    if not isinstance(event, dict) or event.get("event") != "charge.success":
        return {"status": "ignored"}
    data = event.get("data")
    if not isinstance(data, dict) or not isinstance(data.get("reference"), str):
        raise InvalidRequest("Missing reference")
    outcome, order_id = await _settle(db, data["reference"], **_received(data))
    return {"status": outcome, "order_id": order_id}


def _received(transaction: dict[str, Any]) -> dict[str, Any]:
    amount = transaction.get("amount")
    if not isinstance(amount, int) or isinstance(amount, bool):
        raise InvalidRequest("Missing amount")
    return {"received_kobo": amount, "currency": str(transaction.get("currency") or "").upper()}


async def list_refunds_due(db: AsyncSession) -> list[Payment]:
    stmt = (
        select(Payment)
        .where(Payment.status == PaymentStatus.REFUND_DUE)
        .order_by(Payment.id.desc())
    )
    return list((await db.execute(stmt)).scalars())
