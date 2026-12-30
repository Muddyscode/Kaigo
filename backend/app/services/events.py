"""Live order updates, held in this process.

With more than one API process, a page connected to one would miss changes made in another.
Postgres LISTEN/NOTIFY would carry them across; one process is enough for this demo.
"""

import asyncio
from collections import defaultdict
from collections.abc import Iterator
from contextlib import contextmanager

QUEUE_SIZE = 50
_subscribers: dict[int, set[asyncio.Queue]] = defaultdict(set)


def publish(order_id: int, payload: dict) -> None:
    for queue in _subscribers.get(order_id, ()):
        if queue.full():
            queue.get_nowait()  # a slow page needs the newest state, not every step to it
        queue.put_nowait(payload)


@contextmanager
def subscription(order_id: int) -> Iterator[asyncio.Queue]:
    queue: asyncio.Queue = asyncio.Queue(maxsize=QUEUE_SIZE)
    _subscribers[order_id].add(queue)
    try:
        yield queue
    finally:
        _subscribers[order_id].discard(queue)
        if not _subscribers[order_id]:
            del _subscribers[order_id]


def subscriber_count(order_id: int) -> int:
    return len(_subscribers.get(order_id, ()))
