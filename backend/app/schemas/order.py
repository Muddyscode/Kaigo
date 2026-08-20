from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from backend.app.models import FuelType, OrderStatus


class OrderCreate(BaseModel):
    fuel_type: FuelType
    quantity_liters: float = Field(..., gt=0, le=1_000_000)
    delivery_address: str = Field(..., min_length=10, max_length=500)
    scheduled_time: datetime


class OrderPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    driver_id: int | None
    driver_name: str | None = None
    fuel_type: FuelType
    quantity_liters: float
    price_per_liter_kobo: int
    total_kobo: int
    status: OrderStatus
    reference: str | None
    scheduled_time: datetime
    delivered_at: datetime | None
    delivery_address: str
    created_at: datetime
    updated_at: datetime
    last_latitude: float | None = None
    last_longitude: float | None = None


class CatalogItem(BaseModel):
    fuel_type: FuelType
    label: str
    price_per_liter_kobo: int
    quantity_available_liters: float


class LocationUpdate(BaseModel):
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
