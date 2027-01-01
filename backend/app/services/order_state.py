"""The only place an order's status changes.

Every change follows the same three steps inside one database transaction:

1. `lock_order` takes a row lock, so a second request for the same order waits here.
2. `change_status` checks the move against the table below, using the status read under the lock.
3. The caller commits, which saves the change and its history row together.

Locks are always taken in the order: order, then stock or driver. Keeping one order everywhere
is what stops two requests from each holding what the other needs.
"""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.errors import Conflict
from backend.app.models import Order, OrderEvent, OrderStatus

ALLOWED: dict[OrderStatus, set[OrderStatus]] = {
    OrderStatus.PENDING: {OrderStatus.PAID, OrderStatus.CANCELLED},
    OrderStatus.PAID: {OrderStatus.ACCEPTED},
    # Back to PAID when the driver says no or an admin takes the job away.
    OrderStatus.ACCEPTED: {OrderStatus.IN_PROGRESS, OrderStatus.PAID},
    # After a failed delivery: ACCEPTED by a second driver, or UNDELIVERED when that was the last.
    OrderStatus.IN_PROGRESS: {
        OrderStatus.DELIVERED,
        OrderStatus.PAID,
        OrderStatus.ACCEPTED,
        OrderStatus.UNDELIVERED,
    },
    OrderStatus.DELIVERED: set(),
    OrderStatus.CANCELLED: set(),
    OrderStatus.UNDELIVERED: set(),
}


async def lock_order(db: AsyncSession, order_id: int, *, skip_locked: bool = False) -> Order | None:
    """Read the order as it is now and hold it until the transaction ends."""
    stmt = (
        select(Order)
        .where(Order.id == order_id)
        .with_for_update(skip_locked=skip_locked)
        # Without this, SQLAlchemy would hand back the copy it read before the lock.
        .execution_options(populate_existing=True)
    )
    return (await db.execute(stmt)).scalar_one_or_none()


def change_status(
    db: AsyncSession,
    order: Order,
    to: OrderStatus,
    *,
    actor_id: int | None,
    note: str | None = None,
) -> None:
    """Move a locked order. Raises Conflict when the move is not allowed from here."""
    if to not in ALLOWED[order.status]:
        raise Conflict(f"Order is {order.status.value} and cannot become {to.value}")
    db.add(
        OrderEvent(
            order_id=order.id, from_status=order.status, to_status=to, actor_id=actor_id, note=note
        )
    )
    order.status = to
