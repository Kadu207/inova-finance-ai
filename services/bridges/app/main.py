"""VPS bridges for N8N and Chatwoot — complements Worker Messaging."""

from fastapi import Header, HTTPException, Request
import hmac
import os
from pydantic import BaseModel

from inova_fastapi import (
    IdempotencyHeader,
    TenantHeader,
    make_app,
    router_health,
    verify_hmac,
)

app = make_app("Inova Integration Bridges", "0.1.0")
app.include_router(router_health("bridges", "0.1.0"))

WEBHOOK_SECRET = os.environ["VPS_WEBHOOK_SECRET"]
CHATWOOT_WEBHOOK_SECRET = os.environ["CHATWOOT_WEBHOOK_SECRET"]
N8N_TRIGGER_TOKEN = os.environ["N8N_TRIGGER_TOKEN"]
CHATWOOT_LINKS: dict[str, dict] = {}


class ChatwootWebhook(BaseModel):
    event: str
    id: int
    content: str | None = None
    conversation: dict | None = None
    inbox: dict | None = None


@app.post("/vps/events")
async def receive_event(
    request: Request,
    x_tenant_id: TenantHeader,
    x_signature: str = Header(..., alias="X-Signature"),
):
    body = await request.body()
    if not verify_hmac(body, x_signature, WEBHOOK_SECRET):
        raise HTTPException(401, "Invalid signature")
    return {"received": True, "tenant_id": x_tenant_id}


@app.post("/n8n/trigger/{workflow_id}")
async def trigger_workflow(
    workflow_id: str,
    request: Request,
    x_tenant_id: TenantHeader,
    x_idempotency_key: IdempotencyHeader,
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
    x_tenant_id: TenantHeader,
    x_chatwoot_signature: str = Header(..., alias="X-Chatwoot-Signature"),
    x_idempotency_key: str = Header(default="auto", alias="X-Idempotency-Key"),
):
    body = await request.body()
    if not verify_hmac(body, x_chatwoot_signature, CHATWOOT_WEBHOOK_SECRET):
        raise HTTPException(401, "invalid signature")
    payload = ChatwootWebhook.model_validate_json(body)
    if payload.event != "message_created":
        return {"skipped": True}
    conv_id = str(payload.conversation.get("id") if payload.conversation else "")
    CHATWOOT_LINKS[conv_id] = {"tenant_id": x_tenant_id, "conversation_id": conv_id}
    return {"received": True, "conversation_id": conv_id, "idempotency_key": x_idempotency_key}
