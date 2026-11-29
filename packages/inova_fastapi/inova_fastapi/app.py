"""Application factory for Inova FastAPI services."""

from __future__ import annotations

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .errors import inova_error_handler


def make_app(name: str, version: str, *, cors: bool = True) -> FastAPI:
    """Build a configured :class:`FastAPI` app for an Inova service.

    Parameters
    ----------
    name:
        Human-readable service name (used as ``title``).
    version:
        Semantic version string (used as ``version``).
    cors:
        When ``True`` (default) register a permissive CORS middleware suitable
        for internal dev; services behind the Worker gateway should keep this
        enabled. Set ``False`` when the service is fronted by another CORS
        layer or must restrict origins explicitly.
    """
    app = FastAPI(title=name, version=version)
    if cors:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=["*"],
            allow_credentials=False,
            allow_methods=["*"],
            allow_headers=["*"],
        )
    app.add_exception_handler(HTTPException, inova_error_handler)
    return app
