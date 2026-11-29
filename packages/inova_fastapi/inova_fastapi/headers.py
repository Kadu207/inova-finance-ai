"""Common FastAPI Header dependency aliases.

These are `Annotated` aliases, so routes can declare::

    def route(tenant_id: TenantHeader, idem: IdempotencyHeader):
        ...

and get the same behaviour as a hand-written ``Header(..., alias=...)``.
"""

from __future__ import annotations

from typing import Annotated

from fastapi import Header

TenantHeader = Annotated[str, Header(..., alias="X-Tenant-Id")]
"""Required ``X-Tenant-Id`` header — all Inova services are tenant-scoped."""

IdempotencyHeader = Annotated[str, Header(..., alias="X-Idempotency-Key")]
"""Required ``X-Idempotency-Key`` header for mutating endpoints."""
