from pydantic import BaseModel, EmailStr, Field

from backend.app.models import FuelType, OrderStatus


class DriverCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=100)
    phone: str | None = Field(None, max_length=32)


class StockUpdate(BaseModel):
    quantity_liters: float = Field(..., ge=0)


class StockPublic(BaseModel):
    fuel_type: FuelType
    quantity_liters: float


class DashboardStats(BaseModel):
    orders_by_status: dict[OrderStatus, int]
    liters_delivered: float
    revenue_kobo: int
    stock: list[StockPublic]
    active_drivers: int
    customers: int
