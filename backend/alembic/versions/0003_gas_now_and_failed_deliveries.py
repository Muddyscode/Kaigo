"""Cooking gas, delivery as soon as possible, and deliveries that fail

Revision ID: 0003_gas_now_failures
Revises: 0002_payments_history
Create Date: 2026-12-30
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0003_gas_now_failures"
down_revision: str | None = "0002_payments_history"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# Gas is sold by weight, so the columns no longer say liters. Written as plain SQL because it is
# the same on Postgres and SQLite, and both carry the stock check along with the new name.
RENAMED = [
    ("orders", "quantity_liters", "quantity"),
    ("orders", "price_per_liter_kobo", "unit_price_kobo"),
    ("fuel_stock", "quantity_liters", "quantity"),
]


def upgrade() -> None:
    for table, old, new in RENAMED:
        op.execute(f"ALTER TABLE {table} RENAME COLUMN {old} TO {new}")
    with op.batch_alter_table("orders") as orders:
        orders.alter_column(
            "scheduled_time", existing_type=sa.DateTime(timezone=True), nullable=True
        )
    op.create_table(
        "failed_deliveries",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "order_id",
            sa.Integer(),
            sa.ForeignKey("orders.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("driver_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("reason", sa.String(length=200), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
    )
    op.create_index("ix_failed_deliveries_order_id", "failed_deliveries", ["order_id"])
    op.execute("INSERT INTO fuel_stock (fuel_type, quantity) VALUES ('GAS_LPG', 0)")


def downgrade() -> None:
    """The older version has no word for gas or for a failed delivery. Gas orders are removed,
    and an undelivered order becomes a cancelled one."""
    op.drop_table("failed_deliveries")
    for child in ("payments", "order_events", "driver_locations"):
        op.execute(
            f"DELETE FROM {child} WHERE order_id IN "
            "(SELECT id FROM orders WHERE fuel_type = 'GAS_LPG')"
        )
    op.execute("DELETE FROM orders WHERE fuel_type = 'GAS_LPG'")
    op.execute("DELETE FROM fuel_stock WHERE fuel_type = 'GAS_LPG'")
    op.execute("UPDATE orders SET status = 'CANCELLED' WHERE status = 'UNDELIVERED'")
    op.execute("UPDATE order_events SET to_status = 'CANCELLED' WHERE to_status = 'UNDELIVERED'")
    op.execute("UPDATE payments SET status = 'FAILED' WHERE status = 'REFUNDED'")
    op.execute("UPDATE orders SET scheduled_time = created_at WHERE scheduled_time IS NULL")
    with op.batch_alter_table("orders") as orders:
        orders.alter_column(
            "scheduled_time", existing_type=sa.DateTime(timezone=True), nullable=False
        )
    for table, old, new in RENAMED:
        op.execute(f"ALTER TABLE {table} RENAME COLUMN {new} TO {old}")
