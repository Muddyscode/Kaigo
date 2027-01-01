from collections.abc import Callable
from dataclasses import dataclass
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.config import settings
from backend.app.core.errors import Conflict, NotFound
from backend.app.models import FuelStock, FuelType


@dataclass(frozen=True)
class Product:
    label: str
    unit: str
    # Read when asked for, so a price changed in the settings counts from the next order.
    price_kobo: Callable[[], int]


# Selling something new starts here, plus a row in fuel_stock.
PRODUCTS = {
    FuelType.PETROL_PMS: Product("Petrol", "L", lambda: settings.PETROL_PRICE_KOBO),
    FuelType.DIESEL_AGO: Product("Diesel", "L", lambda: settings.DIESEL_PRICE_KOBO),
    FuelType.GAS_LPG: Product("Cooking gas", "kg", lambda: settings.GAS_PRICE_KOBO),
}


def describe(fuel_type: FuelType, quantity: Decimal) -> str:
    """For people: `12.5 kg of cooking gas`."""
    product = PRODUCTS[fuel_type]
    return f"{quantity.normalize():f} {product.unit} of {product.label.lower()}"


async def list_stock(db: AsyncSession) -> list[FuelStock]:
    return list((await db.execute(select(FuelStock).order_by(FuelStock.id))).scalars())


async def lock_stock(db: AsyncSession, fuel_type: FuelType) -> FuelStock:
    stmt = (
        select(FuelStock)
        .where(FuelStock.fuel_type == fuel_type)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    stock = (await db.execute(stmt)).scalar_one_or_none()
    if stock is None:
        raise NotFound(f"{fuel_type.value} is not stocked")
    return stock


async def reserve(db: AsyncSession, fuel_type: FuelType, quantity: Decimal) -> None:
    stock = await lock_stock(db, fuel_type)
    if stock.quantity < quantity:
        raise Conflict(f"Not enough {PRODUCTS[fuel_type].label.lower()} in stock")
    stock.quantity -= quantity


async def release(db: AsyncSession, fuel_type: FuelType, quantity: Decimal) -> None:
    stock = await lock_stock(db, fuel_type)
    stock.quantity += quantity


async def set_quantity(db: AsyncSession, fuel_type: FuelType, quantity: Decimal) -> FuelStock:
    stock = await lock_stock(db, fuel_type)
    stock.quantity = quantity
    return stock
