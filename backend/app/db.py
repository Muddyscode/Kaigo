from collections.abc import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.pool import NullPool, StaticPool

from backend.app.core.config import settings


class Base(DeclarativeBase):
    pass


def _engine_options() -> dict:
    if ":memory:" in settings.DATABASE_URL:
        return {"poolclass": StaticPool}
    if settings.ENVIRONMENT == "test":
        # Each test has its own event loop, and a pooled connection belongs to one loop.
        return {"poolclass": NullPool}
    return {"pool_pre_ping": True}


engine = create_async_engine(settings.DATABASE_URL, **_engine_options())
SessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


async def get_db() -> AsyncGenerator[AsyncSession]:
    async with SessionLocal() as session:
        yield session
