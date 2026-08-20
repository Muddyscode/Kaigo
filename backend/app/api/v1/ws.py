from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from backend.app.core.security import decode_access_token
from backend.app.db import SessionLocal
from backend.app.models import User
from backend.app.services.events import subscribe, unsubscribe
from backend.app.services.orders import assert_order_visible, load_order
from sqlalchemy import select

router = APIRouter(tags=["ws"])


@router.websocket("/ws/orders/{order_id}")
async def order_socket(websocket: WebSocket, order_id: int):
    token = websocket.query_params.get("token")
    if not token:
        await websocket.close(code=4401)
        return
    try:
        payload = decode_access_token(token)
        user_id = int(payload["sub"])
    except (ValueError, KeyError):
        await websocket.close(code=4401)
        return

    async with SessionLocal() as db:
        user = (await db.execute(select(User).where(User.id == user_id))).scalar_one_or_none()
        order = await load_order(db, order_id)
        if user is None or not user.is_active or order is None:
            await websocket.close(code=4404)
            return
        try:
            assert_order_visible(order, user)
        except Exception:
            await websocket.close(code=4403)
            return

    await websocket.accept()
    queue = subscribe(order_id)
    try:
        while True:
            event = await queue.get()
            await websocket.send_json(event)
    except WebSocketDisconnect:
        pass
    finally:
        unsubscribe(order_id, queue)
