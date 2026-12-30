import hashlib
import hmac
import time

import httpx
import pytest

from backend.app.core.config import settings
from backend.app.models import PaymentStatus
from backend.tests.conftest import charge, open_checkout, payments_of, send_webhook

TOTAL = 20 * settings.PETROL_PRICE_KOBO


async def test_simulate_marks_paid(shop):
    order_id = await shop.order()
    paid = await shop.post("customer", f"/payments/{order_id}/simulate")
    assert paid.status_code == 200
    assert paid.json()["status"] == "PAID"
    assert (await shop.post("customer", f"/payments/{order_id}/simulate")).status_code == 409


async def test_simulate_is_refused_outside_demo_mode(shop, monkeypatch):
    order_id = await shop.order()
    monkeypatch.setattr(settings, "DEMO_MODE", False)
    assert (await shop.post("customer", f"/payments/{order_id}/simulate")).status_code == 403


async def test_anonymous_cannot_confirm(shop, client):
    order_id = await shop.order()
    assert (await client.post(f"/api/v1/payments/{order_id}/confirm")).status_code == 401


async def test_checkout_for_someone_elses_order_404(shop, client, paystack_api):
    from backend.app.models import UserRole
    from backend.tests.conftest import add_user, auth_header

    order_id = await shop.order()
    other = await add_user("Other", UserRole.USER)
    headers = await auth_header(client, other.email)
    for step in ("checkout", "confirm", "simulate"):
        response = await client.post(f"/api/v1/payments/{order_id}/{step}", headers=headers)
        assert response.status_code == 404


async def test_webhook_marks_paid(shop, client, paystack_api, outbox):
    order_id = await shop.order()
    reference = await open_checkout(shop, order_id)
    response = await send_webhook(client, charge(reference, TOTAL))
    assert response.json() == {"status": "paid", "order_id": order_id}
    assert await shop.status(order_id) == "PAID"
    assert outbox[-1][1] == "Kaigo payment received"


@pytest.mark.parametrize("signature", ["deadbeef", "", "é"])
async def test_webhook_invalid_signature_401(client, signature):
    response = await client.post(
        "/api/v1/payments/webhook",
        content=charge("x", 1),
        headers={"x-paystack-signature": signature.encode()},
    )
    assert response.status_code == 401


@pytest.mark.parametrize(
    "body", [b"not json", b'{"event":"charge.success"}', b'{"event":"charge.success","data":{}}']
)
async def test_webhook_malformed_body_400(client, body):
    assert (await send_webhook(client, body)).status_code == 400


async def test_webhook_other_events_and_references_are_acknowledged(client):
    assert (await send_webhook(client, b'{"event":"transfer.success"}')).json() == {
        "status": "ignored"
    }
    unknown = await send_webhook(client, charge("not-ours", 100))
    assert (unknown.status_code, unknown.json()["status"]) == (200, "unknown_reference")


async def test_webhook_wrong_amount_or_currency_never_marks_paid(shop, client, paystack_api):
    order_id = await shop.order()
    for amount, currency in ((TOTAL - 1, "NGN"), (TOTAL, "USD")):
        reference = await open_checkout(shop, order_id)
        response = await send_webhook(client, charge(reference, amount, currency))
        assert (response.status_code, response.json()["status"]) == (200, "refund_due")
    assert await shop.status(order_id) == "PENDING"


async def test_opening_checkout_twice_and_paying_the_first(shop, client, paystack_api):
    order_id = await shop.order()
    first = await open_checkout(shop, order_id)
    await open_checkout(shop, order_id)
    assert (await send_webhook(client, charge(first, TOTAL))).json()["status"] == "paid"


async def test_paying_twice_is_paid_once_and_the_rest_is_owed_back(shop, client, paystack_api):
    order_id = await shop.order()
    first, second = await open_checkout(shop, order_id), await open_checkout(shop, order_id)
    assert (await send_webhook(client, charge(first, TOTAL))).json()["status"] == "paid"
    assert (await send_webhook(client, charge(second, TOTAL))).json()["status"] == "refund_due"

    order = (await shop.get("customer", f"/orders/{order_id}")).json()
    assert (order["status"], order["refund_due_kobo"]) == ("PAID", TOTAL)
    [due] = (await shop.get("admin", "/admin/dashboard")).json()["refunds_due"]
    assert (due["order_id"], due["received_kobo"]) == (order_id, TOTAL)


async def test_payment_after_cancel_is_owed_back(shop, client, paystack_api, outbox):
    order_id = await shop.order()
    reference = await open_checkout(shop, order_id)
    await shop.post("customer", f"/orders/{order_id}/cancel")
    response = await send_webhook(client, charge(reference, TOTAL))
    assert (response.status_code, response.json()["status"]) == (200, "refund_due")
    assert await shop.status(order_id) == "CANCELLED"
    assert outbox[-1][1] == "Kaigo: we owe you a refund"


async def test_repeated_webhook_is_harmless_at_every_later_stage(shop, client, paystack_api):
    order_id = await shop.order()
    message = charge(await open_checkout(shop, order_id), TOTAL)
    assert (await send_webhook(client, message)).json()["status"] == "paid"

    steps = [
        lambda: shop.assign(order_id),
        lambda: shop.post("driver", f"/drivers/orders/{order_id}/start"),
        lambda: shop.post("driver", f"/drivers/orders/{order_id}/deliver"),
    ]
    for step in steps:
        assert (await step()).status_code == 200
        again = await send_webhook(client, message)
        assert (again.status_code, again.json()["status"]) == (200, "already_processed")
    assert await shop.status(order_id) == "DELIVERED"


async def test_confirm_asks_paystack_when_the_webhook_is_late(shop, client, paystack_api):
    order_id = await shop.order()
    reference = await open_checkout(shop, order_id)
    await open_checkout(shop, order_id)  # opened again and left
    before = await shop.post("customer", f"/payments/{order_id}/confirm")
    assert before.json()["status"] == "PENDING"

    paystack_api[reference] = {"status": "success", "amount": TOTAL, "currency": "NGN"}
    after = await shop.post("customer", f"/payments/{order_id}/confirm")
    assert after.json()["status"] == "PAID"
    late = await send_webhook(client, charge(reference, TOTAL))
    assert late.json()["status"] == "already_processed"


async def test_customer_returns_to_a_page_that_exists(shop, monkeypatch):
    sent = {}

    async def call(method, path, **kwargs):
        sent.update(kwargs["json"])
        return {"authorization_url": "https://checkout.test/x"}

    monkeypatch.setattr("backend.app.services.paystack._call", call)
    order_id = await shop.order()
    await shop.post("customer", f"/payments/{order_id}/checkout")
    assert sent["callback_url"] == f"http://test/app/orders/{order_id}"


async def test_paystack_down_fails_that_attempt_only(shop, monkeypatch):
    order_id = await shop.order()

    async def unreachable(*args, **kwargs):
        raise httpx.ConnectError("no route")

    monkeypatch.setattr(httpx.AsyncClient, "request", unreachable)
    # The test client is also an httpx client, so call the service the route would call.
    from backend.app.core.errors import UpstreamError
    from backend.app.db import SessionLocal
    from backend.app.models import Order, User
    from backend.app.services import payments

    async with SessionLocal() as db:
        order = await db.get(Order, order_id)
        customer = await db.get(User, order.user_id)
        with pytest.raises(UpstreamError):
            await payments.start_checkout(db, customer, order_id)
    [attempt] = await payments_of(order_id)
    assert attempt.status == PaymentStatus.FAILED


# --- the timestamped signature -----------------------------------------------------------

SIGNING_SECRET = "whsec_test"


def signed(raw: bytes, *, at: float | None = None, secret: str = SIGNING_SECRET) -> str:
    moment = str(int(at or time.time()))
    digest = hmac.new(secret.encode(), moment.encode() + b"." + raw, hashlib.sha512).hexdigest()
    return f"t={moment},v1=whk_a:{digest}"


@pytest.fixture
def signing_secret(monkeypatch):
    monkeypatch.setattr(settings, "PAYSTACK_WEBHOOK_SECRET", SIGNING_SECRET)


async def _send_signed(client, raw: bytes, header: str):
    headers = {"paystack-signature": header}
    return await client.post("/api/v1/payments/webhook", content=raw, headers=headers)


async def test_timestamped_signature_accepted(client, signing_secret):
    raw = charge("not-ours", 1)
    assert (await _send_signed(client, raw, signed(raw))).status_code == 200
    # While a secret is being replaced there are two, and either one is enough.
    both = signed(raw) + "," + signed(raw, secret="whsec_next").split(",")[1]
    assert (await _send_signed(client, raw, both)).status_code == 200


async def test_timestamped_signature_refused(client, signing_secret):
    raw = charge("not-ours", 1)
    good = signed(raw)
    bad = {
        "old message replayed": signed(raw, at=time.time() - 310),
        "from the future": signed(raw, at=time.time() + 310),
        "another secret": signed(raw, secret="whsec_other"),
        "time changed": f"t={int(time.time()) - 60},{good.split(',')[1]}",
        "no time": good.split(",")[1],
        "not a header": "é=1",
    }
    for reason, header in bad.items():
        response = await _send_signed(client, raw, header.encode())
        assert response.status_code == 401, reason
    assert (await _send_signed(client, raw + b" ", good)).status_code == 401


async def test_old_signature_no_longer_enough_once_a_signing_secret_is_set(client, signing_secret):
    assert (await send_webhook(client, charge("not-ours", 1))).status_code == 401
