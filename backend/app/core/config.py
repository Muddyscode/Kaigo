from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    DATABASE_URL: str = "sqlite+aiosqlite:///./kaigo_dev.db"
    SECRET_KEY: str = "dev-only-change-me-before-any-public-deploy"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    APP_PUBLIC_URL: str = "http://localhost:8000"
    FRONTEND_ORIGIN: str = "http://localhost:5173"

    DEMO_PAYMENTS: bool = True
    TESTING: bool = False
    ORDER_EXPIRY_MINUTES: int = 30
    SEED_PASSWORD: str = "KaigoDev1!"

    PETROL_PRICE_KOBO: int = 86700
    DIESEL_PRICE_KOBO: int = 111500

    PAYSTACK_SECRET_KEY: str = ""
    PAYSTACK_PUBLIC_KEY: str = ""
    PAYSTACK_BASE_URL: str = "https://api.paystack.co"

    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "kaigo@localhost"

    @property
    def allowed_origins(self) -> list[str]:
        origins = {self.FRONTEND_ORIGIN, "http://localhost:5173", "http://127.0.0.1:5173"}
        return [o for o in origins if o]


settings = Settings()
