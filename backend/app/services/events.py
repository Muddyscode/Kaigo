import asyncio
from collections import defaultdict

_subscribers: dict[int, list[asyncio.Queue]] = defaultdict(list)


async def publish(order_id: int, payload: dict) -> None:
    dead: list[asyncio.Queue] = []
    for queue in list(_subscribers.get(order_id, [])):
        try:
            queue.put_nowait(payload)
        except asyncio.QueueFull:
            dead.append(queue)
    for queue in dead:
        unsubscribe(order_id, queue)


def subscribe(order_id: int) -> asyncio.Queue:
    queue: asyncio.Queue = asyncio.Queue(maxsize=50)
    _subscribers[order_id].append(queue)
    return queue


def unsubscribe(order_id: int, queue: asyncio.Queue) -> None:
    listeners = _subscribers.get(order_id, [])
    if queue in listeners:
        listeners.remove(queue)
    if not listeners:
        _subscribers.pop(order_id, None)
