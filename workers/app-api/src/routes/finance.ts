import { Hono } from "hono";
import { createEvent } from "@inova/events";
import type { PrismaClient } from "@inova/db";
import type { Env, TenantContext, AuthUser } from "../types";
import { hasPermission } from "../rbac";
import { requireAuth } from "../middleware/auth";
import { getDb, resolveConnectionString } from "../db/client";
import { writeAuditLog } from "../db/audit-store";
import { PayableCreate, ReceivableCreate, validationError } from "../schemas";
import {
  listPayables,
  createPayable,
  listReceivables,
  createReceivable,
  getCashFlow,
  getAgenda,
} from "../db/finance-store";

type FinanceVars = { tenant: TenantContext; user: AuthUser; db: PrismaClient | null };

export const financeRoutes = new Hono<{ Bindings: Env; Variables: FinanceVars }>();

// C1 — Isolamento multitenant (NON-NEGOTIABLE): tenant derivado do JWT assinado,
// nunca do header X-Tenant-Id. `requireAuth` emite `tenant.header_mismatch` warn
// quando o header diverge do claim. Permissão base: "finance:read"; writes
// adicionam `hasPermission(user.role, "finance:write")` por handler.
financeRoutes.use("*", requireAuth("finance:read"));
financeRoutes.use("*", async (c, next) => {
  c.set("db", await getDb(resolveConnectionString(c.env)));
  await next();
});

financeRoutes.get("/payables", async (c) => {
  const tenant = c.get("tenant");
  const items = await listPayables(c.get("db"), tenant.tenantId);
  return c.json({ data: items });
});

financeRoutes.post("/payables", async (c) => {
  const tenant = c.get("tenant");
  const user = c.get("user");
  if (!hasPermission(user.role, "finance:write")) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const parsed = PayableCreate.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return validationError(c, parsed.error);
  const body = parsed.data;
  const idempotencyKey = c.req.header("X-Idempotency-Key") ?? crypto.randomUUID();

  const payable = await createPayable(c.get("db"), tenant.tenantId, {
    supplierName: body.supplierName,
    amount: body.amount,
    dueDate: body.dueDate,
    branchId: body.branchId,
    costCenterId: body.costCenterId,
    idempotencyKey,
  });

  const event = createEvent(
    "PayableCreated",
    { tenantId: tenant.tenantId, correlationId: tenant.correlationId, idempotencyKey },
    { payableId: payable.id, amount: body.amount, dueDate: body.dueDate },
  );
  await c.env.EVENTS_QUEUE.send(event);

  await writeAuditLog(c.get("db"), {
    tenantId: tenant.tenantId,
    actorId: user.userId,
    action: "payable.created",
    resource: payable.id,
    payload: { amount: body.amount, dueDate: body.dueDate },
  }).catch((e) => console.error(JSON.stringify({ level: "error", message: "audit.write_failed", detail: String(e) })));

  return c.json({ data: payable }, 201);
});

financeRoutes.get("/receivables", async (c) => {
  const tenant = c.get("tenant");
  const items = await listReceivables(c.get("db"), tenant.tenantId);
  return c.json({ data: items });
});

financeRoutes.post("/receivables", async (c) => {
  const tenant = c.get("tenant");
  const user = c.get("user");
  if (!hasPermission(user.role, "finance:write")) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const parsed = ReceivableCreate.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return validationError(c, parsed.error);
  const body = parsed.data;
  const idempotencyKey = c.req.header("X-Idempotency-Key") ?? crypto.randomUUID();

  const receivable = await createReceivable(c.get("db"), tenant.tenantId, {
    customerName: body.customerName,
    amount: body.amount,
    dueDate: body.dueDate,
    branchId: body.branchId,
    costCenterId: body.costCenterId,
    idempotencyKey,
  });

  const event = createEvent(
    "ReceivableCreated",
    { tenantId: tenant.tenantId, correlationId: tenant.correlationId, idempotencyKey },
    { receivableId: receivable.id, amount: body.amount, dueDate: body.dueDate },
  );
  await c.env.EVENTS_QUEUE.send(event);

  await writeAuditLog(c.get("db"), {
    tenantId: tenant.tenantId,
    actorId: user.userId,
    action: "receivable.created",
    resource: receivable.id,
    payload: { amount: body.amount, dueDate: body.dueDate },
  }).catch((e) => console.error(JSON.stringify({ level: "error", message: "audit.write_failed", detail: String(e) })));

  return c.json({ data: receivable }, 201);
});

financeRoutes.get("/cash-flow", async (c) => {
  const tenant = c.get("tenant");
  const data = await getCashFlow(c.get("db"), tenant.tenantId);
  return c.json({ data });
});

financeRoutes.get("/agenda", async (c) => {
  const tenant = c.get("tenant");
  const items = await getAgenda(c.get("db"), tenant.tenantId);
  return c.json({ data: items });
});
