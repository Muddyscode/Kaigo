"""Keeps a public demo usable by the next visitor. Nothing here runs unless DEMO_MODE is on."""

import secrets
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import delete, exists, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.config import settings
from backend.app.core.errors import Forbidden
from backend.app.core.security import hash_password
from backend.app.models import (
    AdminActionLog,
    FailedDelivery,
    FuelStock,
    FuelType,
    Order,
    OrderEvent,
    OrderStatus,
    Payment,
    PaymentProvider,
    PaymentStatus,
    User,
    UserRole,
)
from backend.app.services.stock import PRODUCTS, list_stock, reserve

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


async def open_up(db: AsyncSession) -> None:
    """Accounts, fuel and an evening's orders. Changes nothing that is already there."""
    existing = set(await db.scalars(select(User.email).where(User.email.in_(EMAILS))))
    if missing := [account for account in ACCOUNTS if account[1] not in existing]:
        # Only now, because hashing is slow on purpose.
        password_hash = await hash_password(settings.SEED_PASSWORD)
        db.add_all(
            User(
                name=name,
                email=email,
                password_hash=password_hash,
                role=role,
                phone=phone,
                is_verified=True,
            )
            for name, email, role, phone in missing
        )
    for tank in await list_stock(db):
        if tank.quantity == 0:
            tank.quantity = FULL_TANK
    await db.commit()
    await stage(db)


# A made-up evening, so nobody opens an empty app: who, fuel, how much, hours ago, how it stands,
# and where. The newest two wait for the visitor to send a driver.
NEIGHBOURS = [
    (
        "Amaka Obi",
        "GAS_LPG",
        "12.5",
        7.5,
        "DELIVERED",
        "Bode Thomas, Surulere, near the pharmacy",
    ),
    ("Tunde Bakare", "PETROL_PMS", "25", 6, "DELIVERED", "Allen Avenue, Ikeja, the gate is black"),
    (
        "Ngozi Eze",
        "DIESEL_AGO",
        "300",
        5.5,
        "DELIVERED",
        "Admiralty Way, Lekki, after the bank",
    ),
    ("Musa Ibrahim", "PETROL_PMS", "10", 4, "DELIVERED", "Ogudu Road, Ojota, opposite the mosque"),
    (
        "Kemi Adeyemi",
        "GAS_LPG",
        "6",
        3,
        "DELIVERED",
        "Akoka, Yaba, yellow house at the junction",
    ),
    ("Chidi Nwosu", "PETROL_PMS", "50", 2, "DELIVERED", "Festac, 2nd Avenue, beside the school"),
    (
        "Halima Sani",
        "DIESEL_AGO",
        "100",
        0.7,
        "IN_PROGRESS",
        "Gbagada Phase 2, by the water tank",
    ),
    (
        "Ebuka Okoro",
        "PETROL_PMS",
        "25",
        0.3,
        "PAID",
        "Magodo, after the transformer, green gate",
    ),
    (
        "Folake Ojo",
        "GAS_LPG",
        "12.5",
        0.1,
        "PAID",
        "Ogba, Aguda, blue gate, call when close",
    ),
]
ROAD = [
    OrderStatus.PENDING,
    OrderStatus.PAID,
    OrderStatus.ACCEPTED,
    OrderStatus.IN_PROGRESS,
    OrderStatus.DELIVERED,
]


async def stage(db: AsyncSession) -> None:
    """Give the demo an evening's orders, unless the last one is still standing."""
    emails = [f"{name.split()[0].lower()}@demo.example.com" for name, *_ in NEIGHBOURS]
    found = await db.scalars(select(User).where(User.email.in_(emails + EMAILS)))
    people = {user.email: user for user in found}
    neighbours = [people[email].id for email in emails if email in people]
    standing = await db.scalar(select(Order.id).where(Order.user_id.in_(neighbours)).limit(1))
    if standing or not set(EMAILS) <= people.keys():
        return
    admin, driver, _, _ = (people[email] for email in EMAILS)
    now = datetime.now(UTC)
    for email, (name, fuel, quantity, hours, status, address) in zip(
        emails, NEIGHBOURS, strict=True
    ):
        customer = people.get(email)
        if customer is None:
            # Nobody can sign in to these: no password matches "!".
            customer = User(name=name, email=email, password_hash="!", is_verified=True)
            db.add(customer)
            await db.flush()
        price = PRODUCTS[FuelType(fuel)].price_kobo()
        await reserve(db, FuelType(fuel), Decimal(quantity))
        placed_at = now - timedelta(hours=hours)
        total = int(Decimal(quantity) * price)
        road = ROAD[: ROAD.index(OrderStatus(status)) + 1]
        delivered = placed_at + timedelta(minutes=48)
        order = Order(
            user_id=customer.id,
            driver_id=driver.id if OrderStatus.ACCEPTED in road else None,
            fuel_type=FuelType(fuel),
            quantity=Decimal(quantity),
            unit_price_kobo=price,
            total_kobo=total,
            status=OrderStatus(status),
            delivery_address=address,
            created_at=placed_at,
            delivered_at=delivered if OrderStatus.DELIVERED in road else None,
        )
        order.events = [
            OrderEvent(
                from_status=road[step - 1] if step else None,
                to_status=reached,
                actor_id=(customer, customer, admin, driver, driver)[step].id,
                created_at=min(now, placed_at + timedelta(minutes=12 * step)),
            )
            for step, reached in enumerate(road)
        ]
        order.payments = [
            Payment(
                provider=PaymentProvider.DEMO,
                reference=f"demo_{secrets.token_hex(8)}",
                status=PaymentStatus.SUCCEEDED,
                amount_kobo=total,
                received_kobo=total,
                settled_at=placed_at,
            )
        ]
        db.add(order)
    await db.commit()


async def tidy(db: AsyncSession) -> None:
    """Remove what visitors typed after DEMO_KEEP_HOURS, their own accounts included, fill any
    tank they emptied, and set out a new evening when the last one is gone."""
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
    await stage(db)
