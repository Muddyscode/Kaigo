"""Email and SMS. Callers hand a message over and move on; a slow mail server never holds up
an order. Messages live in memory, so one that has not gone out when the process stops is lost.
"""

import asyncio
import logging
from collections.abc import Coroutine
from email.message import EmailMessage

import aiosmtplib

from backend.app.core.config import settings

logger = logging.getLogger(__name__)

_running: set[asyncio.Task] = set()


def _in_background(work: Coroutine) -> None:
    task = asyncio.create_task(work)
    _running.add(task)  # asyncio keeps only a weak reference, so hold a real one
    task.add_done_callback(_running.discard)


async def drain() -> None:
    """Wait for messages already handed over. Called on shutdown."""
    if _running:
        await asyncio.wait(set(_running), timeout=10)


async def _deliver_email(recipient: str, subject: str, body: str) -> None:
    if not settings.SMTP_HOST:
        # The console is the inbox on a developer's machine. Bodies can hold one-time links,
        # so nowhere else.
        shown = body if settings.ENVIRONMENT == "development" else "(body hidden)"
        logger.info("[email] to=%s subject=%s\n%s", recipient, subject, shown)
        return
    message = EmailMessage()
    message["From"] = settings.SMTP_FROM_EMAIL
    message["To"] = recipient
    message["Subject"] = subject
    message.set_content(body)
    try:
        await aiosmtplib.send(
            message,
            hostname=settings.SMTP_HOST,
            port=settings.SMTP_PORT,
            username=settings.SMTP_USERNAME or None,
            password=settings.SMTP_PASSWORD or None,
            start_tls=True,
        )
    except Exception:
        logger.exception("Email %r was not sent", subject)


def send_email(recipient: str, subject: str, body: str) -> None:
    _in_background(_deliver_email(recipient, subject, body))


def send_sms(phone: str | None, message: str) -> None:
    """No SMS provider is connected. This only logs."""
    if phone:
        logger.info("[sms, not sent] %s", message)
