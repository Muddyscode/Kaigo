"""Seed admin, driver, customer, and fuel stock for local demos."""

import asyncio
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sqlalchemy import select

from backend.app.core.config import settings
from backend.app.core.security import hash_password
from backend.app.db import SessionLocal, engine, Base
from backend.app.models import FuelStock, FuelType, User, UserRole


async def seed() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    password = settings.SEED_PASSWORD
    hashed = hash_password(password)
    accounts = [
        ("Kaigo Admin", "admin@example.com", UserRole.ADMIN),
        ("Kaigo Driver", "driver@example.com", UserRole.DRIVER),
        ("Kaigo Customer", "user@example.com", UserRole.USER),
    ]
    async with SessionLocal() as db:
        for name, email, role in accounts:
            existing = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
            if existing:
                continue
            db.add(
                User(
                    name=name,
                    email=email,
                    password_hash=hashed,
                    role=role,
                    phone="+2348000000000" if role == UserRole.DRIVER else None,
                    is_verified=True,
                    is_active=True,
                )
            )
        for fuel in FuelType:
            stock = (
                await db.execute(select(FuelStock).where(FuelStock.fuel_type == fuel))
            ).scalar_one_or_none()
            if stock is None:
                db.add(FuelStock(fuel_type=fuel, quantity_liters=10_000))
            elif float(stock.quantity_liters) <= 0:
                stock.quantity_liters = 10_000
        await db.commit()
    print("Seeded Kaigo demo users:")
    print(f"  admin@example.com / {password}")
    print(f"  driver@example.com / {password}")
    print(f"  user@example.com / {password}")


if __name__ == "__main__":
    asyncio.run(seed())
