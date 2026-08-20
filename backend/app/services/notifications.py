import logging
from email.message import EmailMessage

import aiosmtplib

from backend.app.core.config import settings

logger = logging.getLogger(__name__)


class EmailAdapter:
    async def send(self, recipient: str, subject: str, body: str) -> None:
        if not settings.SMTP_HOST:
            logger.info("[email] to=%s subject=%s\n%s", recipient, subject, body)
            return
        message = EmailMessage()
        message["From"] = settings.SMTP_FROM_EMAIL
        message["To"] = recipient
        message["Subject"] = subject
        message.set_content(body)
        await aiosmtplib.send(
            message,
            hostname=settings.SMTP_HOST,
            port=settings.SMTP_PORT,
            username=settings.SMTP_USERNAME or None,
            password=settings.SMTP_PASSWORD or None,
            start_tls=True,
        )


class SmsLogAdapter:
    """Skeleton SMS port. No real gateway — logs only."""

    async def send(self, phone: str | None, message: str) -> None:
        logger.info("[sms-skeleton] to=%s message=%s", phone or "(no phone)", message)


email_adapter = EmailAdapter()
sms_adapter = SmsLogAdapter()


async def send_email(recipient: str, subject: str, body: str) -> None:
    try:
        await email_adapter.send(recipient, subject, body)
    except Exception:
        logger.exception("Failed to send email to %s", recipient)


async def send_sms(phone: str | None, message: str) -> None:
    try:
        await sms_adapter.send(phone, message)
    except Exception:
        logger.exception("Failed to send SMS skeleton")
