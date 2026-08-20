from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from backend.app.api.v1.serializers import order_to_public
from backend.app.core.deps import require_role
from backend.app.core.security import hash_password, validate_password
from backend.app.db import get_db
from backend.app.models import (
    AdminActionLog,
    FuelStock,
    FuelType,
    Order,
    OrderStatus,
    User,
    UserRole,
)
from backend.app.schemas.admin import DashboardStats, DriverCreate, StockPublic, StockUpdate
from backend.app.schemas.order import OrderPublic
from backend.app.schemas.user import UserPublic
from backend.app.services.orders import assign_driver, ensure_catalog

router = APIRouter(prefix="/admin", tags=["admin"])
AdminUser = require_role(UserRole.ADMIN)


async def _log(db: AsyncSession, admin_id: int, action: str) -> None:
    db.add(AdminActionLog(admin_id=admin_id, action=action))
    await db.commit()


@router.get("/dashboard", response_model=DashboardStats)
async def dashboard(
    current_user: User = Depends(AdminUser),
    db: AsyncSession = Depends(get_db),
):
    await ensure_catalog(db)
    counts = dict.fromkeys(OrderStatus, 0)
    rows = (
        await db.execute(select(Order.status, func.count(Order.id)).group_by(Order.status))
    ).all()
    for status, count in rows:
        counts[status] = count
    delivered = (
        await db.execute(
            select(func.coalesce(func.sum(Order.quantity_liters), 0), func.coalesce(func.sum(Order.total_kobo), 0)).where(
                Order.status == OrderStatus.DELIVERED
            )
        )
    ).one()
    stock_rows = (await db.execute(select(FuelStock))).scalars().all()
    drivers = (
        await db.execute(
            select(func.count(User.id)).where(User.role == UserRole.DRIVER, User.is_active.is_(True))
        )
    ).scalar_one()
    customers = (
        await db.execute(select(func.count(User.id)).where(User.role == UserRole.USER))
    ).scalar_one()
    return DashboardStats(
        orders_by_status=counts,
        liters_delivered=float(delivered[0] or 0),
        revenue_kobo=int(delivered[1] or 0),
        stock=[StockPublic(fuel_type=s.fuel_type, quantity_liters=float(s.quantity_liters)) for s in stock_rows],
        active_drivers=drivers,
        customers=customers,
    )


@router.get("/users", response_model=list[UserPublic])
async def list_users(
    current_user: User = Depends(AdminUser),
    db: AsyncSession = Depends(get_db),
):
    users = (await db.execute(select(User).order_by(User.id))).scalars().all()
    return users


@router.post("/drivers", response_model=UserPublic, status_code=201)
async def create_driver(
    payload: DriverCreate,
    current_user: User = Depends(AdminUser),
    db: AsyncSession = Depends(get_db),
):
    if not validate_password(payload.password):
        raise HTTPException(
            status_code=400,
            detail="Password must be 8+ characters with letters, numbers, and a special character",
        )
    driver = User(
        name=payload.name,
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
        role=UserRole.DRIVER,
        phone=payload.phone,
        is_verified=True,
        is_active=True,
    )
    db.add(driver)
    try:
        await db.commit()
        await db.refresh(driver)
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=400, detail="Email already registered")
    await _log(db, current_user.id, f"Created driver {driver.id}")
    return driver


@router.post("/users/{user_id}/deactivate", response_model=UserPublic)
async def deactivate_user(
    user_id: int,
    current_user: User = Depends(AdminUser),
    db: AsyncSession = Depends(get_db),
):
    user = (await db.execute(select(User).where(User.id == user_id))).scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    if user.role == UserRole.ADMIN:
        active_admins = (
            await db.execute(
                select(User).where(User.role == UserRole.ADMIN, User.is_active.is_(True))
            )
        ).scalars().all()
        if len(active_admins) == 1 and active_admins[0].id == user.id:
            raise HTTPException(status_code=400, detail="Cannot deactivate the last active admin")
    user.is_active = False
    await db.commit()
    await db.refresh(user)
    await _log(db, current_user.id, f"Deactivated user {user.id}")
    return user


@router.get("/orders", response_model=list[OrderPublic])
async def list_orders(
    current_user: User = Depends(AdminUser),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(Order)
        .options(selectinload(Order.customer), selectinload(Order.driver), selectinload(Order.locations))
        .order_by(Order.id.desc())
    )
    orders = (await db.execute(stmt)).scalars().all()
    return [order_to_public(o) for o in orders]


@router.post("/orders/{order_id}/assign/{driver_id}", response_model=OrderPublic)
async def assign(
    order_id: int,
    driver_id: int,
    current_user: User = Depends(AdminUser),
    db: AsyncSession = Depends(get_db),
):
    order = await assign_driver(db, current_user, order_id, driver_id)
    await _log(db, current_user.id, f"Assigned driver {driver_id} to order {order_id}")
    return order_to_public(order)


@router.get("/stock", response_model=list[StockPublic])
async def get_stock(
    current_user: User = Depends(AdminUser),
    db: AsyncSession = Depends(get_db),
):
    await ensure_catalog(db)
    rows = (await db.execute(select(FuelStock))).scalars().all()
    return [StockPublic(fuel_type=s.fuel_type, quantity_liters=float(s.quantity_liters)) for s in rows]


@router.put("/stock/{fuel_type}", response_model=StockPublic)
async def set_stock(
    fuel_type: FuelType,
    payload: StockUpdate,
    current_user: User = Depends(AdminUser),
    db: AsyncSession = Depends(get_db),
):
    await ensure_catalog(db)
    stock = (
        await db.execute(select(FuelStock).where(FuelStock.fuel_type == fuel_type))
    ).scalar_one_or_none()
    if stock is None:
        stock = FuelStock(fuel_type=fuel_type, quantity_liters=payload.quantity_liters)
        db.add(stock)
    else:
        stock.quantity_liters = payload.quantity_liters
    await db.commit()
    await db.refresh(stock)
    await _log(db, current_user.id, f"Set stock {fuel_type.value}={payload.quantity_liters}")
    return StockPublic(fuel_type=stock.fuel_type, quantity_liters=float(stock.quantity_liters))
