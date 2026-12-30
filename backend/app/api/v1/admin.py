from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import func, select
from sqlalchemy.orm import joinedload

from backend.app.api.v1.serializers import order_to_detail, order_to_public
from backend.app.core.deps import AdminUser, DbSession
from backend.app.models import AdminActionLog, FuelType, Order, OrderStatus, User, UserRole
from backend.app.schemas.admin import (
    AdminAction,
    DashboardStats,
    DriverCreate,
    RefundDue,
    StockPublic,
    StockUpdate,
)
from backend.app.schemas.order import OrderDetail, OrderPublic
from backend.app.schemas.user import UserPublic
from backend.app.services import accounts, orders, payments, stock

router = APIRouter(prefix="/admin", tags=["admin"])

RECENT_ACTIONS = 8


def tank_to_public(fuel_type: FuelType, quantity: Decimal) -> StockPublic:
    return StockPublic(fuel_type=fuel_type, quantity=quantity, unit=stock.PRODUCTS[fuel_type].unit)


@router.get("/dashboard", response_model=DashboardStats)
async def dashboard(admin: AdminUser, db: DbSession):
    by_status = select(Order.status, func.count(Order.id)).group_by(Order.status)
    delivered = (
        select(Order.fuel_type, func.sum(Order.quantity), func.sum(Order.total_kobo))
        .where(Order.status == OrderStatus.DELIVERED)
        .group_by(Order.fuel_type)
        .order_by(Order.fuel_type)
    )
    drivers = select(func.count(User.id)).where(User.role == UserRole.DRIVER, User.is_active)
    customers = select(func.count(User.id)).where(User.role == UserRole.USER)
    actions = (
        select(AdminActionLog)
        .options(joinedload(AdminActionLog.admin))
        .order_by(AdminActionLog.id.desc())
        .limit(RECENT_ACTIONS)
    )
    sales = (await db.execute(delivered)).all()
    return DashboardStats(
        orders_by_status=dict.fromkeys(OrderStatus, 0)
        | {status: count for status, count in (await db.execute(by_status)).all()},
        delivered=[tank_to_public(fuel, quantity) for fuel, quantity, _ in sales],
        revenue_kobo=sum(revenue for *_, revenue in sales),
        stock=[tank_to_public(t.fuel_type, t.quantity) for t in await stock.list_stock(db)],
        active_drivers=(await db.execute(drivers)).scalar_one(),
        customers=(await db.execute(customers)).scalar_one(),
        refunds_due=[RefundDue.model_validate(p) for p in await payments.list_refunds_due(db)],
        recent_actions=[
            AdminAction(
                id=row.id, admin_name=row.admin.name, action=row.action, created_at=row.created_at
            )
            for row in (await db.execute(actions)).scalars()
        ],
    )


@router.get("/users", response_model=list[UserPublic])
async def list_users(admin: AdminUser, db: DbSession):
    return (await db.execute(select(User).order_by(User.id))).scalars().all()


@router.post("/drivers", response_model=UserPublic, status_code=201)
async def create_driver(payload: DriverCreate, admin: AdminUser, db: DbSession):
    return await accounts.create_driver(db, admin, **payload.model_dump())


@router.post("/users/{user_id}/deactivate", response_model=UserPublic)
async def deactivate_user(user_id: int, admin: AdminUser, db: DbSession):
    """Switch a user off. A driver's open jobs go back on the board."""
    return await accounts.deactivate(db, admin, user_id)


@router.post("/users/{user_id}/reactivate", response_model=UserPublic)
async def reactivate_user(user_id: int, admin: AdminUser, db: DbSession):
    return await accounts.reactivate(db, admin, user_id)


@router.get("/orders", response_model=list[OrderPublic])
async def list_orders(
    admin: AdminUser,
    db: DbSession,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    before_id: int | None = None,
):
    found = await orders.list_orders(db, limit=limit, before_id=before_id)
    return [order_to_public(order, admin) for order in found]


@router.post("/orders/{order_id}/assign/{driver_id}", response_model=OrderDetail)
async def assign(order_id: int, driver_id: int, admin: AdminUser, db: DbSession):
    return order_to_detail(await orders.assign_driver(db, admin, order_id, driver_id), admin)


@router.post("/orders/{order_id}/unassign", response_model=OrderDetail)
async def unassign(order_id: int, admin: AdminUser, db: DbSession):
    """Take a job away from its driver so another can have it."""
    return order_to_detail(await orders.unassign_driver(db, admin, order_id), admin)


@router.get("/stock", response_model=list[StockPublic])
async def get_stock(admin: AdminUser, db: DbSession):
    return [tank_to_public(t.fuel_type, t.quantity) for t in await stock.list_stock(db)]


@router.put("/stock/{fuel_type}", response_model=StockPublic)
async def set_stock(fuel_type: FuelType, payload: StockUpdate, admin: AdminUser, db: DbSession):
    row = await stock.set_quantity(db, fuel_type, payload.quantity)
    db.add(
        AdminActionLog(
            admin_id=admin.id,
            action=f"Set the tank to {stock.describe(fuel_type, payload.quantity)}",
        )
    )
    await db.commit()
    return tank_to_public(row.fuel_type, row.quantity)
