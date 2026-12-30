from fastapi import APIRouter

from backend.app.core.deps import CurrentUser, DbSession
from backend.app.schemas.user import UserPublic, UserUpdate
from backend.app.services import accounts

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserPublic)
async def read_me(user: CurrentUser):
    return user


@router.patch("/me", response_model=UserPublic)
async def update_me(payload: UserUpdate, user: CurrentUser, db: DbSession):
    changes = payload.model_dump(exclude_unset=True, exclude={"current_password"})
    return await accounts.update_profile(db, user, changes, payload.current_password)
