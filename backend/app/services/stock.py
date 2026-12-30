from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.config import settings
from backend.app.core.errors import Conflict, NotFound
from backend.app.models import FuelStock, FuelType

PRICES = {
    FuelType.PETROL_PMS: lambda: settings.PETROL_PRICE_KOBO,
    FuelType.DIESEL_AGO: lambda: settings.DIESEL_PRICE_KOBO,
}


def price_kobo_for(fuel_type: FuelType) -> int:
    return PRICES[fuel_type]()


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


async def reserve(db: AsyncSession, fuel_type: FuelType, liters: Decimal) -> None:
    stock = await lock_stock(db, fuel_type)
    if stock.quantity_liters < liters:
        raise Conflict("Not enough fuel in stock")
    stock.quantity_liters -= liters


async def release(db: AsyncSession, fuel_type: FuelType, liters: Decimal) -> None:
    stock = await lock_stock(db, fuel_type)
    stock.quantity_liters += liters


async def set_quantity(db: AsyncSession, fuel_type: FuelType, liters: Decimal) -> FuelStock:
    stock = await lock_stock(db, fuel_type)
    stock.quantity_liters = liters
    return stock
