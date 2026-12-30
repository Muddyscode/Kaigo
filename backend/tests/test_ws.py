"""Live updates, driven through the app's own socket interface in the test's event loop."""

import asyncio
import json

import pytest

from backend.app.api.v1 import ws
from backend.app.main import app
from backend.app.models import UserRole
from backend.app.services.events import QUEUE_SIZE, publish, subscriber_count, subscription
from backend.tests.conftest import add_user, auth_header


class Page:
    """A browser page with the order open."""

    def __init__(self, order_id: int):
        path = f"/api/v1/ws/orders/{order_id}"
        self._scope = {"type": "websocket", "path": path, "raw_path": path.encode()}
        self._scope |= {"headers": [], "query_string": b"", "subprotocols": [], "scheme": "ws"}
        self._scope |= {"root_path": "", "client": ("test", 1), "server": ("test", 80)}
        self._to_app: asyncio.Queue = asyncio.Queue()
        self._from_app: asyncio.Queue = asyncio.Queue()

    async def __aenter__(self):
        self._to_app.put_nowait({"type": "websocket.connect"})
        self.task = asyncio.create_task(app(self._scope, self._to_app.get, self._from_app.put))
        assert (await self._next())["type"] == "websocket.accept"
        return self

    async def __aexit__(self, *_):
        await self.leave()

    async def _next(self) -> dict:
        return await asyncio.wait_for(self._from_app.get(), 5)

    def send(self, message: object) -> None:
        self._to_app.put_nowait({"type": "websocket.receive", "text": json.dumps(message)})

    def sign_in(self, headers: dict) -> None:
        self.send({"token": headers["Authorization"].removeprefix("Bearer ")})

    async def read(self) -> dict:
        return json.loads((await self._next())["text"])

    async def closed_with(self) -> int:
        while (message := await self._next())["type"] != "websocket.close":
            pass
        return message["code"]

    async def leave(self) -> None:
        self._to_app.put_nowait({"type": "websocket.disconnect", "code": 1001})
        await asyncio.wait_for(self.task, 5)


def test_event_bus_delivers_and_keeps_the_newest():
    with subscription(42) as queue:
        for step in range(QUEUE_SIZE + 5):
            publish(42, {"step": step})
        received = [queue.get_nowait()["step"] for _ in range(queue.qsize())]
    assert received == list(range(5, QUEUE_SIZE + 5))
    assert subscriber_count(42) == 0


async def test_customer_sees_status_and_current_position(shop):
    order_id = await shop.paid_order()
    async with Page(order_id) as page:
        page.sign_in(await shop.as_("customer"))
        assert await page.read() == {"type": "ready"}
        await shop.assign(order_id)
        assert (await page.read())["status"] == "ACCEPTED"
        for latitude in (6.1, 6.2):
            point = {"latitude": latitude, "longitude": 3.4}
            await shop.post("driver", f"/drivers/orders/{order_id}/location", json=point)
            assert (await page.read())["latitude"] == latitude


async def test_leaving_the_page_removes_its_listener(shop):
    order_id = await shop.order()
    for _ in range(5):
        async with Page(order_id) as page:
            page.sign_in(await shop.as_("customer"))
            await page.read()
            assert subscriber_count(order_id) == 1
    assert subscriber_count(order_id) == 0


@pytest.mark.parametrize("message", [{"token": "nope"}, {"token": 5}, {}, "hello", None])
async def test_bad_sign_in_is_closed(shop, message):
    async with Page(await shop.order()) as page:
        page.send(message)
        assert await page.closed_with() == ws.NOT_SIGNED_IN


async def test_silence_is_closed(shop, monkeypatch):
    monkeypatch.setattr(ws, "SIGN_IN_SECONDS", 0.05)
    async with Page(await shop.order()) as page:
        assert await page.closed_with() == ws.NOT_SIGNED_IN


async def test_strangers_are_closed(shop, client):
    other = await add_user("Other", UserRole.USER)
    async with Page(await shop.order()) as page:
        page.sign_in(await auth_header(client, other.email))
        assert await page.closed_with() == ws.NOT_FOUND


async def test_socket_ends_with_the_login(shop, client, customer, monkeypatch):
    order_id = await shop.order()
    monkeypatch.setattr("backend.app.api.v1.ws.time.time", lambda: 9_999_999_999)
    async with Page(order_id) as page:
        page.sign_in(await shop.as_("customer"))
        assert await page.closed_with() == ws.NOT_SIGNED_IN
    assert subscriber_count(order_id) == 0


async def test_driver_stops_receiving_once_the_job_moves_on(shop):
    order_id = await shop.assigned_order()
    async with Page(order_id) as page:
        page.sign_in(await shop.as_("driver"))
        await page.read()
        await shop.post("admin", f"/admin/orders/{order_id}/unassign")
        assert await page.closed_with() == ws.NOT_FOUND
