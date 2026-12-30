"""Walks one order through a running Kaigo, start to finish, using only the standard library.

    python scripts/smoke.py http://localhost:5173

Needs DEMO_MODE and the seeded accounts.
"""

import json
import sys
from datetime import UTC, datetime, timedelta
from urllib.error import HTTPError
from urllib.request import Request, urlopen

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:5173").rstrip("/")


def call(method: str, path: str, token: str | None = None, body: dict | None = None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = json.dumps(body).encode() if body is not None else None
    request = Request(f"{BASE}{path}", method=method, headers=headers, data=data)
    try:
        with urlopen(request, timeout=20) as response:
            return json.load(response)
    except HTTPError as error:
        sys.exit(f"{method} {path} answered {error.code}: {error.read().decode()}")


def sign_in(email: str, password: str) -> tuple[str, int]:
    login = call("POST", "/api/v1/auth/login", body={"email": email, "password": password})
    return login["access_token"], login["user_id"]


def main() -> None:
    with urlopen(f"{BASE}/", timeout=20) as page:
        if b'<div id="root">' not in page.read():
            sys.exit("The web app is not being served")

    password = call("GET", "/api/v1/config")["demo_password"]
    customer, _ = sign_in("user@example.com", password)
    driver, driver_id = sign_in("driver@example.com", password)
    admin, _ = sign_in("admin@example.com", password)

    order = {
        "fuel_type": "DIESEL_AGO",
        "quantity_liters": 25,
        "delivery_address": "12 Admiralty Way, Lekki Phase 1",
        "scheduled_time": (datetime.now(UTC) + timedelta(hours=1)).isoformat(),
    }
    order_id = call("POST", "/api/v1/orders", customer, order)["id"]
    steps = [
        (customer, f"/api/v1/payments/{order_id}/simulate", "PAID"),
        (admin, f"/api/v1/admin/orders/{order_id}/assign/{driver_id}", "ACCEPTED"),
        (driver, f"/api/v1/drivers/orders/{order_id}/start", "IN_PROGRESS"),
        (driver, f"/api/v1/drivers/orders/{order_id}/deliver", "DELIVERED"),
    ]
    for token, path, expected in steps:
        status = call("POST", path, token)["status"]
        if status != expected:
            sys.exit(f"{path}: expected {expected}, got {status}")
        print(f"order {order_id}: {status}")


if __name__ == "__main__":
    main()
