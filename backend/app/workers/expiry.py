import asyncio
import logging

from backend.app.core.config import settings
from backend.app.db import SessionLocal
from backend.app.services.orders import expire_stale_pending

logger = logging.getLogger(__name__)


async def run_expiry_loop() -> None:
    if settings.TESTING:
        return
    while True:
        try:
            async with SessionLocal() as session:
                cancelled = await expire_stale_pending(session)
                if cancelled:
                    logger.info("Expired %s unpaid Kaigo orders", cancelled)
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("Order expiry worker failed")
        await asyncio.sleep(30)
