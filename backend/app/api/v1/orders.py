from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from backend.app.api.v1.serializers import order_to_public
from backend.app.core.deps import get_current_user
from backend.app.db import get_db
from backend.app.models import Order, User, UserRole
from backend.app.schemas.order import OrderCreate, OrderPublic
from backend.app.services.orders import assert_order_visible, cancel_pending, create_order, load_order

router = APIRouter(prefix="/orders", tags=["orders"])


@router.post("", response_model=OrderPublic, status_code=201)
async def place_order(
    payload: OrderCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role != UserRole.USER:
        raise HTTPException(status_code=403, detail="Only customers can place orders")
    order = await create_order(
        db,
        current_user,
        fuel_type=payload.fuel_type,
        quantity_liters=payload.quantity_liters,
        delivery_address=payload.delivery_address,
        scheduled_time=payload.scheduled_time,
    )
    return order_to_public(order)


@router.get("", response_model=list[OrderPublic])
async def list_my_orders(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(Order)
        .options(selectinload(Order.customer), selectinload(Order.driver), selectinload(Order.locations))
        .where(Order.user_id == current_user.id)
        .order_by(Order.id.desc())
    )
    if current_user.role == UserRole.DRIVER:
        stmt = (
            select(Order)
            .options(selectinload(Order.customer), selectinload(Order.driver), selectinload(Order.locations))
            .where(Order.driver_id == current_user.id)
            .order_by(Order.id.desc())
        )
    elif current_user.role == UserRole.ADMIN:
        stmt = (
            select(Order)
            .options(selectinload(Order.customer), selectinload(Order.driver), selectinload(Order.locations))
            .order_by(Order.id.desc())
        )
    orders = (await db.execute(stmt)).scalars().all()
    return [order_to_public(o) for o in orders]


@router.get("/{order_id}", response_model=OrderPublic)
async def get_order(
    order_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    order = await load_order(db, order_id)
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found")
    assert_order_visible(order, current_user)
    return order_to_public(order)


@router.post("/{order_id}/cancel", response_model=OrderPublic)
async def cancel_order(
    order_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    order = await cancel_pending(db, current_user, order_id)
    return order_to_public(order)
