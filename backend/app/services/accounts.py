from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.config import settings
from backend.app.core.errors import Conflict, Forbidden, InvalidRequest, NotFound
from backend.app.core.security import (
    create_access_token,
    hash_password,
    hash_token,
    new_url_token,
    require_strong_password,
    token_expiry,
    verify_password,
)
from backend.app.models import AdminActionLog, User, UserRole
from backend.app.services.demo import refuse_if_shared
from backend.app.services.notifications import send_email
from backend.app.services.orders import release_jobs_of

# FOR NO KEY UPDATE. A plain FOR UPDATE would also block every insert that points at the user
# (a new order event, a log line), and could deadlock with a driver being assigned.
LOCK_USER = {"key_share": True}
EMAIL_TAKEN = "Email already registered"


async def _by_email(db: AsyncSession, email: str) -> User | None:
    stmt = select(User).where(User.email == email.lower())
    return (await db.execute(stmt)).scalar_one_or_none()


async def _set_password(user: User, password: str) -> None:
    """Changing a password also ends every login made with the old one."""
    require_strong_password(password)
    user.password_hash = await hash_password(password)
    user.token_version += 1


def _new_verification_token(user: User) -> str:
    token = new_url_token()
    user.verification_token_hash = hash_token(token)
    user.verification_token_expires_at = token_expiry(hours=24)
    return token


def _send_verification(user: User, address: str, token: str) -> None:
    send_email(
        address,
        "Confirm your Kaigo email",
        f"Hello {user.name}, confirm your email: {settings.FRONTEND_ORIGIN}/verify?token={token}",
    )


async def _add_user(db: AsyncSession, user: User) -> None:
    db.add(user)
    try:
        await db.flush()
    except IntegrityError as exc:
        await db.rollback()
        raise Conflict(EMAIL_TAKEN) from exc


async def register(
    db: AsyncSession, *, name: str, email: str, password: str, phone: str | None
) -> tuple[User, str]:
    require_strong_password(password)
    user = User(
        name=name,
        email=email.lower(),
        password_hash=await hash_password(password),
        role=UserRole.USER,
        phone=phone,
    )
    token = _new_verification_token(user)
    await _add_user(db, user)
    await db.commit()
    _send_verification(user, user.email, token)
    return user, token


async def verify_email(db: AsyncSession, token: str) -> None:
    stmt = (
        select(User)
        .where(User.verification_token_hash == hash_token(token))
        .with_for_update(**LOCK_USER)
    )
    user = (await db.execute(stmt)).scalar_one_or_none()
    expires = user.verification_token_expires_at if user else None
    if user is None or expires is None or expires < datetime.now(UTC):
        raise InvalidRequest("Invalid or expired verification link")
    if user.pending_email:
        user.email, user.pending_email = user.pending_email, None
    user.is_verified = True
    user.verification_token_hash = None
    user.verification_token_expires_at = None
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise Conflict(EMAIL_TAKEN) from exc


async def log_in(db: AsyncSession, email: str, password: str) -> tuple[User, str]:
    user = await _by_email(db, email)
    if not await verify_password(password, user.password_hash if user else None) or user is None:
        raise InvalidRequest("Invalid email or password")
    if not user.is_verified:
        raise Forbidden("Email not verified")
    if not user.is_active:
        raise Forbidden("Account is deactivated")
    user.last_login = datetime.now(UTC)
    await db.commit()
    token = create_access_token(
        user_id=user.id, role=user.role.value, token_version=user.token_version
    )
    return user, token


async def request_password_reset(db: AsyncSession, email: str) -> None:
    user = await _by_email(db, email)
    if user is None:
        return
    token = new_url_token()
    user.reset_token_hash = hash_token(token)
    user.reset_token_expires_at = token_expiry(hours=1)
    await db.commit()
    send_email(
        user.email,
        "Reset your Kaigo password",
        f"Choose a new password: {settings.FRONTEND_ORIGIN}/reset-password?token={token}",
    )


async def reset_password(db: AsyncSession, token: str, new_password: str) -> None:
    stmt = (
        select(User).where(User.reset_token_hash == hash_token(token)).with_for_update(**LOCK_USER)
    )
    user = (await db.execute(stmt)).scalar_one_or_none()
    expires = user.reset_token_expires_at if user else None
    if user is None or expires is None or expires < datetime.now(UTC):
        raise InvalidRequest("Invalid or expired reset link")
    await _set_password(user, new_password)
    user.reset_token_hash = None
    user.reset_token_expires_at = None
    await db.commit()


async def update_profile(
    db: AsyncSession, user: User, changes: dict, current_password: str | None
) -> User:
    """Name and phone change at once. Email and password need the current password, and a new
    email only replaces the old one after its owner opens the link sent to it."""
    if not changes:
        raise InvalidRequest("No update fields provided")
    refuse_if_shared(user)
    needs_password = {"email", "password"} & changes.keys()
    if needs_password and not await verify_password(current_password or "", user.password_hash):
        raise Forbidden("Enter your current password to change your email or password")
    if "password" in changes:
        await _set_password(user, changes["password"])
    token = None
    if "email" in changes and changes["email"].lower() != user.email:
        new_email = changes["email"].lower()
        if await _by_email(db, new_email):
            raise Conflict(EMAIL_TAKEN)
        user.pending_email = new_email
        token = _new_verification_token(user)
    for field in ("name", "phone"):
        if field in changes:
            setattr(user, field, changes[field])
    await db.commit()
    await db.refresh(user)
    if token and user.pending_email:
        _send_verification(user, user.pending_email, token)
    return user


async def create_driver(
    db: AsyncSession, admin: User, *, name: str, email: str, password: str, phone: str | None
) -> User:
    require_strong_password(password)
    driver = User(
        name=name,
        email=email.lower(),
        password_hash=await hash_password(password),
        role=UserRole.DRIVER,
        phone=phone,
        is_verified=True,
    )
    await _add_user(db, driver)
    db.add(AdminActionLog(admin_id=admin.id, action=f"Created driver {driver.id}"))
    await db.commit()
    return driver


async def deactivate(db: AsyncSession, admin: User, user_id: int) -> User:
    # Every admin row is locked, always in id order, so two admins cannot switch each other
    # off at the same moment and leave nobody in charge.
    admins = (
        select(User)
        .where(User.role == UserRole.ADMIN)
        .order_by(User.id)
        .with_for_update(**LOCK_USER)
    )
    active_admins = [
        a.id
        for a in (await db.execute(admins.execution_options(populate_existing=True))).scalars()
        if a.is_active
    ]
    if active_admins == [user_id]:
        raise Conflict("Cannot deactivate the last active admin")
    user = await db.get(User, user_id, with_for_update=LOCK_USER, populate_existing=True)
    if user is None:
        raise NotFound("User not found")
    refuse_if_shared(user)
    user.is_active = False
    user.token_version += 1
    db.add(AdminActionLog(admin_id=admin.id, action=f"Switched off user {user_id}"))
    await db.commit()
    # Committed first: from here on nobody can give this driver a new job.
    if user.role == UserRole.DRIVER:
        await release_jobs_of(db, admin, user_id)
    await db.refresh(user)
    return user


async def reactivate(db: AsyncSession, admin: User, user_id: int) -> User:
    user = await db.get(User, user_id, with_for_update=LOCK_USER, populate_existing=True)
    if user is None:
        raise NotFound("User not found")
    user.is_active = True
    db.add(AdminActionLog(admin_id=admin.id, action=f"Switched user {user_id} back on"))
    await db.commit()
    await db.refresh(user)
    return user
