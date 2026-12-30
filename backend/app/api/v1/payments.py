from fastapi import APIRouter, HTTPException, Request

from backend.app.api.v1.serializers import order_to_detail
from backend.app.core.deps import CustomerUser, DbSession
from backend.app.schemas.order import CheckoutPublic, OrderDetail
from backend.app.services import payments, paystack

router = APIRouter(prefix="/payments", tags=["payments"])


@router.post("/{order_id}/checkout", response_model=CheckoutPublic)
async def checkout(order_id: int, customer: CustomerUser, db: DbSession):
    return CheckoutPublic(payment_url=await payments.start_checkout(db, customer, order_id))


@router.post("/{order_id}/confirm", response_model=OrderDetail)
async def confirm(order_id: int, customer: CustomerUser, db: DbSession):
    """Called when the customer comes back from Paystack's page."""
    return order_to_detail(await payments.confirm_payment(db, customer, order_id), customer)


@router.post("/{order_id}/simulate", response_model=OrderDetail)
async def simulate(order_id: int, customer: CustomerUser, db: DbSession):
    return order_to_detail(await payments.simulate_payment(db, customer, order_id), customer)


@router.post("/webhook")
async def webhook(request: Request, db: DbSession):
    raw_body = await request.body()
    if not paystack.signature_is_valid(
        raw_body,
        signature=request.headers.get("paystack-signature", ""),
        legacy_signature=request.headers.get("x-paystack-signature", ""),
    ):
        raise HTTPException(status_code=401, detail="Invalid signature")
    return await payments.handle_webhook(db, raw_body)
