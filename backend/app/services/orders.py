from datetime import UTC, datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload, selectinload

from backend.app.core.config import settings
from backend.app.core.errors import Conflict, InvalidRequest, NotFound
from backend.app.models import (
    AdminActionLog,
    DriverLocation,
    FuelType,
    Order,
    OrderEvent,
    OrderStatus,
    User,
    UserRole,
)
from backend.app.services import stock
from backend.app.services.events import publish
from backend.app.services.notifications import send_email, send_sms
from backend.app.services.order_state import change_status, lock_order

WITH_PEOPLE = (joinedload(Order.customer), joinedload(Order.driver), joinedload(Order.location))
ACTIVE_JOB = (OrderStatus.ACCEPTED, OrderStatus.IN_PROGRESS)


def as_utc(moment: datetime) -> datetime:
    return moment.replace(tzinfo=UTC) if moment.tzinfo is None else moment.astimezone(UTC)


def total_kobo(quantity: Decimal, unit_price_kobo: int) -> int:
    return int((quantity * unit_price_kobo).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


# --- reading -----------------------------------------------------------------------------


async def load_order(db: AsyncSession, order_id: int) -> Order | None:
    """The order with everything its page shows, always fresh from the database."""
    stmt = (
        select(Order)
        .where(Order.id == order_id)
        .options(
            *WITH_PEOPLE,
            selectinload(Order.events),
            selectinload(Order.payments),
            selectinload(Order.failures),
        )
        .execution_options(populate_existing=True)
    )
    return (await db.execute(stmt)).scalar_one_or_none()


async def list_orders(
    db: AsyncSession, *where, limit: int, before_id: int | None = None
) -> list[Order]:
    """Newest first. `before_id` continues from the last order of the previous page."""
    stmt = select(Order).options(*WITH_PEOPLE).where(*where).order_by(Order.id.desc()).limit(limit)
    if before_id is not None:
        stmt = stmt.where(Order.id < before_id)
    return list((await db.execute(stmt)).scalars())


def can_see(order: Order, user: User) -> bool:
    if user.role == UserRole.ADMIN or order.user_id == user.id:
        return True
    return user.role == UserRole.DRIVER and order.driver_id == user.id


async def get_visible_order(db: AsyncSession, user: User, order_id: int) -> Order:
    order = await load_order(db, order_id)
    if order is None or not can_see(order, user):
        raise NotFound("Order not found")
    return order


async def announce(db: AsyncSession, order_id: int) -> Order:
    """Reload after a commit and tell every open page about it."""
    order = await load_order(db, order_id)
    assert order is not None
    publish(
        order.id,
        {
            "type": "order.updated",
            "order_id": order.id,
            "status": order.status.value,
            "driver_id": order.driver_id,
            "latitude": order.location.latitude if order.location else None,
            "longitude": order.location.longitude if order.location else None,
        },
    )
    return order


# --- customer ----------------------------------------------------------------------------


async def create_order(
    db: AsyncSession,
    customer: User,
    *,
    fuel_type: FuelType,
    quantity: Decimal,
    delivery_address: str,
    scheduled_time: datetime | None = None,
) -> Order:
    """Without a scheduled time, the order is for as soon as possible."""
    if not settings.MIN_ORDER_QUANTITY <= quantity <= settings.MAX_ORDER_QUANTITY:
        raise InvalidRequest(
            f"Order between {settings.MIN_ORDER_QUANTITY} and {settings.MAX_ORDER_QUANTITY} "
            f"{stock.PRODUCTS[fuel_type].unit}"
        )
    when = as_utc(scheduled_time) if scheduled_time else None
    if when and when <= datetime.now(UTC):
        raise InvalidRequest("Scheduled time must be in the future")

    await stock.reserve(db, fuel_type, quantity)
    price = stock.PRODUCTS[fuel_type].price_kobo()
    order = Order(
        user_id=customer.id,
        fuel_type=fuel_type,
        quantity=quantity,
        unit_price_kobo=price,
        total_kobo=total_kobo(quantity, price),
        status=OrderStatus.PENDING,
        scheduled_time=when,
        delivery_address=delivery_address,
    )
    order.events.append(OrderEvent(to_status=OrderStatus.PENDING, actor_id=customer.id))
    db.add(order)
    await db.commit()
    send_email(
        customer.email,
        "Kaigo order placed",
        f"Hello {customer.name}, order #{order.id} for {stock.describe(fuel_type, quantity)} "
        f"is waiting for payment. It is held for {settings.ORDER_EXPIRY_MINUTES} minutes.",
    )
    return await announce(db, order.id)


async def _cancel(db: AsyncSession, order: Order, *, actor_id: int | None, note: str) -> None:
    """Cancelling and returning the fuel are one step, so neither can happen twice."""
    change_status(db, order, OrderStatus.CANCELLED, actor_id=actor_id, note=note)
    await stock.release(db, order.fuel_type, order.quantity)


async def cancel_order(db: AsyncSession, customer: User, order_id: int) -> Order:
    order = await lock_order(db, order_id)
    if order is None or order.user_id != customer.id:
        raise NotFound("Order not found")
    await _cancel(db, order, actor_id=customer.id, note="Cancelled by the customer")
    await db.commit()
    return await announce(db, order_id)


async def expire_unpaid(db: AsyncSession) -> int:
    """Cancel unpaid orders past their time. Each has its own transaction, so one that a
    customer is paying for right now is skipped instead of holding up the rest."""
    cutoff = datetime.now(UTC) - timedelta(minutes=settings.ORDER_EXPIRY_MINUTES)
    stale = select(Order.id).where(Order.status == OrderStatus.PENDING, Order.created_at < cutoff)
    order_ids = (await db.execute(stale)).scalars().all()
    await db.commit()

    expired = 0
    for order_id in order_ids:
        order = await lock_order(db, order_id, skip_locked=True)
        if order is None or order.status != OrderStatus.PENDING:
            await db.commit()  # nothing changed; lets go of the lock
            continue
        await _cancel(db, order, actor_id=None, note="Not paid in time")
        await db.commit()
        await announce(db, order_id)
        expired += 1
    return expired


# --- admin -------------------------------------------------------------------------------


def tell_driver(driver: User, order_id: int) -> None:
    send_email(
        driver.email,
        "Kaigo: new job",
        f"You have been given order #{order_id}. Open the driver console to start it.",
    )
    send_sms(driver.phone, f"Kaigo: you have been given order #{order_id}")


async def assign_driver(db: AsyncSession, admin: User, order_id: int, driver_id: int) -> Order:
    order = await lock_order(db, order_id)
    if order is None:
        raise NotFound("Order not found")
    if order.status != OrderStatus.PAID:
        # The table allows IN_PROGRESS -> ACCEPTED, but only after a failed delivery.
        raise Conflict(f"Order is {order.status.value} and is not waiting for a driver")
    # Locked so the driver cannot be switched off between this check and the commit.
    driver = await db.get(
        User, driver_id, with_for_update={"key_share": True}, populate_existing=True
    )
    if driver is None or driver.role != UserRole.DRIVER or not driver.is_active:
        raise NotFound("Driver not found")
    change_status(
        db, order, OrderStatus.ACCEPTED, actor_id=admin.id, note=f"Given to {driver.name}"
    )
    order.driver_id = driver.id
    db.add(AdminActionLog(admin_id=admin.id, action=f"Gave order {order_id} to driver {driver_id}"))
    await db.commit()
    tell_driver(driver, order_id)
    return await announce(db, order_id)


async def take_from_driver(db: AsyncSession, order: Order) -> None:
    """Also forgets where the driver was, or the next one would start on the map at that spot."""
    order.driver_id = None
    await db.execute(delete(DriverLocation).where(DriverLocation.order_id == order.id))


async def _release_job(db: AsyncSession, order: Order, *, actor_id: int, note: str) -> None:
    change_status(db, order, OrderStatus.PAID, actor_id=actor_id, note=note)
    await take_from_driver(db, order)


async def unassign_driver(db: AsyncSession, admin: User, order_id: int) -> Order:
    order = await lock_order(db, order_id)
    if order is None:
        raise NotFound("Order not found")
    driver = await db.get(User, order.driver_id) if order.driver_id else None
    await _release_job(db, order, actor_id=admin.id, note="Taken back by an admin")
    db.add(AdminActionLog(admin_id=admin.id, action=f"Took order {order_id} back"))
    await db.commit()
    if driver:
        send_email(driver.email, "Kaigo: job withdrawn", f"Order #{order_id} is no longer yours.")
    return await announce(db, order_id)


async def release_jobs_of(db: AsyncSession, admin: User, driver_id: int) -> int:
    """Put a switched-off driver's open jobs back on the board."""
    mine = select(Order.id).where(Order.driver_id == driver_id, Order.status.in_(ACTIVE_JOB))
    released = 0
    for order_id in (await db.execute(mine)).scalars().all():
        order = await lock_order(db, order_id)
        if order is None or order.driver_id != driver_id or order.status not in ACTIVE_JOB:
            await db.commit()  # nothing changed; lets go of the lock
            continue
        await _release_job(db, order, actor_id=admin.id, note="Driver was switched off")
        await db.commit()
        await announce(db, order_id)
        released += 1
    return released


# --- driver ------------------------------------------------------------------------------


async def lock_own_job(db: AsyncSession, driver: User, order_id: int) -> Order:
    order = await lock_order(db, order_id)
    if order is None or order.driver_id != driver.id:
        raise NotFound("Order not found")
    return order


async def start_job(db: AsyncSession, driver: User, order_id: int) -> Order:
    order = await lock_own_job(db, driver, order_id)
    change_status(db, order, OrderStatus.IN_PROGRESS, actor_id=driver.id)
    await db.commit()
    order = await announce(db, order_id)
    send_email(
        order.customer.email,
        "Kaigo driver on the way",
        f"Your driver {driver.name} is heading out with order #{order_id}.",
    )
    return order


async def reject_job(db: AsyncSession, driver: User, order_id: int) -> Order:
    order = await lock_own_job(db, driver, order_id)
    if order.status != OrderStatus.ACCEPTED:
        # The table allows IN_PROGRESS -> PAID, but only an admin may do that.
        raise Conflict(f"Order is {order.status.value} and can no longer be turned down")
    await _release_job(db, order, actor_id=driver.id, note=f"Turned down by {driver.name}")
    admins = select(User.email).where(User.role == UserRole.ADMIN, User.is_active.is_(True))
    admin_emails = (await db.execute(admins)).scalars().all()
    await db.commit()
    for email in admin_emails:
        send_email(
            email,
            f"Kaigo: order #{order_id} needs a driver",
            f"{driver.name} turned down order #{order_id}. It is back on the board.",
        )
    return await announce(db, order_id)


async def deliver_job(db: AsyncSession, driver: User, order_id: int) -> Order:
    order = await lock_own_job(db, driver, order_id)
    change_status(db, order, OrderStatus.DELIVERED, actor_id=driver.id)
    order.delivered_at = datetime.now(UTC)
    await db.commit()
    order = await announce(db, order_id)
    send_email(
        order.customer.email,
        "Kaigo order delivered",
        f"Order #{order_id} has been delivered. Stay on GO.",
    )
    return order
