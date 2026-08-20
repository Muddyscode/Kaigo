from backend.app.models import Order
from backend.app.schemas.order import OrderPublic


def order_to_public(order: Order) -> OrderPublic:
    last = order.locations[-1] if order.locations else None
    return OrderPublic(
        id=order.id,
        user_id=order.user_id,
        driver_id=order.driver_id,
        driver_name=order.driver.name if order.driver else None,
        fuel_type=order.fuel_type,
        quantity_liters=float(order.quantity_liters),
        price_per_liter_kobo=order.price_per_liter_kobo,
        total_kobo=order.total_kobo,
        status=order.status,
        reference=order.reference,
        scheduled_time=order.scheduled_time,
        delivered_at=order.delivered_at,
        delivery_address=order.delivery_address,
        created_at=order.created_at,
        updated_at=order.updated_at,
        last_latitude=last.latitude if last else None,
        last_longitude=last.longitude if last else None,
    )
