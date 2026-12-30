"""Errors the business rules raise. main.py turns them into HTTP responses.

Services never import FastAPI, so the same rules can run from a request, the expiry worker
or a script.
"""


class DomainError(Exception):
    status_code = 400

    def __init__(self, detail: str):
        super().__init__(detail)
        self.detail = detail


class InvalidRequest(DomainError):
    status_code = 400


class Forbidden(DomainError):
    status_code = 403


class NotFound(DomainError):
    status_code = 404


class Conflict(DomainError):
    """The request was fine, but the current state does not allow it."""

    status_code = 409


class UpstreamError(DomainError):
    status_code = 502


class NotConfigured(DomainError):
    status_code = 503
