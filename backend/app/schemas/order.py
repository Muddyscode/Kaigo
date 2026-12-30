from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from backend.app.models import FuelType, OrderStatus
from backend.app.schemas.types import Liters


class OrderCreate(BaseModel):
    fuel_type: FuelType
    quantity_liters: Decimal = Field(gt=0, decimal_places=2, max_digits=12, allow_inf_nan=False)
    delivery_address: str = Field(min_length=10, max_length=500)
    scheduled_time: datetime


class OrderEventPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    to_status: OrderStatus
    note: str | None
    created_at: datetime


class OrderPublic(BaseModel):
    id: int
    status: OrderStatus
    fuel_type: FuelType
    quantity_liters: Liters
    price_per_liter_kobo: int
    total_kobo: int
    delivery_address: str
    scheduled_time: datetime
    delivered_at: datetime | None
    created_at: datetime
    driver_id: int | None
    driver_name: str | None
    # Filled for the driver on the job and for admins.
    customer_name: str | None = None
    customer_phone: str | None = None
    last_latitude: float | None
    last_longitude: float | None


class OrderDetail(OrderPublic):
    history: list[OrderEventPublic]
    refund_due_kobo: int


class CatalogItem(BaseModel):
    fuel_type: FuelType
    label: str
    price_per_liter_kobo: int
    quantity_available_liters: Liters


class LocationUpdate(BaseModel):
    latitude: float = Field(ge=-90, le=90, allow_inf_nan=False)
    longitude: float = Field(ge=-180, le=180, allow_inf_nan=False)


class CheckoutPublic(BaseModel):
    payment_url: str
