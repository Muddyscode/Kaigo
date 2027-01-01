from fastapi import APIRouter

from backend.app.api.v1.serializers import order_to_detail, order_to_public
from backend.app.core.deps import DbSession, DriverUser
from backend.app.models import Order
from backend.app.schemas.order import DeliveryProblem, LocationUpdate, OrderDetail, OrderPublic
from backend.app.services import failed_delivery, orders
from backend.app.services.tracking import record_location

router = APIRouter(prefix="/drivers", tags=["drivers"])

JOBS_SHOWN = 50


@router.get("/orders", response_model=list[OrderPublic])
async def list_my_jobs(driver: DriverUser, db: DbSession):
    jobs = await orders.list_orders(db, Order.driver_id == driver.id, limit=JOBS_SHOWN)
    return [order_to_public(job, driver) for job in jobs]


@router.post("/orders/{order_id}/start", response_model=OrderDetail)
async def start(order_id: int, driver: DriverUser, db: DbSession):
    return order_to_detail(await orders.start_job(db, driver, order_id), driver)


@router.post("/orders/{order_id}/reject", response_model=OrderPublic)
async def reject(order_id: int, driver: DriverUser, db: DbSession):
    return order_to_public(await orders.reject_job(db, driver, order_id), driver)


@router.post("/orders/{order_id}/deliver", response_model=OrderDetail)
async def deliver(order_id: int, driver: DriverUser, db: DbSession):
    return order_to_detail(await orders.deliver_job(db, driver, order_id), driver)


@router.post("/orders/{order_id}/fail", status_code=204)
async def fail(order_id: int, payload: DeliveryProblem, driver: DriverUser, db: DbSession):
    """The driver is bringing the order back. A second driver tries, then the customer is
    refunded. Answers with nothing, because the order is no longer this driver's to see."""
    await failed_delivery.report(db, driver, order_id, payload.reason)


@router.post("/orders/{order_id}/location", response_model=OrderPublic)
async def location(order_id: int, payload: LocationUpdate, driver: DriverUser, db: DbSession):
    order = await record_location(db, driver, order_id, payload.latitude, payload.longitude)
    return order_to_public(order, driver)
