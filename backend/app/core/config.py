import logging
import secrets
from decimal import Decimal
from functools import cached_property
from typing import Literal

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger(__name__)

MIN_SECRET_LENGTH = 32
# Values that have been published in this repository. Anyone can sign a token with them.
PUBLISHED_SECRETS = {
    "dev-only-change-me-before-any-public-deploy",
    "dev-compose-secret-change-me",
    "change-me-to-a-long-random-string",
}


class Settings(BaseSettings):
    # hide_input_in_errors keeps keys and passwords out of a failed start-up log.
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", hide_input_in_errors=True)

    ENVIRONMENT: Literal["development", "test", "production"] = "development"

    DATABASE_URL: str = "sqlite+aiosqlite:///./kaigo_dev.db"
    SECRET_KEY: str = ""
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    BCRYPT_ROUNDS: int = 12

    FRONTEND_ORIGIN: str = "http://localhost:5173"

    # Simulated payments, instant email verification and the seeded demo accounts.
    DEMO_MODE: bool = False
    SEED_PASSWORD: str = "KaigoDev1!"

    ORDER_EXPIRY_MINUTES: int = 30
    MIN_ORDER_LITERS: Decimal = Decimal("1")
    MAX_ORDER_LITERS: Decimal = Decimal("50000")
    PETROL_PRICE_KOBO: int = 86700
    DIESEL_PRICE_KOBO: int = 111500

    PAYSTACK_SECRET_KEY: str = ""
    # Dashboard signing secret (whsec_...). When set, only Paystack-Signature is accepted.
    PAYSTACK_WEBHOOK_SECRET: str = ""
    PAYSTACK_BASE_URL: str = "https://api.paystack.co"

    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "kaigo@localhost"

    @model_validator(mode="after")
    def _require_private_secret(self) -> "Settings":
        if self.SECRET_KEY in PUBLISHED_SECRETS:
            raise ValueError("SECRET_KEY is a published example value. Generate a private one.")
        if not self.SECRET_KEY and self.ENVIRONMENT != "production":
            self.SECRET_KEY = secrets.token_urlsafe(48)
            logger.warning("SECRET_KEY is not set: using a random one, so logins end on restart")
        if len(self.SECRET_KEY) < MIN_SECRET_LENGTH:
            raise ValueError(f"SECRET_KEY must be at least {MIN_SECRET_LENGTH} characters")
        return self

    @cached_property
    def allowed_origins(self) -> list[str]:
        origins = {self.FRONTEND_ORIGIN}
        if self.ENVIRONMENT == "development":
            origins |= {"http://localhost:5173", "http://127.0.0.1:5173"}
        return sorted(origins)


settings = Settings()
