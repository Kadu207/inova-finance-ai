"""Shared Pydantic response shapes for Inova services."""

from __future__ import annotations

from pydantic import BaseModel, Field


class ErrorResponse(BaseModel):
    """Standard error envelope.

    ``code`` is a short machine-readable identifier (defaults to the HTTP
    status code as a string); ``message`` is a human-readable detail.
    """

    code: str = Field(..., description="Machine-readable error code.")
    message: str = Field(..., description="Human-readable error description.")


class TenantResponse(BaseModel):
    """Base response model that always carries the originating tenant id.

    Concrete responses can inherit from this to guarantee that every payload
    sent to a tenant-scoped endpoint echoes the tenant for easier debugging
    and observability.
    """

    tenant_id: str = Field(..., description="Tenant that owns this payload.")
