from fastapi import APIRouter
from pydantic import BaseModel

from backend.app.core.config import settings
from backend.app.core.deps import DbSession
from backend.app.schemas.order import CatalogItem
from backend.app.services.stock import PRODUCTS, list_stock

router = APIRouter(tags=["catalog"])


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
            label=PRODUCTS[row.fuel_type].label,
            unit=PRODUCTS[row.fuel_type].unit,
            unit_price_kobo=PRODUCTS[row.fuel_type].price_kobo(),
            quantity_available=row.quantity,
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
