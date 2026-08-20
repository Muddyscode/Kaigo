from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models import DriverLocation, OrderStatus, User
from backend.app.services.events import publish
from backend.app.services.orders import _require_assigned, load_order, serialize_event


async def record_location(
    db: AsyncSession,
    driver: User,
    order_id: int,
    latitude: float,
    longitude: float,
) -> DriverLocation:
    order = await _require_assigned(db, driver, order_id)
    if order.status not in {OrderStatus.ACCEPTED, OrderStatus.IN_PROGRESS}:
        raise HTTPException(status_code=400, detail="Location updates are only for active jobs")
    point = DriverLocation(order_id=order.id, latitude=latitude, longitude=longitude)
    db.add(point)
    await db.commit()
    order = await load_order(db, order.id)
    assert order is not None
    await publish(order.id, serialize_event(order, extra={"type": "order.location"}))
    return point
