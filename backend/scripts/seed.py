"""Demo accounts and fuel. Run after the migrations: python -m backend.scripts.seed

Running it again changes nothing that is already there.
"""

import asyncio
import sys

from sqlalchemy import select

from backend.app.core.config import settings
from backend.app.core.security import hash_password
from backend.app.db import SessionLocal, engine
from backend.app.models import User
from backend.app.services.demo import ACCOUNTS, FULL_TANK, stage
from backend.app.services.stock import list_stock


async def seed() -> None:
    password_hash = await hash_password(settings.SEED_PASSWORD)
    async with SessionLocal() as db:
        existing = set((await db.execute(select(User.email))).scalars())
        for name, email, role, phone in ACCOUNTS:
            if email not in existing:
                db.add(
                    User(
                        name=name,
                        email=email,
                        password_hash=password_hash,
                        role=role,
                        phone=phone,
                        is_verified=True,
                    )
                )
        for tank in await list_stock(db):
            if tank.quantity == 0:
                tank.quantity = FULL_TANK
        await db.commit()
        await stage(db)
    await engine.dispose()
    print("Demo accounts, all with the password in SEED_PASSWORD:")
    for _, email, role, _ in ACCOUNTS:
        print(f"  {role.value:<7} {email}")


if __name__ == "__main__":
    if not settings.DEMO_MODE:
        sys.exit("Demo accounts have a published password. Set DEMO_MODE=true to add them.")
    asyncio.run(seed())
