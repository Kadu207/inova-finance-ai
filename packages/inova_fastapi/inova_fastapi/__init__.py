"""Shared FastAPI primitives for Inova Finance AI Python services.

Public API:

* :func:`make_app` — construct a configured :class:`fastapi.FastAPI` instance.
* :func:`router_health` — reusable ``/health`` router.
* :data:`TenantHeader`, :data:`IdempotencyHeader` — Header dependency aliases.
* :func:`verify_hmac` — constant-time HMAC-SHA256 verification (base64 or hex).
* :func:`verify_hmac_dep` — FastAPI dependency factory wrapping ``verify_hmac``.
* :class:`ErrorResponse`, :class:`TenantResponse` — standard Pydantic shapes.
* :func:`inova_error_handler` — maps :class:`fastapi.HTTPException` to
  :class:`ErrorResponse`.
"""

from .app import make_app
from .errors import inova_error_handler
from .headers import IdempotencyHeader, TenantHeader
from .health import router_health
from .hmac import verify_hmac, verify_hmac_dep
from .responses import ErrorResponse, TenantResponse

__all__ = [
    "ErrorResponse",
    "IdempotencyHeader",
    "TenantHeader",
    "TenantResponse",
    "inova_error_handler",
    "make_app",
    "router_health",
    "verify_hmac",
    "verify_hmac_dep",
]
