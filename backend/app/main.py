import asyncio
import contextlib
import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from backend.app.api.v1.router import api_router
from backend.app.core.config import settings
from backend.app.core.errors import DomainError
from backend.app.core.limiter import limiter
from backend.app.db import engine
from backend.app.prepare import prepare
from backend.app.services import notifications
from backend.app.web import serve_web_app
from backend.app.workers.expiry import run_expiry_loop

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s %(message)s")
logger = logging.getLogger("kaigo")


async def no_wait() -> None:
    """The database is somebody else's job."""


async def expire_once_ready(app: FastAPI) -> None:
    await app.state.preparing
    await run_expiry_loop()


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.preparing = asyncio.create_task(prepare() if settings.PREPARE_DATABASE else no_wait())
    expiry_task = asyncio.create_task(expire_once_ready(app))
    logger.info("Kaigo API started (%s, demo mode %s)", settings.ENVIRONMENT, settings.DEMO_MODE)
    yield
    expiry_task.cancel()
    with contextlib.suppress(asyncio.CancelledError):
        await expiry_task
    await notifications.drain()
    await engine.dispose()


app = FastAPI(
    title="Kaigo API",
    description="On-demand energy delivery: order, pay, track.",
    version="2.0.0",
    lifespan=lifespan,
)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)


@app.exception_handler(DomainError)
async def domain_error(request: Request, exc: DomainError) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_methods=["GET", "POST", "PUT", "PATCH"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    """The path only, never the query string. Runs in place of uvicorn's own access log."""
    started = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - started) * 1000
    logger.info(
        "%s %s %s %.0fms", request.method, request.url.path, response.status_code, elapsed_ms
    )
    return response


@app.middleware("http")
async def wait_for_database(request: Request, call_next):
    """The web app may be read at once. What needs the database waits until it is up to date."""
    preparing = getattr(app.state, "preparing", None)
    if preparing and not preparing.done() and request.url.path.startswith("/api/"):
        await asyncio.shield(preparing)
    return await call_next(request)


app.include_router(api_router)


if settings.WEB_DIR:
    serve_web_app(app, settings.WEB_DIR)
else:

    @app.get("/", include_in_schema=False)
    async def root():
        return {"message": "Welcome to Kaigo. Stay on GO.", "docs": "/docs"}
