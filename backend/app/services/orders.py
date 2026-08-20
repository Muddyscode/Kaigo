from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from backend.app.core.config import settings
from backend.app.models import FuelStock, FuelType, Order, OrderStatus, User, UserRole
from backend.app.services.events import publish
from backend.app.services.notifications import send_email, send_sms


def price_kobo_for(fuel_type: FuelType) -> int:
    if fuel_type == FuelType.PETROL_PMS:
        return settings.PETROL_PRICE_KOBO
    if fuel_type == FuelType.DIESEL_AGO:
        return settings.DIESEL_PRICE_KOBO
    raise HTTPException(status_code=400, detail="Unsupported fuel type")


def liters_to_kobo(quantity_liters: float, price_per_liter_kobo: int) -> int:
    total = (Decimal(str(quantity_liters)) * Decimal(price_per_liter_kobo)).quantize(
        Decimal("1"), rounding=ROUND_HALF_UP
    )
    return int(total)


def _as_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


async def get_stock_for_update(db: AsyncSession, fuel_type: FuelType) -> FuelStock:
    stmt = select(FuelStock).where(FuelStock.fuel_type == fuel_type).with_for_update()
    try:
        stock = (await db.execute(stmt)).scalar_one_or_none()
    except Exception:
        # SQLite has no FOR UPDATE; fall back.
        stock = (
            await db.execute(select(FuelStock).where(FuelStock.fuel_type == fuel_type))
        ).scalar_one_or_none()
    if stock is None:
        stock = FuelStock(fuel_type=fuel_type, quantity_liters=0)
        db.add(stock)
        await db.flush()
    return stock


async def ensure_catalog(db: AsyncSession) -> None:
    existing = {row.fuel_type for row in (await db.execute(select(FuelStock))).scalars()}
    for fuel in FuelType:
        if fuel not in existing:
            db.add(FuelStock(fuel_type=fuel, quantity_liters=0))
    await db.commit()


async def load_order(db: AsyncSession, order_id: int) -> Order | None:
    stmt = (
        select(Order)
        .options(selectinload(Order.customer), selectinload(Order.driver), selectinload(Order.locations))
        .where(Order.id == order_id)
    )
    return (await db.execute(stmt)).scalar_one_or_none()


def serialize_event(order: Order, extra: dict | None = None) -> dict:
    last = order.locations[-1] if order.locations else None
    payload = {
        "type": "order.updated",
        "order_id": order.id,
        "status": order.status.value,
        "driver_id": order.driver_id,
        "latitude": last.latitude if last else None,
        "longitude": last.longitude if last else None,
    }
    if extra:
        payload.update(extra)
    return payload


async def create_order(
    db: AsyncSession,
    user: User,
    *,
    fuel_type: FuelType,
    quantity_liters: float,
    delivery_address: str,
    scheduled_time: datetime,
) -> Order:
    when = _as_utc(scheduled_time)
    if when <= datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Scheduled time must be in the future")

    stock = await get_stock_for_update(db, fuel_type)
    available = Decimal(str(stock.quantity_liters))
    needed = Decimal(str(quantity_liters))
    if available < needed:
        raise HTTPException(status_code=400, detail="Not enough fuel in stock")

    price = price_kobo_for(fuel_type)
    stock.quantity_liters = available - needed
    now = datetime.now(timezone.utc)
    order = Order(
        user_id=user.id,
        fuel_type=fuel_type,
        quantity_liters=quantity_liters,
        price_per_liter_kobo=price,
        total_kobo=liters_to_kobo(quantity_liters, price),
        status=OrderStatus.PENDING,
        scheduled_time=when,
        delivery_address=delivery_address,
        created_at=now,
        updated_at=now,
    )
    db.add(order)
    await db.commit()
    order = await load_order(db, order.id)
    assert order is not None
    await send_email(
        user.email,
        "Kaigo order placed",
        f"Hello {user.name}, your order #{order.id} for {quantity_liters}L of {fuel_type.value} is pending payment.",
    )
    await publish(order.id, serialize_event(order))
    return order


async def cancel_pending(db: AsyncSession, user: User, order_id: int) -> Order:
    order = await load_order(db, order_id)
    if order is None or order.user_id != user.id:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.status != OrderStatus.PENDING:
        raise HTTPException(status_code=400, detail="Only pending orders can be cancelled")
    stock = await get_stock_for_update(db, order.fuel_type)
    stock.quantity_liters = Decimal(str(stock.quantity_liters)) + Decimal(str(order.quantity_liters))
    order.status = OrderStatus.CANCELLED
    await db.commit()
    order = await load_order(db, order.id)
    assert order is not None
    await publish(order.id, serialize_event(order))
    return order


async def expire_stale_pending(db: AsyncSession) -> int:
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=settings.ORDER_EXPIRY_MINUTES)
    pending = (await db.execute(select(Order).where(Order.status == OrderStatus.PENDING))).scalars().all()
    orders = [o for o in pending if _as_utc(o.created_at) < cutoff]
    count = 0
    for order in orders:
        stock = await get_stock_for_update(db, order.fuel_type)
        stock.quantity_liters = Decimal(str(stock.quantity_liters)) + Decimal(str(order.quantity_liters))
        order.status = OrderStatus.CANCELLED
        count += 1
        await publish(order.id, {"type": "order.updated", "order_id": order.id, "status": "CANCELLED"})
    if count:
        await db.commit()
    return count


async def mark_paid(db: AsyncSession, order: Order, reference: str) -> Order:
    if order.status == OrderStatus.PAID:
        return order
    if order.status != OrderStatus.PENDING:
        raise HTTPException(status_code=400, detail="Order cannot be marked paid")
    order.status = OrderStatus.PAID
    order.reference = reference
    await db.commit()
    order = await load_order(db, order.id)
    assert order is not None
    await send_email(
        order.customer.email,
        "Kaigo payment received",
        f"Payment for order #{order.id} was received. A driver will be assigned shortly.",
    )
    await publish(order.id, serialize_event(order))
    return order


async def assign_driver(db: AsyncSession, admin: User, order_id: int, driver_id: int) -> Order:
    order = await load_order(db, order_id)
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.status != OrderStatus.PAID:
        raise HTTPException(status_code=400, detail="Only paid orders can be assigned")
    driver = (await db.execute(select(User).where(User.id == driver_id))).scalar_one_or_none()
    if driver is None or driver.role != UserRole.DRIVER or not driver.is_active:
        raise HTTPException(status_code=404, detail="Driver not found")
    order.driver_id = driver.id
    order.status = OrderStatus.ACCEPTED
    await db.commit()
    order = await load_order(db, order.id)
    assert order is not None
    await send_email(
        driver.email,
        "Kaigo: new assignment",
        f"You have been assigned order #{order.id}. Open the driver console to accept it.",
    )
    await send_sms(driver.phone, f"Kaigo: assigned order #{order.id}")
    await publish(order.id, serialize_event(order))
    return order


async def driver_accept(db: AsyncSession, driver: User, order_id: int) -> Order:
    order = await _require_assigned(db, driver, order_id)
    if order.status != OrderStatus.ACCEPTED:
        raise HTTPException(status_code=400, detail="Order is not waiting for accept")
    order.status = OrderStatus.IN_PROGRESS
    await db.commit()
    order = await load_order(db, order.id)
    assert order is not None
    await send_email(
        order.customer.email,
        "Kaigo driver on the way",
        f"Your driver {driver.name} is heading out with order #{order.id}.",
    )
    await publish(order.id, serialize_event(order))
    return order


async def driver_reject(db: AsyncSession, driver: User, order_id: int) -> Order:
    order = await _require_assigned(db, driver, order_id)
    if order.status != OrderStatus.ACCEPTED:
        raise HTTPException(status_code=400, detail="Order cannot be rejected at this stage")
    order.driver_id = None
    order.status = OrderStatus.PAID
    await db.commit()
    order = await load_order(db, order.id)
    assert order is not None
    await publish(order.id, serialize_event(order))
    return order


async def driver_deliver(db: AsyncSession, driver: User, order_id: int) -> Order:
    order = await _require_assigned(db, driver, order_id)
    if order.status != OrderStatus.IN_PROGRESS:
        raise HTTPException(status_code=400, detail="Order is not in progress")
    order.status = OrderStatus.DELIVERED
    order.delivered_at = datetime.now(timezone.utc)
    await db.commit()
    order = await load_order(db, order.id)
    assert order is not None
    await send_email(
        order.customer.email,
        "Kaigo order delivered",
        f"Order #{order.id} has been delivered. Stay on GO.",
    )
    await publish(order.id, serialize_event(order))
    return order


async def _require_assigned(db: AsyncSession, driver: User, order_id: int) -> Order:
    order = await load_order(db, order_id)
    if order is None or order.driver_id != driver.id:
        raise HTTPException(status_code=404, detail="Order not found")
    return order


def assert_order_visible(order: Order, user: User) -> None:
    if user.role == UserRole.ADMIN:
        return
    if user.role == UserRole.DRIVER and order.driver_id == user.id:
        return
    if order.user_id == user.id:
        return
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
