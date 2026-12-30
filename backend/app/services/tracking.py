from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.errors import Conflict
from backend.app.models import DriverLocation, Order, User
from backend.app.services.orders import ACTIVE_JOB, announce, lock_own_job


async def record_location(
    db: AsyncSession, driver: User, order_id: int, latitude: float, longitude: float
) -> Order:
    order = await lock_own_job(db, driver, order_id)
    if order.status not in ACTIVE_JOB:
        raise Conflict("Location updates are only for active jobs")
    stmt = select(DriverLocation).where(DriverLocation.order_id == order_id)
    point = (await db.execute(stmt)).scalar_one_or_none()
    if point is None:
        db.add(DriverLocation(order_id=order_id, latitude=latitude, longitude=longitude))
    else:
        point.latitude, point.longitude = latitude, longitude
    await db.commit()
    return await announce(db, order_id)
