from slowapi import Limiter
from slowapi.util import get_remote_address

from backend.app.core.config import settings


def _key(request):
    if settings.TESTING:
        return "test-client"
    return get_remote_address(request)


limiter = Limiter(key_func=_key, enabled=not settings.TESTING)
