"""Everything that knows Paystack's formats. The payment rules are in payments.py."""

import hashlib
import hmac
import time

import httpx

from backend.app.core.config import settings
from backend.app.core.errors import NotConfigured, UpstreamError

SIGNATURE_TOLERANCE_SECONDS = 300


def _hmac_sha512(secret: str, message: bytes) -> bytes:
    return hmac.new(secret.encode(), message, hashlib.sha512).hexdigest().encode()


def signature_is_valid(
    raw_body: bytes, *, signature: str, legacy_signature: str, now: float | None = None
) -> bool:
    """Check a webhook really came from Paystack.

    `Paystack-Signature` looks like `t=1798627584,v1=whk_abc:<hex>` and signs the time together
    with the body, so an old message cannot be replayed. `X-Paystack-Signature` is the older,
    deprecated header. Once a signing secret is configured only the new one counts, otherwise
    an attacker could simply send the weaker one.
    """
    if settings.PAYSTACK_WEBHOOK_SECRET:
        return _timestamped_signature_is_valid(raw_body, signature, now or time.time())
    if not settings.PAYSTACK_SECRET_KEY:
        return False
    # Compared as bytes: compare_digest raises on text that is not ASCII.
    expected = _hmac_sha512(settings.PAYSTACK_SECRET_KEY, raw_body)
    return hmac.compare_digest(expected, legacy_signature.encode())


def _timestamped_signature_is_valid(raw_body: bytes, header: str, now: float) -> bool:
    fields = [part.strip().partition("=") for part in header.split(",")]
    timestamp = next((value for name, _, value in fields if name == "t"), "")
    if not (timestamp.isascii() and timestamp.isdigit()):
        return False
    if abs(now - int(timestamp)) > SIGNATURE_TOLERANCE_SECONDS:
        return False
    expected = _hmac_sha512(settings.PAYSTACK_WEBHOOK_SECRET, timestamp.encode() + b"." + raw_body)
    # While a secret is being replaced, Paystack sends one v1 value for each.
    candidates = [value.rpartition(":")[2] for name, _, value in fields if name == "v1"]
    return any([hmac.compare_digest(expected, c.encode()) for c in candidates])


async def _call(method: str, path: str, **kwargs) -> dict:
    if not settings.PAYSTACK_SECRET_KEY:
        raise NotConfigured("Paystack is not configured")
    try:
        async with httpx.AsyncClient(base_url=settings.PAYSTACK_BASE_URL, timeout=15) as client:
            response = await client.request(
                method,
                path,
                headers={"Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}"},
                **kwargs,
            )
        body = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise UpstreamError("Paystack could not be reached. Try again shortly.") from exc
    if not isinstance(body, dict) or not body.get("status"):
        raise UpstreamError("Paystack refused the request")
    return body.get("data") or {}


async def start_checkout(*, email: str, amount_kobo: int, reference: str, callback_url: str) -> str:
    """Returns the page where the customer pays."""
    data = await _call(
        "POST",
        "/transaction/initialize",
        json={
            "email": email,
            "amount": amount_kobo,
            "currency": "NGN",
            "reference": reference,
            "callback_url": callback_url,
        },
    )
    url = data.get("authorization_url")
    if not url:
        raise UpstreamError("Paystack did not return a checkout page")
    return url


async def fetch_transaction(reference: str) -> dict:
    return await _call("GET", f"/transaction/verify/{reference}")
