"""VPS bridges for N8N and Chatwoot — complements Worker Messaging."""

from fastapi import FastAPI, Header, HTTPException, Request
import hmac
import hashlib
import base64
import os
from pydantic import BaseModel

app = FastAPI(title="Inova Integration Bridges", version="0.1.0")
WEBHOOK_SECRET = os.environ["VPS_WEBHOOK_SECRET"]
CHATWOOT_WEBHOOK_SECRET = os.environ["CHATWOOT_WEBHOOK_SECRET"]
N8N_TRIGGER_TOKEN = os.environ["N8N_TRIGGER_TOKEN"]
CHATWOOT_LINKS: dict[str, dict] = {}


def _verify_hmac(body: bytes, header_value: str, secret: str) -> bool:
    """Verify a sha256 HMAC over ``body`` using ``secret``.

    Accepts either base64-encoded signatures (used by /vps/events) or
    hex-encoded signatures (Chatwoot's default X-Chatwoot-Signature format).
    Comparison is constant-time.
    """
    digest = hmac.new(secret.encode(), body, hashlib.sha256).digest()
    return (
        hmac.compare_digest(base64.b64encode(digest).decode(), header_value)
        or hmac.compare_digest(digest.hex(), header_value)
    )


class ChatwootWebhook(BaseModel):
    event: str
    id: int
    content: str | None = None
    conversation: dict | None = None
    inbox: dict | None = None


@app.get("/health")
def health():
    return {"status": "ok", "service": "bridges"}


@app.post("/vps/events")
async def receive_event(
    request: Request,
    x_signature: str = Header(..., alias="X-Signature"),
    x_tenant_id: str = Header(..., alias="X-Tenant-Id"),
):
    body = await request.body()
    if not _verify_hmac(body, x_signature, WEBHOOK_SECRET):
        raise HTTPException(401, "Invalid signature")
    return {"received": True, "tenant_id": x_tenant_id}


@app.post("/n8n/trigger/{workflow_id}")
async def trigger_workflow(
    workflow_id: str,
    request: Request,
    x_tenant_id: str = Header(..., alias="X-Tenant-Id"),
    x_idempotency_key: str = Header(..., alias="X-Idempotency-Key"),
    x_trigger_token: str = Header(..., alias="X-Trigger-Token"),
):
    if not hmac.compare_digest(x_trigger_token, N8N_TRIGGER_TOKEN):
        raise HTTPException(401, "invalid trigger token")
    payload = await request.json()
    return {
        "workflow_id": workflow_id,
        "tenant_id": x_tenant_id,
        "idempotency_key": x_idempotency_key,
        "triggered": True,
        "payload": payload,
    }


@app.post("/chatwoot/webhook")
async def chatwoot_webhook(
    request: Request,
    x_chatwoot_signature: str = Header(..., alias="X-Chatwoot-Signature"),
    x_tenant_id: str = Header(..., alias="X-Tenant-Id"),
    x_idempotency_key: str = Header(default="auto", alias="X-Idempotency-Key"),
):
    body = await request.body()
    if not _verify_hmac(body, x_chatwoot_signature, CHATWOOT_WEBHOOK_SECRET):
        raise HTTPException(401, "invalid signature")
    payload = ChatwootWebhook.model_validate_json(body)
    if payload.event != "message_created":
        return {"skipped": True}
    conv_id = str(payload.conversation.get("id") if payload.conversation else "")
    CHATWOOT_LINKS[conv_id] = {"tenant_id": x_tenant_id, "conversation_id": conv_id}
    return {"received": True, "conversation_id": conv_id, "idempotency_key": x_idempotency_key}
