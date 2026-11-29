import { Hono } from "hono";
import type { PrismaClient } from "@inova/db";
import type { Env, TenantContext, AuthUser } from "../types";
import { hasPermission } from "../rbac";
import { requireAuth } from "../middleware/auth";
import { getDb, resolveConnectionString } from "../db/client";
import { writeAuditLog } from "../db/audit-store";
import { createCharge, listCharges, markChargePaid } from "../db/charges-store";
import { resolvePsp } from "../integrations/psp";
import { ChargeCreate, PspWebhookPayload, validationError } from "../schemas";
import { verifyHmac } from "../webhooks/signature";

type ChargeVars = { tenant: TenantContext; user: AuthUser; db: PrismaClient | null };

export const chargesRoutes = new Hono<{ Bindings: Env; Variables: ChargeVars }>();

chargesRoutes.use("*", requireAuth("finance:read"));
chargesRoutes.use("*", async (c, next) => {
  c.set("db", await getDb(resolveConnectionString(c.env)));
  await next();
});

// Emite boleto/PIX para um recebível aberto (via PSP; stub se ASAAS_API_KEY ausente).
chargesRoutes.post("/", async (c) => {
  const tenant = c.get("tenant");
  const user = c.get("user");
  if (!hasPermission(user.role, "finance:write")) return c.json({ error: "Forbidden" }, 403);

  const parsed = ChargeCreate.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return validationError(c, parsed.error);
  const body = parsed.data;

  const charge = await createCharge(c.get("db"), tenant.tenantId, body, resolvePsp(c.env));
  if (!charge) return c.json({ error: "Recebível não encontrado ou não está aberto" }, 404);

  await writeAuditLog(c.get("db"), {
    tenantId: tenant.tenantId,
    actorId: user.userId,
    action: "charge.created",
    resource: charge.id,
    payload: { method: charge.method, provider: charge.providerId },
  }).catch((e) => console.error(JSON.stringify({ level: "error", message: "audit.write_failed", detail: String(e) })));

  return c.json({ data: charge }, 201);
});

chargesRoutes.get("/", async (c) => {
  const tenant = c.get("tenant");
  const items = await listCharges(c.get("db"), tenant.tenantId);
  return c.json({ data: items });
});

// ---- Webhook do PSP (montado fora de /api/*; M2M, assinado por HMAC) ----

export const pspWebhookRoutes = new Hono<{ Bindings: Env }>();

pspWebhookRoutes.post("/psp", async (c) => {
  const raw = await c.req.text();
  if (!(await verifyHmac(c.env.VPS_WEBHOOK_SECRET, raw, c.req.header("X-Signature")))) {
    return c.json({ error: "Invalid signature" }, 401);
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(raw);
  } catch {
    return c.json({ received: true, skipped: true });
  }
  const parsed = PspWebhookPayload.safeParse(parsedBody);
  if (!parsed.success) return c.json({ received: true, skipped: true });
  const body = parsed.data;
  const confirmed =
    body.event === "payment.confirmed" || body.event === "PAYMENT_RECEIVED" || body.event === "PAYMENT_CONFIRMED";
  if (!confirmed || !body.providerId || !body.externalReference) {
    return c.json({ received: true, skipped: true });
  }

  // O tenant vem da referência assinada (tenantId:receivableId), não de header.
  const tenantId = body.externalReference.split(":")[0];
  if (!tenantId) return c.json({ received: true, skipped: true });

  const db = await getDb(resolveConnectionString(c.env));
  const result = await markChargePaid(db, tenantId, body.providerId);
  if (result) {
    await writeAuditLog(db, {
      tenantId,
      action: "charge.paid",
      resource: result.id,
      payload: { receivableId: result.receivableId },
    }).catch(() => {});
  }
  return c.json({ received: true, matched: !!result });
});
