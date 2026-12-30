import asyncio
import logging

from backend.app.core.config import settings
from backend.app.db import SessionLocal
from backend.app.services import demo
from backend.app.services.orders import expire_unpaid

logger = logging.getLogger(__name__)

CHECK_EVERY_SECONDS = 30


async def run_expiry_loop() -> None:
    """Safe to run in several processes at once: rows locked by one are skipped by the rest."""
    while True:
        try:
            async with SessionLocal() as db:
                if expired := await expire_unpaid(db):
                    logger.info("Expired %s unpaid orders", expired)
                if settings.DEMO_MODE:
                    await demo.tidy(db)
        except Exception:
            logger.exception("Order expiry failed and will be tried again")
        await asyncio.sleep(CHECK_EVERY_SECONDS)
