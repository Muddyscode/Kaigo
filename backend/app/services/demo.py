"""Keeps a public demo usable by the next visitor. Nothing here runs unless DEMO_MODE is on."""

from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import delete, exists, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.config import settings
from backend.app.core.errors import Forbidden
from backend.app.models import (
    AdminActionLog,
    FailedDelivery,
    FuelStock,
    Order,
    OrderEvent,
    User,
    UserRole,
)

FULL_TANK = Decimal("10000")
NEARLY_EMPTY = FULL_TANK / 10

ACCOUNTS = [
    ("Kaigo Admin", "admin@example.com", UserRole.ADMIN, None),
    ("Kaigo Driver", "driver@example.com", UserRole.DRIVER, "+234 800 000 0001"),
    ("Second Driver", "driver2@example.com", UserRole.DRIVER, "+234 800 000 0002"),
    ("Kaigo Customer", "user@example.com", UserRole.USER, "+234 800 000 0003"),
]
EMAILS = [email for _, email, _, _ in ACCOUNTS]


def refuse_if_shared(user: User) -> None:
    """Everyone signs in to these accounts, so one visitor must not lock the others out."""
    if settings.DEMO_MODE and user.email in EMAILS:
        raise Forbidden("Everyone shares the demo accounts, so they can't be changed")


async def tidy(db: AsyncSession) -> None:
    """Remove what visitors typed after DEMO_KEEP_HOURS, their own accounts included, and fill
    any tank they emptied."""
    cutoff = datetime.now(UTC) - timedelta(hours=settings.DEMO_KEEP_HOURS)
    await db.execute(delete(Order).where(Order.created_at < cutoff))
    await db.execute(delete(AdminActionLog).where(AdminActionLog.created_at < cutoff))
    still_used = (
        select(Order.id).where((Order.user_id == User.id) | (Order.driver_id == User.id)),
        select(OrderEvent.id).where(OrderEvent.actor_id == User.id),
        select(FailedDelivery.id).where(FailedDelivery.driver_id == User.id),
        select(AdminActionLog.id).where(AdminActionLog.admin_id == User.id),
    )
    await db.execute(
        delete(User).where(
            User.created_at < cutoff,
            User.email.not_in(EMAILS),
            *(~exists(use) for use in still_used),
        )
    )
    await db.execute(
        update(FuelStock).where(FuelStock.quantity < NEARLY_EMPTY).values(quantity=FULL_TANK)
    )
    await db.commit()
