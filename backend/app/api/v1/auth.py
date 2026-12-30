from typing import Annotated

from fastapi import APIRouter, Depends, Request, status
from fastapi.security import OAuth2PasswordRequestForm

from backend.app.core.config import settings
from backend.app.core.deps import DbSession
from backend.app.core.limiter import limiter, login_limit
from backend.app.schemas.auth import (
    ForgotPasswordRequest,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    RegisterResponse,
    ResetPasswordRequest,
    TokenResponse,
    VerifyEmailRequest,
)
from backend.app.services import accounts

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=RegisterResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("5/minute")
async def register(request: Request, payload: RegisterRequest, db: DbSession):
    user, token = await accounts.register(db, **payload.model_dump())
    return RegisterResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        is_verified=user.is_verified,
        verification_token=token if settings.DEMO_MODE else None,
    )


@router.post("/verify-email", response_model=MessageResponse)
@limiter.limit("10/minute")
async def verify_email(request: Request, payload: VerifyEmailRequest, db: DbSession):
    """POST, not GET: a token in an address ends up in server logs and browser history."""
    await accounts.verify_email(db, payload.token)
    return MessageResponse(message="Email confirmed")


async def _log_in(db: DbSession, email: str, password: str) -> TokenResponse:
    user, token = await accounts.log_in(db, email, password)
    return TokenResponse(access_token=token, role=user.role, user_id=user.id)


@router.post("/login", response_model=TokenResponse)
@login_limit
async def login(request: Request, payload: LoginRequest, db: DbSession):
    return await _log_in(db, payload.email, payload.password)


@router.post("/login-form", response_model=TokenResponse)
@login_limit
async def login_form(
    request: Request, form: Annotated[OAuth2PasswordRequestForm, Depends()], db: DbSession
):
    """The same login as a form, which is what the Authorize button in /docs sends."""
    return await _log_in(db, form.username, form.password)


@router.post("/forgot-password", response_model=MessageResponse)
@limiter.limit("5/minute")
async def forgot_password(request: Request, payload: ForgotPasswordRequest, db: DbSession):
    await accounts.request_password_reset(db, payload.email)
    return MessageResponse(message="If that email is registered, a reset link has been sent.")


@router.post("/reset-password", response_model=MessageResponse)
@limiter.limit("5/minute")
async def reset_password(request: Request, payload: ResetPasswordRequest, db: DbSession):
    await accounts.reset_password(db, payload.token, payload.new_password)
    return MessageResponse(message="Password changed. Sign in with the new one.")
