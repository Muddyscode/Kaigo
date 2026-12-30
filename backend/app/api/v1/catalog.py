from fastapi import APIRouter
from pydantic import BaseModel

from backend.app.core.config import settings
from backend.app.core.deps import DbSession
from backend.app.models import FuelType
from backend.app.schemas.order import CatalogItem
from backend.app.services.stock import list_stock, price_kobo_for

router = APIRouter(tags=["catalog"])

LABELS = {
    FuelType.PETROL_PMS: "Petrol",
    FuelType.DIESEL_AGO: "Diesel",
}


class PublicConfig(BaseModel):
    demo_mode: bool
    card_payments: bool
    order_expiry_minutes: int
    demo_password: str | None


@router.get("/catalog", response_model=list[CatalogItem])
async def get_catalog(db: DbSession):
    return [
        CatalogItem(
            fuel_type=row.fuel_type,
            label=LABELS[row.fuel_type],
            price_per_liter_kobo=price_kobo_for(row.fuel_type),
            quantity_available_liters=row.quantity_liters,
        )
        for row in await list_stock(db)
    ]


@router.get("/config", response_model=PublicConfig)
async def get_config():
    """What the web app may offer here: simulated payment, card payment, demo sign-in."""
    return PublicConfig(
        demo_mode=settings.DEMO_MODE,
        card_payments=bool(settings.PAYSTACK_SECRET_KEY),
        order_expiry_minutes=settings.ORDER_EXPIRY_MINUTES,
        demo_password=settings.SEED_PASSWORD if settings.DEMO_MODE else None,
    )
