"""Shared HMAC-SHA256 verification for webhook receivers.

Mirrors the behaviour previously inlined in ``services/bridges``: a sha256
HMAC over the raw request body, compared in constant time against either a
base64-encoded (``/vps/events`` style) or hex-encoded (Chatwoot's
``X-Chatwoot-Signature`` default) signature.
"""

from __future__ import annotations

import base64
import hashlib
import hmac as _hmac
import os
from typing import Callable

from fastapi import Header, HTTPException, Request


def verify_hmac(body: bytes, header_value: str, secret: str) -> bool:
    """Verify an HMAC-SHA256 signature over ``body``.

    Accepts either base64-encoded or hex-encoded ``header_value``. Returns
    ``True`` on a match. Uses :func:`hmac.compare_digest` for both comparisons
    so the operation is constant-time.
    """
    if header_value is None or secret is None:
        return False
    digest = _hmac.new(secret.encode(), body, hashlib.sha256).digest()
    return (
        _hmac.compare_digest(base64.b64encode(digest).decode(), header_value)
        or _hmac.compare_digest(digest.hex(), header_value)
    )


def verify_hmac_dep(
    secret_env: str,
    header: str,
) -> Callable[[Request, str], None]:
    """FastAPI dependency factory enforcing HMAC on an incoming request.

    Reads the shared secret from ``os.environ[secret_env]`` *at call time*
    (fail-closed: raises :class:`KeyError` on startup if missing, matching the
    service-level env reads) and compares the request body against the given
    ``header`` name. Raises :class:`HTTPException` ``401`` on mismatch.

    Example::

        verify = verify_hmac_dep("VPS_WEBHOOK_SECRET", "X-Signature")

        @app.post("/vps/events", dependencies=[Depends(verify)])
        async def receive(...):
            ...
    """
    # Eagerly resolve to fail-closed at import time — aligns with the pattern
    # used in each service's module scope.
    secret = os.environ[secret_env]

    async def _dep(
        request: Request,
        signature: str = Header(..., alias=header),
    ) -> None:
        body = await request.body()
        if not verify_hmac(body, signature, secret):
            raise HTTPException(401, "invalid signature")

    return _dep
