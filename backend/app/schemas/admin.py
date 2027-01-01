from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from backend.app.models import FuelType, OrderStatus
from backend.app.schemas.types import Email, Name, Password, Phone, Quantity


class DriverCreate(BaseModel):
    name: Name
    email: Email
    password: Password
    phone: Phone | None = None


class StockUpdate(BaseModel):
    quantity: Decimal = Field(ge=0, le=1_000_000_000, decimal_places=2, allow_inf_nan=False)


class StockPublic(BaseModel):
    fuel_type: FuelType
    quantity: Quantity
    unit: str


class RefundDue(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    order_id: int
    reference: str
    received_kobo: int
    note: str | None
    settled_at: datetime


class AdminAction(BaseModel):
    id: int
    admin_name: str
    action: str
    created_at: datetime


class DashboardStats(BaseModel):
    orders_by_status: dict[OrderStatus, int]
    # One line per fuel: litres and kilograms cannot be added together.
    delivered: list[StockPublic]
    revenue_kobo: int
    stock: list[StockPublic]
    active_drivers: int
    customers: int
    refunds_due: list[RefundDue]
    recent_actions: list[AdminAction]
