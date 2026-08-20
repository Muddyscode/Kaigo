from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from backend.app.api.v1.serializers import order_to_public
from backend.app.core.deps import require_role
from backend.app.db import get_db
from backend.app.models import Order, User, UserRole
from backend.app.schemas.order import LocationUpdate, OrderPublic
from backend.app.services.orders import driver_accept, driver_deliver, driver_reject
from backend.app.services.tracking import record_location

router = APIRouter(prefix="/drivers", tags=["drivers"])
DriverUser = require_role(UserRole.DRIVER)


@router.get("/orders", response_model=list[OrderPublic])
async def list_assigned(
    current_user: User = Depends(DriverUser),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(Order)
        .options(selectinload(Order.customer), selectinload(Order.driver), selectinload(Order.locations))
        .where(Order.driver_id == current_user.id)
        .order_by(Order.id.desc())
    )
    orders = (await db.execute(stmt)).scalars().all()
    return [order_to_public(o) for o in orders]


@router.post("/orders/{order_id}/accept", response_model=OrderPublic)
async def accept(
    order_id: int,
    current_user: User = Depends(DriverUser),
    db: AsyncSession = Depends(get_db),
):
    order = await driver_accept(db, current_user, order_id)
    return order_to_public(order)


@router.post("/orders/{order_id}/reject", response_model=OrderPublic)
async def reject(
    order_id: int,
    current_user: User = Depends(DriverUser),
    db: AsyncSession = Depends(get_db),
):
    order = await driver_reject(db, current_user, order_id)
    return order_to_public(order)


@router.post("/orders/{order_id}/deliver", response_model=OrderPublic)
async def deliver(
    order_id: int,
    current_user: User = Depends(DriverUser),
    db: AsyncSession = Depends(get_db),
):
    order = await driver_deliver(db, current_user, order_id)
    return order_to_public(order)


@router.post("/orders/{order_id}/location", response_model=OrderPublic)
async def location(
    order_id: int,
    payload: LocationUpdate,
    current_user: User = Depends(DriverUser),
    db: AsyncSession = Depends(get_db),
):
    await record_location(db, current_user, order_id, payload.latitude, payload.longitude)
    from backend.app.services.orders import load_order

    order = await load_order(db, order_id)
    assert order is not None
    return order_to_public(order)
