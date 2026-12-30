from slowapi import Limiter
from slowapi.util import get_remote_address

from backend.app.core.config import settings

# Counts live in this process. Running several API processes needs storage_uri="redis://...".
limiter = Limiter(key_func=get_remote_address, enabled=settings.ENVIRONMENT != "test")

# One budget for both login routes, so the second cannot be used to get around the first.
login_limit = limiter.shared_limit("10/minute", scope="login")
