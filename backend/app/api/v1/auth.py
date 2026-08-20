from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.config import settings
from backend.app.core.deps import get_current_user
from backend.app.core.limiter import limiter
from backend.app.core.security import (
    create_access_token,
    hash_password,
    hash_token,
    new_url_token,
    token_expiry,
    validate_password,
    verify_password,
)
from backend.app.db import get_db
from backend.app.models import User, UserRole
from backend.app.schemas.auth import (
    ForgotPasswordRequest,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    RegisterResponse,
    ResetPasswordRequest,
    TokenResponse,
)
from backend.app.schemas.user import UserPublic
from backend.app.services.notifications import send_email
import logging
from datetime import datetime, timezone

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["auth"])


async def _issue_token(user: User, db: AsyncSession) -> TokenResponse:
    user.last_login = datetime.now(timezone.utc)
    await db.commit()
    return TokenResponse(
        access_token=create_access_token(user_id=user.id, role=user.role.value),
        role=user.role.value,
        user_id=user.id,
    )


@router.post("/register", response_model=RegisterResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("5/minute")
async def register(
    request: Request,
    payload: RegisterRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    if not validate_password(payload.password):
        raise HTTPException(
            status_code=400,
            detail="Password must be 8+ characters with letters, numbers, and a special character",
        )
    token = new_url_token()
    user = User(
        name=payload.name,
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
        role=UserRole.USER,
        phone=payload.phone,
        is_verified=False,
        is_active=True,
        verification_token_hash=hash_token(token),
        verification_token_expires_at=token_expiry(hours=24),
    )
    db.add(user)
    try:
        await db.commit()
        await db.refresh(user)
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=400, detail="Email already registered")

    verify_url = f"{settings.FRONTEND_ORIGIN}/verify?token={token}"
    logger.info("Kaigo verification link for %s: %s", user.email, verify_url)
    background_tasks.add_task(
        send_email,
        user.email,
        "Verify your Kaigo email",
        f"Hello {user.name}, verify your Kaigo account: {verify_url}",
    )
    return RegisterResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        role=user.role.value,
        is_verified=user.is_verified,
        verification_token=token if settings.DEMO_PAYMENTS else None,
    )


@router.get("/verify-email", response_model=MessageResponse)
async def verify_email(token: str, db: AsyncSession = Depends(get_db)):
    digest = hash_token(token)
    user = (
        await db.execute(select(User).where(User.verification_token_hash == digest))
    ).scalar_one_or_none()
    now = datetime.now(timezone.utc)
    expires = user.verification_token_expires_at if user else None
    if expires and expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if user is None or expires is None or expires < now:
        raise HTTPException(status_code=400, detail="Invalid or expired verification token")
    user.is_verified = True
    user.verification_token_hash = None
    user.verification_token_expires_at = None
    await db.commit()
    return MessageResponse(message="Email verified successfully")


@router.post("/login", response_model=TokenResponse)
@limiter.limit("10/minute")
async def login(request: Request, payload: LoginRequest, db: AsyncSession = Depends(get_db)):
    return await _login(payload.email, payload.password, db)


@router.post("/login-form", response_model=TokenResponse)
async def login_form(
    form: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
):
    return await _login(form.username, form.password, db)


async def _login(email: str, password: str, db: AsyncSession) -> TokenResponse:
    user = (await db.execute(select(User).where(User.email == email.lower()))).scalar_one_or_none()
    if user is None or not verify_password(password, user.password_hash):
        raise HTTPException(status_code=400, detail="Invalid email or password")
    if not user.is_verified:
        raise HTTPException(status_code=403, detail="Email not verified")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is deactivated")
    return await _issue_token(user, db)


@router.post("/forgot-password", response_model=MessageResponse)
@limiter.limit("5/minute")
async def forgot_password(
    request: Request,
    payload: ForgotPasswordRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    message = "If that email is registered, a reset link has been sent."
    user = (
        await db.execute(select(User).where(User.email == payload.email.lower()))
    ).scalar_one_or_none()
    if user is None:
        return MessageResponse(message=message)
    token = new_url_token()
    user.reset_token_hash = hash_token(token)
    user.reset_token_expires_at = token_expiry(hours=1)
    await db.commit()
    reset_url = f"{settings.FRONTEND_ORIGIN}/reset-password?token={token}"
    background_tasks.add_task(
        send_email,
        user.email,
        "Reset your Kaigo password",
        f"Reset your password: {reset_url}",
    )
    return MessageResponse(message=message)


@router.post("/reset-password", response_model=MessageResponse)
async def reset_password(payload: ResetPasswordRequest, db: AsyncSession = Depends(get_db)):
    if not validate_password(payload.new_password):
        raise HTTPException(
            status_code=400,
            detail="Password must be 8+ characters with letters, numbers, and a special character",
        )
    digest = hash_token(payload.token)
    user = (await db.execute(select(User).where(User.reset_token_hash == digest))).scalar_one_or_none()
    now = datetime.now(timezone.utc)
    expires = user.reset_token_expires_at if user else None
    if expires and expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if user is None or expires is None or expires < now:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    user.password_hash = hash_password(payload.new_password)
    user.reset_token_hash = None
    user.reset_token_expires_at = None
    await db.commit()
    return MessageResponse(message="Password reset successfully")


@router.get("/me", response_model=UserPublic)
async def me(current_user: User = Depends(get_current_user)):
    return current_user
