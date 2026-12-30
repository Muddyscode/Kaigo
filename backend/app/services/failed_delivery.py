"""What happens when a driver cannot hand the order over.

The first time, another driver is sent. The second time, or when nobody else is working, the fuel
goes back into the tank and the customer gets the money back. All of it is one transaction, so an
order can never be refunded and still on its way.
"""

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.errors import Conflict
from backend.app.models import (
    FailedDelivery,
    Order,
    OrderStatus,
    PaymentStatus,
    User,
    UserRole,
)
from backend.app.services import stock
from backend.app.services.notifications import send_email
from backend.app.services.order_state import change_status
from backend.app.services.orders import (
    ACTIVE_JOB,
    announce,
    lock_own_job,
    take_from_driver,
    tell_driver,
)
from backend.app.services.payments import give_back

MAX_TRIES = 2


async def _next_driver(db: AsyncSession, tried: set[int]) -> User | None:
    """The working driver with the fewest open jobs, leaving out anyone who already tried."""
    open_jobs = (
        select(func.count(Order.id))
        .where(Order.driver_id == User.id, Order.status.in_(ACTIVE_JOB))
        .correlate(User)
        .scalar_subquery()
    )
    candidates = (
        select(User.id)
        .where(User.role == UserRole.DRIVER, User.is_active, User.id.not_in(tried))
        .order_by(open_jobs, User.id)
    )
    for driver_id in (await db.execute(candidates)).scalars().all():
        # Locked, then checked again: an admin may be switching this driver off right now.
        driver = await db.get(
            User, driver_id, with_for_update={"key_share": True}, populate_existing=True
        )
        if driver and driver.is_active:
            return driver
    return None


async def report(db: AsyncSession, driver: User, order_id: int, reason: str) -> None:
    order = await lock_own_job(db, driver, order_id)
    if order.status != OrderStatus.IN_PROGRESS:
        raise Conflict(f"Order is {order.status.value}, so there is no delivery to give up on")

    db.add(FailedDelivery(order_id=order_id, driver_id=driver.id, reason=reason))
    await db.flush()
    failures = select(FailedDelivery.driver_id).where(FailedDelivery.order_id == order_id)
    tried = list((await db.execute(failures)).scalars())
    await take_from_driver(db, order)

    second = await _next_driver(db, set(tried)) if len(tried) < MAX_TRIES else None
    if second:
        note = f"{driver.name} could not deliver: {reason}. Given to {second.name}"
        change_status(db, order, OrderStatus.ACCEPTED, actor_id=driver.id, note=note[:255])
        order.driver_id = second.id
        await db.commit()
        tell_driver(second, order_id)
        order = await announce(db, order_id)
        send_email(
            order.customer.email,
            "Kaigo: another driver is coming",
            f"{driver.name} could not deliver order #{order_id} ({reason}). "
            f"{second.name} is bringing it instead.",
        )
        return

    note = f"{driver.name} could not deliver: {reason}"
    change_status(db, order, OrderStatus.UNDELIVERED, actor_id=driver.id, note=note[:255])
    await stock.release(db, order.fuel_type, order.quantity)
    payment = await give_back(db, order, note="Order could not be delivered")
    returned = payment.status == PaymentStatus.REFUNDED
    await db.commit()
    order = await announce(db, order_id)
    send_email(
        order.customer.email,
        "Kaigo: your order could not be delivered",
        f"We could not deliver order #{order_id} ({reason}). "
        + ("Your money has been returned." if returned else "We will return your money."),
    )
