from fastapi import Request
from slowapi import Limiter

from backend.app.core.config import settings


def visitor_address(request: Request) -> str:
    """Each proxy adds the address it was called from to the end of X-Forwarded-For. Anything
    further to the left was written by the visitor and is not believed."""
    if settings.PROXY_HOPS:
        chain = request.headers.get("x-forwarded-for", "").split(",")
        if len(chain) >= settings.PROXY_HOPS and chain[-settings.PROXY_HOPS].strip():
            return chain[-settings.PROXY_HOPS].strip()
    return request.client.host if request.client else "unknown"


# Counts live in this process. Running several API processes needs storage_uri="redis://...".
limiter = Limiter(key_func=visitor_address, enabled=settings.ENVIRONMENT != "test")

# One budget for both login routes, so the second cannot be used to get around the first.
login_limit = limiter.shared_limit("10/minute", scope="login")
