"""Shared exception handlers."""

from __future__ import annotations

from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse

from .responses import ErrorResponse


async def inova_error_handler(request: Request, exc: HTTPException) -> JSONResponse:
    """Map a :class:`HTTPException` to the :class:`ErrorResponse` envelope.

    The handler preserves ``exc.status_code`` and ``exc.headers`` while
    normalising the body to ``{"code": "<status>", "message": "<detail>"}``.
    Services can raise ``HTTPException(status, "detail text")`` as usual and
    get a consistent shape across the Inova surface.
    """
    detail = exc.detail if isinstance(exc.detail, str) else "error"
    body = ErrorResponse(code=str(exc.status_code), message=detail).model_dump()
    return JSONResponse(
        status_code=exc.status_code,
        content=body,
        headers=getattr(exc, "headers", None),
    )
