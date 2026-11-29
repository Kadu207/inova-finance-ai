import { Hono } from "hono";
import { createEvent } from "@inova/events";
import type { Env, TenantContext } from "../types";
import { ChatwootWebhookPayload, N8nCallbackPayload, OcrCallbackPayload } from "../schemas";
import { verifyHmac } from "../webhooks/signature";

type IntegrationVars = { tenant: TenantContext };

export const integrationRoutes = new Hono<{ Bindings: Env; Variables: IntegrationVars }>();

/**
 * Webhooks de integração são máquina-a-máquina (chamados pelo relay/bridges
 * confiável, não por navegadores) — por isso usam assinatura HMAC-SHA256
 * (header X-Signature) e não JWT. Sem assinatura válida a requisição é
 * rejeitada, impedindo que qualquer um injete eventos para um tenant
 * arbitrário via header X-Tenant-Id forjado. A verificação HMAC vive em
 * ../webhooks/signature (verifyHmac), compartilhada com o webhook do PSP.
 */

integrationRoutes.post("/chatwoot/webhook", async (c) => {
  const raw = await c.req.text();
  if (!(await verifyHmac(c.env.VPS_WEBHOOK_SECRET, raw, c.req.header("X-Signature")))) {
    return c.json({ error: "Invalid signature" }, 401);
  }

  const tenant = c.get("tenant");
  let rawParsed: unknown;
  try {
    rawParsed = JSON.parse(raw);
  } catch {
    return c.json({ received: true, skipped: true });
  }
  const parsed = ChatwootWebhookPayload.safeParse(rawParsed);
  if (!parsed.success) return c.json({ received: true, skipped: true });
  const body = parsed.data;

  if (body.event !== "message_created") {
    return c.json({ received: true, skipped: true });
  }

  const idempotencyKey = c.req.header("X-Idempotency-Key") ?? `cw-${body.id}`;
  const event = createEvent(
    "CustomerMessageReceived",
    { tenantId: tenant.tenantId, correlationId: tenant.correlationId, idempotencyKey },
    {
      conversationId: String(body.conversation?.id ?? 0),
      messageId: String(body.id),
      content: body.content ?? "",
      channel: body.inbox?.channel_type ?? "unknown",
    },
  );
  await c.env.EVENTS_QUEUE.send(event);

  return c.json({ received: true });
});

integrationRoutes.post("/n8n/callback", async (c) => {
  const raw = await c.req.text();
  // BREAKING: só X-Signature. O fallback legado X-N8N-Signature foi retirado
  // em fix-10 para padronizar com os demais webhooks.
  if (!(await verifyHmac(c.env.VPS_WEBHOOK_SECRET, raw, c.req.header("X-Signature")))) {
    return c.json({ error: "Invalid signature" }, 401);
  }

  // Payload do n8n é opaco hoje: validamos apenas que é JSON válido (objeto).
  let rawParsed: unknown;
  try {
    rawParsed = raw ? JSON.parse(raw) : {};
  } catch {
    return c.json({ received: true, skipped: true });
  }
  const parsed = N8nCallbackPayload.safeParse(rawParsed);
  if (!parsed.success) return c.json({ received: true, skipped: true });

  const tenant = c.get("tenant");
  return c.json({ received: true, tenantId: tenant.tenantId });
});

integrationRoutes.post("/ocr/callback", async (c) => {
  const raw = await c.req.text();
  if (!(await verifyHmac(c.env.VPS_WEBHOOK_SECRET, raw, c.req.header("X-Signature")))) {
    return c.json({ error: "Invalid signature" }, 401);
  }

  const tenant = c.get("tenant");
  let rawParsed: unknown;
  try {
    rawParsed = JSON.parse(raw);
  } catch {
    return c.json({ received: true, skipped: true });
  }
  const parsed = OcrCallbackPayload.safeParse(rawParsed);
  if (!parsed.success) return c.json({ received: true, skipped: true });
  const body = parsed.data;
  const idempotencyKey = c.req.header("X-Idempotency-Key") ?? `ocr-${body.jobId}`;

  const event = createEvent(
    "OcrJobCompleted",
    { tenantId: tenant.tenantId, correlationId: tenant.correlationId, idempotencyKey },
    { jobId: body.jobId, documentType: body.documentType, confidence: body.confidence },
  );
  await c.env.EVENTS_QUEUE.send(event);

  return c.json({ received: true });
});
