import asyncio
import hashlib
import re
import secrets
from datetime import UTC, datetime, timedelta

import bcrypt
import jwt
from jwt import InvalidTokenError

from backend.app.core.config import settings
from backend.app.core.errors import InvalidRequest

BCRYPT_MAX_BYTES = 72
PASSWORD_RULE = "Password must be 8+ characters with letters, numbers, and a special character"


def require_strong_password(password: str) -> None:
    strong = (
        len(password) >= 8
        and re.search(r"[A-Za-z]", password)
        and re.search(r"\d", password)
        and re.search(r"[^A-Za-z0-9\s]", password)
    )
    if not strong:
        raise InvalidRequest(PASSWORD_RULE)
    if len(password.encode("utf-8")) > BCRYPT_MAX_BYTES:
        raise InvalidRequest(f"Password must be at most {BCRYPT_MAX_BYTES} bytes")


def _hash(password: str) -> str:
    salt = bcrypt.gensalt(rounds=settings.BCRYPT_ROUNDS)
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("ascii")


# Checked when the email is unknown, so both failures take the same time to answer.
_DUMMY_HASH = _hash(secrets.token_urlsafe(16))


def _verify(password: str, hashed: str) -> bool:
    encoded = password.encode("utf-8")
    if len(encoded) > BCRYPT_MAX_BYTES:
        return False
    return bcrypt.checkpw(encoded, hashed.encode("ascii"))


async def hash_password(password: str) -> str:
    """bcrypt is slow on purpose. A thread keeps it from freezing every other request."""
    return await asyncio.to_thread(_hash, password)


async def verify_password(password: str, hashed: str | None) -> bool:
    matches = await asyncio.to_thread(_verify, password, hashed or _DUMMY_HASH)
    return matches and hashed is not None


def create_access_token(*, user_id: int, role: str, token_version: int) -> str:
    now = datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "role": role,
        "ver": token_version,
        "iat": now,
        "exp": now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_access_token(token: str) -> dict:
    try:
        return jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.ALGORITHM],
            options={"require": ["sub", "exp", "ver"]},
        )
    except InvalidTokenError as exc:
        raise ValueError("Invalid token") from exc


def new_url_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def token_expiry(*, hours: int) -> datetime:
    return datetime.now(UTC) + timedelta(hours=hours)
