from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.deps import get_current_user
from backend.app.core.security import hash_password, validate_password
from backend.app.db import get_db
from backend.app.models import User
from backend.app.schemas.user import UserPublic, UserUpdate

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserPublic)
async def read_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.patch("/me", response_model=UserPublic)
async def update_me(
    payload: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise HTTPException(status_code=400, detail="No update fields provided")
    if "password" in data:
        if not validate_password(data["password"]):
            raise HTTPException(
                status_code=400,
                detail="Password must be 8+ characters with letters, numbers, and a special character",
            )
        current_user.password_hash = hash_password(data.pop("password"))
    if "email" in data and data["email"]:
        email = data["email"].lower()
        existing = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
        if existing and existing.id != current_user.id:
            raise HTTPException(status_code=400, detail="Email already in use")
        current_user.email = email
        data.pop("email")
    for field, value in data.items():
        setattr(current_user, field, value)
    await db.commit()
    await db.refresh(current_user)
    return current_user
