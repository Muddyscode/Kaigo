from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.security import decode_access_token
from backend.app.db import get_db
from backend.app.models import User, UserRole

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login-form")

DbSession = Annotated[AsyncSession, Depends(get_db)]


async def user_for_token(db: AsyncSession, token: str) -> tuple[User, dict] | None:
    """The user behind a token, or None if the token, the user or the login is no longer valid."""
    try:
        claims = decode_access_token(token)
        user_id = int(claims["sub"])
    except ValueError:
        return None
    user = await db.get(User, user_id)
    if user is None or not user.is_active or claims["ver"] != user.token_version:
        return None
    return user, claims


async def get_current_user(token: Annotated[str, Depends(oauth2_scheme)], db: DbSession) -> User:
    found = await user_for_token(db, token)
    if found is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return found[0]


def require_role(*roles: UserRole):
    async def _checker(user: Annotated[User, Depends(get_current_user)]) -> User:
        if user.role not in roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")
        return user

    return _checker


CurrentUser = Annotated[User, Depends(get_current_user)]
CustomerUser = Annotated[User, Depends(require_role(UserRole.USER))]
DriverUser = Annotated[User, Depends(require_role(UserRole.DRIVER))]
AdminUser = Annotated[User, Depends(require_role(UserRole.ADMIN))]
