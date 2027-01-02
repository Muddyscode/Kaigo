"""Brings the database up to date from inside the API's own process.

A free host stops Kaigo when nobody is around, and gives it a tenth of a processor to come back
with. Starting Python three times, for the migrations, the demo accounts and the API, took most of
that wait. Here it starts once, and the web app is served while this still runs.
"""

import asyncio
import logging
import os
from pathlib import Path

from backend.app.core.config import settings
from backend.app.db import SessionLocal
from backend.app.services import demo

logger = logging.getLogger(__name__)

MIGRATIONS = Path(__file__).parents[1] / "alembic"


def _migrate() -> None:
    from alembic import command
    from alembic.config import Config

    # No ini file, or its logging settings would replace the API's own.
    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS))
    command.upgrade(config, "head")


async def prepare() -> None:
    try:
        await asyncio.to_thread(_migrate)
        if settings.DEMO_MODE:
            async with SessionLocal() as db:
                await demo.open_up(db)
    except Exception:
        # Nothing works without its tables. Stopping tells the host, which keeps the last version.
        logger.exception("The database could not be brought up to date")
        logging.shutdown()
        os._exit(1)
    logger.info("The database is ready")
