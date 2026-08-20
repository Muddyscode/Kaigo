from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.api.v1.serializers import order_to_public
from backend.app.core.deps import get_current_user
from backend.app.db import get_db
from backend.app.models import User
from backend.app.schemas.order import OrderPublic
from backend.app.services.payments import (
    handle_webhook,
    initialize_payment,
    simulate_payment,
    verify_owned_payment,
)

router = APIRouter(prefix="/payments", tags=["payments"])


@router.post("/{order_id}/initialize")
async def initialize(
    order_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await initialize_payment(db, current_user, order_id)


@router.post("/{order_id}/simulate", response_model=OrderPublic)
async def simulate(
    order_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    order = await simulate_payment(db, current_user, order_id)
    return order_to_public(order)


@router.post("/{order_id}/verify", response_model=OrderPublic)
async def verify(
    order_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    order = await verify_owned_payment(db, current_user, order_id)
    return order_to_public(order)


@router.post("/webhook")
async def webhook(request: Request, db: AsyncSession = Depends(get_db)):
    raw = await request.body()
    signature = request.headers.get("x-paystack-signature", "")
    return await handle_webhook(db, raw, signature)
