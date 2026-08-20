from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.db import get_db
from backend.app.models import FuelStock, FuelType
from backend.app.schemas.order import CatalogItem
from backend.app.services.orders import ensure_catalog, price_kobo_for

router = APIRouter(prefix="/catalog", tags=["catalog"])

LABELS = {
    FuelType.PETROL_PMS: "Petrol (PMS)",
    FuelType.DIESEL_AGO: "Diesel (AGO)",
}


@router.get("", response_model=list[CatalogItem])
async def get_catalog(db: AsyncSession = Depends(get_db)):
    await ensure_catalog(db)
    rows = (await db.execute(select(FuelStock))).scalars().all()
    return [
        CatalogItem(
            fuel_type=row.fuel_type,
            label=LABELS[row.fuel_type],
            price_per_liter_kobo=price_kobo_for(row.fuel_type),
            quantity_available_liters=float(row.quantity_liters),
        )
        for row in rows
    ]
