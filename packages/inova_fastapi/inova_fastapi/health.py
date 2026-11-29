"""Reusable ``/health`` router for Inova services."""

from __future__ import annotations

from fastapi import APIRouter


def router_health(name: str, version: str) -> APIRouter:
    """Return an :class:`APIRouter` exposing ``GET /health``.

    The response shape matches the legacy per-service health endpoint:

    ``{"status": "ok", "service": <name>, "version": <version>}``.
    """
    router = APIRouter()

    @router.get("/health")
    def health() -> dict:  # pragma: no cover - trivial
        return {"status": "ok", "service": name, "version": version}

    return router
