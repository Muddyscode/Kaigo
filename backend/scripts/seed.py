"""Demo accounts and fuel. Run after the migrations: python -m backend.scripts.seed

Running it again changes nothing that is already there.
"""

import asyncio
import sys

from backend.app.core.config import settings
from backend.app.db import SessionLocal, engine
from backend.app.services.demo import ACCOUNTS, open_up


async def seed() -> None:
    async with SessionLocal() as db:
        await open_up(db)
    await engine.dispose()
    print("Demo accounts, all with the password in SEED_PASSWORD:")
    for _, email, role, _ in ACCOUNTS:
        print(f"  {role.value:<7} {email}")


if __name__ == "__main__":
    if not settings.DEMO_MODE:
        sys.exit("Demo accounts have a published password. Set DEMO_MODE=true to add them.")
    asyncio.run(seed())
