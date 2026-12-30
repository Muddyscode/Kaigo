from pydantic import BaseModel

from backend.app.models import UserRole
from backend.app.schemas.types import Email, Name, Password, Phone


class RegisterRequest(BaseModel):
    name: Name
    email: Email
    password: Password
    phone: Phone | None = None


class RegisterResponse(BaseModel):
    id: int
    name: str
    email: str
    role: UserRole
    is_verified: bool
    # Only filled in demo mode, where there is no mailbox to open.
    verification_token: str | None = None


class LoginRequest(BaseModel):
    email: Email
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: UserRole
    user_id: int


class MessageResponse(BaseModel):
    message: str


class VerifyEmailRequest(BaseModel):
    token: str


class ForgotPasswordRequest(BaseModel):
    email: Email


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: Password
