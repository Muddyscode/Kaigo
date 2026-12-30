from fastapi import APIRouter
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError

from backend.app.core.deps import DbSession
from backend.app.models import Order

router = APIRouter(tags=["health"])


@router.get("/health")
async def health():
    return {"status": "ok", "service": "kaigo"}


@router.get("/health/ready")
async def ready(db: DbSession):
    """Reads a real table, so a database that was never migrated is not called ready."""
    try:
        await db.execute(select(Order).limit(1))
    except (SQLAlchemyError, OSError):
        return JSONResponse(status_code=503, content={"status": "not_ready"})
    return {"status": "ready"}
