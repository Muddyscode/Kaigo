from datetime import datetime

from pydantic import BaseModel, ConfigDict, model_validator

from backend.app.models import UserRole
from backend.app.schemas.types import Email, Name, Password, Phone


class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    pending_email: str | None
    role: UserRole
    phone: str | None
    is_verified: bool
    is_active: bool
    created_at: datetime
    last_login: datetime | None


class UserUpdate(BaseModel):
    """Leave a field out to keep it. Only the phone number can be cleared with null."""

    name: Name | None = None
    email: Email | None = None
    phone: Phone | None = None
    password: Password | None = None
    current_password: str | None = None

    @model_validator(mode="after")
    def _no_null_where_a_value_is_required(self) -> "UserUpdate":
        for field in ("name", "email", "password"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null")
        return self
