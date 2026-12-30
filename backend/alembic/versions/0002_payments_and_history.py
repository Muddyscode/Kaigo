"""Payments and order history in their own tables, one location per order, revocable logins

Revision ID: 0002_payments_history
Revises: 0001_kaigo
Create Date: 2026-12-30
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002_payments_history"
down_revision: str | None = "0001_kaigo"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# SQLite does not name the unique constraint on orders.reference. This gives it the name
# Postgres chose, so the same line can drop it on both.
NAMING = {"uq": "%(table_name)s_%(column_0_name)s_key"}


def _created_at() -> sa.Column:
    return sa.Column(
        "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
    )


def upgrade() -> None:
    op.create_table(
        "payments",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "order_id",
            sa.Integer(),
            sa.ForeignKey("orders.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("provider", sa.String(length=16), nullable=False),
        sa.Column("reference", sa.String(length=100), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.Column("amount_kobo", sa.BigInteger(), nullable=False),
        sa.Column("received_kobo", sa.BigInteger(), nullable=True),
        sa.Column("note", sa.String(length=255), nullable=True),
        sa.Column("settled_at", sa.DateTime(timezone=True), nullable=True),
        _created_at(),
        sa.UniqueConstraint("reference", name="uq_payment_reference"),
    )
    op.create_index("ix_payments_order_id", "payments", ["order_id"])
    op.create_index(
        "uq_payment_one_success_per_order",
        "payments",
        ["order_id"],
        unique=True,
        postgresql_where=sa.text("status = 'SUCCEEDED'"),
        sqlite_where=sa.text("status = 'SUCCEEDED'"),
    )
    # The old reference column becomes each order's first payment.
    op.execute(
        """
        INSERT INTO payments
            (order_id, provider, reference, status, amount_kobo, received_kobo, settled_at,
             created_at)
        SELECT id,
               CASE WHEN reference LIKE 'kaigo_demo_%' THEN 'DEMO' ELSE 'PAYSTACK' END,
               reference,
               CASE WHEN status IN ('PENDING', 'CANCELLED') THEN 'INITIALIZED'
                    ELSE 'SUCCEEDED' END,
               total_kobo,
               CASE WHEN status IN ('PENDING', 'CANCELLED') THEN NULL ELSE total_kobo END,
               CASE WHEN status IN ('PENDING', 'CANCELLED') THEN NULL ELSE updated_at END,
               created_at
        FROM orders
        WHERE reference IS NOT NULL
        """
    )

    op.create_table(
        "order_events",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "order_id",
            sa.Integer(),
            sa.ForeignKey("orders.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("from_status", sa.String(length=16), nullable=True),
        sa.Column("to_status", sa.String(length=16), nullable=False),
        sa.Column("actor_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("note", sa.String(length=255), nullable=True),
        _created_at(),
    )
    op.create_index("ix_order_events_order_id", "order_events", ["order_id"])

    with op.batch_alter_table("orders", naming_convention=NAMING) as orders:
        orders.drop_constraint("orders_reference_key", type_="unique")
        orders.drop_column("reference")
        orders.alter_column("total_kobo", existing_type=sa.Integer(), type_=sa.BigInteger())

    with op.batch_alter_table("users") as users:
        users.add_column(sa.Column("pending_email", sa.String(length=255), nullable=True))
        users.add_column(
            sa.Column("token_version", sa.Integer(), nullable=False, server_default="0")
        )

    # Only the newest point of each order is kept from now on.
    op.execute(
        "DELETE FROM driver_locations WHERE id NOT IN "
        "(SELECT MAX(id) FROM driver_locations GROUP BY order_id)"
    )
    op.drop_index("ix_driver_locations_order_id", table_name="driver_locations")
    with op.batch_alter_table("driver_locations") as locations:
        locations.create_unique_constraint("uq_location_order", ["order_id"])

    # An oversold tank becomes an empty one, so the rule below can be added.
    op.execute("UPDATE fuel_stock SET quantity_liters = 0 WHERE quantity_liters < 0")
    with op.batch_alter_table("fuel_stock") as stock:
        stock.create_check_constraint("ck_stock_not_negative", "quantity_liters >= 0")
    # Every fuel has a row from the start, instead of one being added by the first visitor.
    for fuel in ("PETROL_PMS", "DIESEL_AGO"):
        op.execute(
            f"INSERT INTO fuel_stock (fuel_type, quantity_liters) SELECT '{fuel}', 0 "
            f"WHERE NOT EXISTS (SELECT 1 FROM fuel_stock WHERE fuel_type = '{fuel}')"
        )


def downgrade() -> None:
    with op.batch_alter_table("fuel_stock") as stock:
        stock.drop_constraint("ck_stock_not_negative", type_="check")
    with op.batch_alter_table("driver_locations") as locations:
        locations.drop_constraint("uq_location_order", type_="unique")
    op.create_index("ix_driver_locations_order_id", "driver_locations", ["order_id"])
    with op.batch_alter_table("users") as users:
        users.drop_column("token_version")
        users.drop_column("pending_email")
    with op.batch_alter_table("orders") as orders:
        orders.alter_column("total_kobo", existing_type=sa.BigInteger(), type_=sa.Integer())
        orders.add_column(sa.Column("reference", sa.String(length=100), nullable=True))
        orders.create_unique_constraint("orders_reference_key", ["reference"])
    # The old shape holds one reference per order: the paid one, or else the newest.
    op.execute(
        """
        UPDATE orders SET reference = COALESCE(
            (SELECT reference FROM payments
              WHERE order_id = orders.id AND status = 'SUCCEEDED'),
            (SELECT reference FROM payments
              WHERE order_id = orders.id ORDER BY id DESC LIMIT 1))
        """
    )
    op.drop_table("order_events")
    op.drop_table("payments")
