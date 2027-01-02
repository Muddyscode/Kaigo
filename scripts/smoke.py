"""Walks two orders through a running Kaigo, one delivered and one refunded.
Uses only the standard library.

    python scripts/smoke.py http://localhost:5173

Needs DEMO_MODE and the seeded accounts.
"""

import json
import sys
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
            body = response.read()
            return json.loads(body) if body else {}
    except HTTPError as error:
        sys.exit(f"{method} {path} answered {error.code}: {error.read().decode()}")


def sign_in(email: str, password: str) -> tuple[str, int]:
    login = call("POST", "/api/v1/auth/login", body={"email": email, "password": password})
    return login["access_token"], login["user_id"]


def main() -> None:
    with urlopen(f"{BASE}/", timeout=20) as page:
        if b"What has finished?" not in page.read():
            sys.exit("The web app is not being served")

    password = call("GET", "/api/v1/config")["demo_password"]
    customer, _ = sign_in("user@example.com", password)
    admin, _ = sign_in("admin@example.com", password)
    drivers = dict(sign_in(f"{name}@example.com", password)[::-1] for name in ("driver", "driver2"))
    first = next(iter(drivers))

    def follow(order_id: int, steps: list[tuple[str, str, dict | None, str]]) -> dict:
        for token, path, body, expected in steps:
            call("POST", f"/api/v1/{path}", token, body)
            order = call("GET", f"/api/v1/orders/{order_id}", customer)
            if order["status"] != expected:
                sys.exit(f"{path}: expected {expected}, got {order['status']}")
            print(f"order {order_id}: {order['status']}")
        return order

    def paid_and_started(fuel_type: str) -> tuple[int, dict]:
        order = {
            "fuel_type": fuel_type,
            "quantity": 12.5,
            "delivery_address": "12 Admiralty Way, Lekki Phase 1",
        }
        order_id = call("POST", "/api/v1/orders", customer, order)["id"]
        steps = [
            (customer, f"payments/{order_id}/simulate", None, "PAID"),
            (admin, f"admin/orders/{order_id}/assign/{first}", None, "ACCEPTED"),
            (drivers[first], f"drivers/orders/{order_id}/start", None, "IN_PROGRESS"),
        ]
        return order_id, follow(order_id, steps)

    order_id, _ = paid_and_started("DIESEL_AGO")
    follow(order_id, [(drivers[first], f"drivers/orders/{order_id}/deliver", None, "DELIVERED")])

    order_id, _ = paid_and_started("GAS_LPG")
    problem = {"reason": "Nobody was there"}
    job = f"drivers/orders/{order_id}"
    order = follow(order_id, [(drivers[first], f"{job}/fail", problem, "ACCEPTED")])
    second = drivers.get(order["driver_id"])
    if second is None:
        sys.exit("The second try went to a driver this script does not know")
    steps = [
        (second, f"{job}/start", None, "IN_PROGRESS"),
        (second, f"{job}/fail", problem, "UNDELIVERED"),
    ]
    order = follow(order_id, steps)
    if order["refunded_kobo"] != order["total_kobo"]:
        sys.exit("The customer did not get the money back")


if __name__ == "__main__":
    main()
