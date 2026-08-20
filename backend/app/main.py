import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi.errors import RateLimitExceeded
from slowapi.extension import _rate_limit_exceeded_handler

from backend.app.api.v1.router import api_router
from backend.app.core.config import settings
from backend.app.core.limiter import limiter
from backend.app.db import Base, engine
from backend.app.workers.expiry import run_expiry_loop

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s %(message)s")
logger = logging.getLogger("kaigo")


@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.DATABASE_URL.startswith("sqlite") and not settings.TESTING:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
    expiry_task = asyncio.create_task(run_expiry_loop())
    logger.info("Kaigo API started")
    try:
        yield
    finally:
        expiry_task.cancel()
        try:
            await expiry_task
        except asyncio.CancelledError:
            pass
        await engine.dispose()
        logger.info("Kaigo API stopped")


app = FastAPI(
    title="Kaigo API",
    description="On-demand fuel delivery. Kaizen + Go — stay on GO.",
    version="1.0.0",
    lifespan=lifespan,
)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    response = await call_next(request)
    logger.info("%s %s -> %s", request.method, request.url.path, response.status_code)
    return response


app.include_router(api_router)


@app.get("/")
async def root():
    return {"message": "Welcome to Kaigo. Stay on GO.", "docs": "/docs"}
