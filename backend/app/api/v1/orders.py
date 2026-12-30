from typing import Annotated

from fastapi import APIRouter, Query

from backend.app.api.v1.serializers import order_to_detail, order_to_public
from backend.app.core.deps import CurrentUser, CustomerUser, DbSession
from backend.app.models import Order
from backend.app.schemas.order import OrderCreate, OrderDetail, OrderPublic
from backend.app.services import orders

router = APIRouter(prefix="/orders", tags=["orders"])


@router.post("", response_model=OrderDetail, status_code=201)
async def place_order(payload: OrderCreate, customer: CustomerUser, db: DbSession):
    order = await orders.create_order(db, customer, **payload.model_dump())
    return order_to_detail(order, customer)


@router.get("", response_model=list[OrderPublic])
async def list_my_orders(
    customer: CustomerUser,
    db: DbSession,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    before_id: int | None = None,
):
    mine = await orders.list_orders(
        db, Order.user_id == customer.id, limit=limit, before_id=before_id
    )
    return [order_to_public(order, customer) for order in mine]


@router.get("/{order_id}", response_model=OrderDetail)
async def get_order(order_id: int, user: CurrentUser, db: DbSession):
    """For the customer who placed it, the driver on the job, and admins."""
    return order_to_detail(await orders.get_visible_order(db, user, order_id), user)


@router.post("/{order_id}/cancel", response_model=OrderDetail)
async def cancel_order(order_id: int, customer: CustomerUser, db: DbSession):
    return order_to_detail(await orders.cancel_order(db, customer, order_id), customer)
