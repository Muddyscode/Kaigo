import enum
from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    Dialect,
    Enum,
    Float,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    TypeDecorator,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.app.db import Base


class UtcDateTime(TypeDecorator):
    """SQLite forgets time zones. Without this, times read from it would reach the web app
    unmarked, and a phone in Lagos would show them an hour off."""

    impl = DateTime(timezone=True)
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        return value.astimezone(UTC) if value else None

    def process_result_value(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        return value.replace(tzinfo=UTC) if value and value.tzinfo is None else value


class UserRole(enum.StrEnum):
    ADMIN = "ADMIN"
    USER = "USER"
    DRIVER = "DRIVER"


class FuelType(enum.StrEnum):
    PETROL_PMS = "PETROL_PMS"
    DIESEL_AGO = "DIESEL_AGO"
    GAS_LPG = "GAS_LPG"


class OrderStatus(enum.StrEnum):
    PENDING = "PENDING"
    PAID = "PAID"
    ACCEPTED = "ACCEPTED"
    IN_PROGRESS = "IN_PROGRESS"
    DELIVERED = "DELIVERED"
    CANCELLED = "CANCELLED"
    # Two drivers tried. The fuel is back in the tank and the money goes back to the customer.
    UNDELIVERED = "UNDELIVERED"


class PaymentStatus(enum.StrEnum):
    INITIALIZED = "INITIALIZED"
    SUCCEEDED = "SUCCEEDED"
    FAILED = "FAILED"
    # We hold money that must go back: a late, repeated or wrong-amount payment, or one for an
    # order that could not be delivered.
    REFUND_DUE = "REFUND_DUE"
    REFUNDED = "REFUNDED"


class PaymentProvider(enum.StrEnum):
    PAYSTACK = "PAYSTACK"
    DEMO = "DEMO"


def _created_at() -> Mapped[datetime]:
    return mapped_column(UtcDateTime, server_default=func.now(), nullable=False)


def _updated_at() -> Mapped[datetime]:
    return mapped_column(
        UtcDateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )


class User(Base):
    __tablename__ = "users"
    __table_args__ = (UniqueConstraint("email", name="uq_user_email"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(255), index=True)
    # A new address waits here until its owner opens the link sent to it.
    pending_email: Mapped[str | None] = mapped_column(String(255))
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[UserRole] = mapped_column(
        Enum(UserRole, native_enum=False, length=16), default=UserRole.USER
    )
    phone: Mapped[str | None] = mapped_column(String(32))
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    # Part of every login token. Adding one ends every login made before.
    token_version: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    verification_token_hash: Mapped[str | None] = mapped_column(String(64))
    verification_token_expires_at: Mapped[datetime | None] = mapped_column(UtcDateTime)
    reset_token_hash: Mapped[str | None] = mapped_column(String(64))
    reset_token_expires_at: Mapped[datetime | None] = mapped_column(UtcDateTime)
    created_at: Mapped[datetime] = _created_at()
    updated_at: Mapped[datetime] = _updated_at()
    last_login: Mapped[datetime | None] = mapped_column(UtcDateTime)


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    driver_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), index=True)
    fuel_type: Mapped[FuelType] = mapped_column(Enum(FuelType, native_enum=False, length=32))
    # Litres, or kilograms of cooking gas. services/stock.py knows which.
    quantity: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    unit_price_kobo: Mapped[int] = mapped_column(Integer)
    total_kobo: Mapped[int] = mapped_column(BigInteger)
    # Only services/order_state.py writes this column.
    status: Mapped[OrderStatus] = mapped_column(
        Enum(OrderStatus, native_enum=False, length=16), default=OrderStatus.PENDING, index=True
    )
    # Empty means as soon as possible.
    scheduled_time: Mapped[datetime | None] = mapped_column(UtcDateTime)
    delivered_at: Mapped[datetime | None] = mapped_column(UtcDateTime)
    delivery_address: Mapped[str] = mapped_column(String(500))
    created_at: Mapped[datetime] = _created_at()
    updated_at: Mapped[datetime] = _updated_at()

    customer: Mapped[User] = relationship(foreign_keys=[user_id])
    driver: Mapped[User | None] = relationship(foreign_keys=[driver_id])
    location: Mapped["DriverLocation | None"] = relationship(cascade="all, delete-orphan")
    events: Mapped[list["OrderEvent"]] = relationship(
        cascade="all, delete-orphan", order_by="OrderEvent.id"
    )
    failures: Mapped[list["FailedDelivery"]] = relationship(
        cascade="all, delete-orphan", order_by="FailedDelivery.id"
    )
    payments: Mapped[list["Payment"]] = relationship(
        back_populates="order", cascade="all, delete-orphan", order_by="Payment.id"
    )


class OrderEvent(Base):
    """One row per status change: what moved, when, and who did it."""

    __tablename__ = "order_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    from_status: Mapped[OrderStatus | None] = mapped_column(
        Enum(OrderStatus, native_enum=False, length=16)
    )
    to_status: Mapped[OrderStatus] = mapped_column(Enum(OrderStatus, native_enum=False, length=16))
    # Empty when the system acted, for example when an unpaid order expired.
    actor_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    note: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = _created_at()


class FailedDelivery(Base):
    """A driver set out and came back with the fuel."""

    __tablename__ = "failed_deliveries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    driver_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    reason: Mapped[str] = mapped_column(String(200))
    created_at: Mapped[datetime] = _created_at()


class Payment(Base):
    """One row per attempt to pay, so opening checkout twice never loses a reference."""

    __tablename__ = "payments"
    __table_args__ = (
        UniqueConstraint("reference", name="uq_payment_reference"),
        # The database itself refuses to let one order be paid for twice.
        Index(
            "uq_payment_one_success_per_order",
            "order_id",
            unique=True,
            postgresql_where=text("status = 'SUCCEEDED'"),
            sqlite_where=text("status = 'SUCCEEDED'"),
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    provider: Mapped[PaymentProvider] = mapped_column(
        Enum(PaymentProvider, native_enum=False, length=16)
    )
    reference: Mapped[str] = mapped_column(String(100))
    status: Mapped[PaymentStatus] = mapped_column(
        Enum(PaymentStatus, native_enum=False, length=16), default=PaymentStatus.INITIALIZED
    )
    # What was asked for, then what the provider says really arrived.
    amount_kobo: Mapped[int] = mapped_column(BigInteger)
    received_kobo: Mapped[int | None] = mapped_column(BigInteger)
    note: Mapped[str | None] = mapped_column(String(255))
    settled_at: Mapped[datetime | None] = mapped_column(UtcDateTime)
    created_at: Mapped[datetime] = _created_at()

    order: Mapped[Order] = relationship(back_populates="payments")


class FuelStock(Base):
    __tablename__ = "fuel_stock"
    __table_args__ = (CheckConstraint("quantity >= 0", name="ck_stock_not_negative"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    fuel_type: Mapped[FuelType] = mapped_column(
        Enum(FuelType, native_enum=False, length=32), unique=True
    )
    quantity: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)
    updated_at: Mapped[datetime] = _updated_at()


class AdminActionLog(Base):
    __tablename__ = "admin_action_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    admin_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    action: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = _created_at()

    admin: Mapped[User] = relationship()


class DriverLocation(Base):
    """The driver's latest position for an order. Each update replaces the last."""

    __tablename__ = "driver_locations"
    __table_args__ = (UniqueConstraint("order_id", name="uq_location_order"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"))
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    updated_at: Mapped[datetime] = _updated_at()
