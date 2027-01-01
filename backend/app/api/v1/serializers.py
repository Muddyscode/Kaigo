from backend.app.models import Order, PaymentStatus, User, UserRole
from backend.app.schemas.order import (
    FailedDeliveryPublic,
    OrderDetail,
    OrderEventPublic,
    OrderPublic,
)
from backend.app.services.stock import PRODUCTS


def _shared_fields(order: Order, viewer: User) -> dict:
    fields = {
        "id": order.id,
        "status": order.status,
        "fuel_type": order.fuel_type,
        "quantity": order.quantity,
        "unit": PRODUCTS[order.fuel_type].unit,
        "unit_price_kobo": order.unit_price_kobo,
        "total_kobo": order.total_kobo,
        "delivery_address": order.delivery_address,
        "scheduled_time": order.scheduled_time,
        "delivered_at": order.delivered_at,
        "created_at": order.created_at,
        "driver_id": order.driver_id,
        "driver_name": order.driver.name if order.driver else None,
        "last_latitude": order.location.latitude if order.location else None,
        "last_longitude": order.location.longitude if order.location else None,
    }
    if viewer.role != UserRole.USER:
        fields["customer_name"] = order.customer.name
        fields["customer_phone"] = order.customer.phone
    return fields


def order_to_public(order: Order, viewer: User) -> OrderPublic:
    return OrderPublic(**_shared_fields(order, viewer))


def order_to_detail(order: Order, viewer: User) -> OrderDetail:
    def received(status: PaymentStatus) -> int:
        return sum(p.received_kobo or 0 for p in order.payments if p.status == status)

    return OrderDetail(
        **_shared_fields(order, viewer),
        history=[OrderEventPublic.model_validate(event) for event in order.events],
        failed_deliveries=[FailedDeliveryPublic.model_validate(f) for f in order.failures],
        refund_due_kobo=received(PaymentStatus.REFUND_DUE),
        refunded_kobo=received(PaymentStatus.REFUNDED),
    )
