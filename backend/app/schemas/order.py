from datetime import datetime
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from backend.app.models import FuelType, OrderStatus
from backend.app.schemas.types import Quantity


class OrderCreate(BaseModel):
    fuel_type: FuelType
    quantity: Decimal = Field(gt=0, decimal_places=2, max_digits=12, allow_inf_nan=False)
    delivery_address: str = Field(min_length=10, max_length=500)
    # Left out or null: as soon as possible.
    scheduled_time: datetime | None = None


class OrderEventPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    to_status: OrderStatus
    note: str | None
    created_at: datetime


class FailedDeliveryPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    reason: str
    created_at: datetime


class OrderPublic(BaseModel):
    id: int
    status: OrderStatus
    fuel_type: FuelType
    quantity: Quantity
    unit: str
    unit_price_kobo: int
    total_kobo: int
    delivery_address: str
    scheduled_time: datetime | None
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
    failed_deliveries: list[FailedDeliveryPublic]
    # Money on its way back, and money already back.
    refund_due_kobo: int
    refunded_kobo: int


class CatalogItem(BaseModel):
    fuel_type: FuelType
    label: str
    unit: str
    unit_price_kobo: int
    quantity_available: Quantity


class LocationUpdate(BaseModel):
    latitude: float = Field(ge=-90, le=90, allow_inf_nan=False)
    longitude: float = Field(ge=-180, le=180, allow_inf_nan=False)


class DeliveryProblem(BaseModel):
    """Why the driver is bringing the order back. The customer reads this."""

    reason: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=200)]


class CheckoutPublic(BaseModel):
    payment_url: str
