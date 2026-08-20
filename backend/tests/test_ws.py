from backend.app.services.events import publish, subscribe, unsubscribe


async def test_event_bus_delivers_payload():
    queue = subscribe(42)
    try:
        await publish(42, {"order_id": 42, "status": "PAID"})
        assert queue.get_nowait()["status"] == "PAID"
    finally:
        unsubscribe(42, queue)
