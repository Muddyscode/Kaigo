import asyncio
import time

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from backend.app.core.deps import user_for_token
from backend.app.db import SessionLocal
from backend.app.models import User, UserRole
from backend.app.services.events import subscription
from backend.app.services.orders import can_see, load_order

router = APIRouter(tags=["ws"])

SIGN_IN_SECONDS = 5
NOT_SIGNED_IN = 4401
NOT_FOUND = 4404


async def _sign_in(websocket: WebSocket) -> tuple[User, float] | None:
    """The first message carries the token. In the address it would be written to every log."""
    try:
        async with asyncio.timeout(SIGN_IN_SECONDS):
            message = await websocket.receive_json()
    except (TimeoutError, ValueError, KeyError):
        return None
    token = message.get("token") if isinstance(message, dict) else None
    if not isinstance(token, str):
        return None
    async with SessionLocal() as db:
        found = await user_for_token(db, token)
    return (found[0], found[1]["exp"]) if found else None


async def _forward(websocket: WebSocket, queue: asyncio.Queue, user: User) -> None:
    while True:
        event = await queue.get()
        if user.role == UserRole.DRIVER and event["driver_id"] != user.id:
            return  # the job moved to someone else, whose position is not theirs to see
        await websocket.send_json(event)


async def _until_closed(websocket: WebSocket) -> None:
    while (await websocket.receive())["type"] != "websocket.disconnect":
        pass


@router.websocket("/ws/orders/{order_id}")
async def order_updates(websocket: WebSocket, order_id: int):
    await websocket.accept()
    try:
        signed_in = await _sign_in(websocket)
        if signed_in is None:
            return await websocket.close(code=NOT_SIGNED_IN)
        user, expires_at = signed_in

        # Subscribed before the order is read, so no change can slip in between.
        with subscription(order_id) as queue:
            async with SessionLocal() as db:
                order = await load_order(db, order_id)
            if order is None or not can_see(order, user):
                return await websocket.close(code=NOT_FOUND)
            await websocket.send_json({"type": "ready"})

            # Whichever comes first: the page closes, the job moves on, or the login runs out.
            # Watching for the close is what stops a listener being left behind.
            closed = asyncio.create_task(_until_closed(websocket))
            forwarding = asyncio.create_task(_forward(websocket, queue, user))
            done, unfinished = await asyncio.wait(
                {closed, forwarding},
                timeout=max(0, expires_at - time.time()),
                return_when=asyncio.FIRST_COMPLETED,
            )
            for task in unfinished:
                task.cancel()
            await asyncio.gather(*unfinished, return_exceptions=True)
            if closed not in done:
                await websocket.close(code=NOT_FOUND if done else NOT_SIGNED_IN)
    except WebSocketDisconnect:
        pass
