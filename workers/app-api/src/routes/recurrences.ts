import { Hono } from "hono";
import { z } from "zod";
import type { PrismaClient } from "@inova/db";
import type { Env, TenantContext, AuthUser } from "../types";
import { verifyJwt } from "../auth";
import { hasPermission } from "../rbac";
import { getDb, resolveConnectionString } from "../db/client";
import { writeAuditLog } from "../db/audit-store";
import { Money, EntityId, validationError } from "../schemas";
import { createRecurrence, listRecurrences, runRecurrences } from "../db/recurrences-store";

// Schemas inline de recorrências (não exportados; só esta rota os usa).
const RecurrenceCreate = z.object({
  type: z.enum(["payable", "receivable"], {
    errorMap: () => ({ message: "type deve ser 'payable' ou 'receivable'" }),
  }),
  name: z.string().min(1, "name é obrigatório").max(200),
  amount: Money,
  dayOfMonth: z.number().int().min(1).max(31),
  branchId: EntityId,
  costCenterId: EntityId.optional(),
});

const RecurrenceRun = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/u, "month deve ter o formato YYYY-MM")
    .optional(),
});

type RecVars = { tenant: TenantContext; user: AuthUser; db: PrismaClient | null };

export const recurrenceRoutes = new Hono<{ Bindings: Env; Variables: RecVars }>();

recurrenceRoutes.use("*", async (c, next) => {
  const token = c.req.header("Authorization")?.replace("Bearer ", "");
  if (!token) return c.json({ error: "Unauthorized" }, 401);
  const user = await verifyJwt(token, c.env.JWT_SECRET);
  if (!user) return c.json({ error: "Invalid token" }, 401);
  if (!hasPermission(user.role, "finance:read")) return c.json({ error: "Forbidden" }, 403);
  c.set("tenant", { ...c.get("tenant"), tenantId: user.tenantId, userId: user.userId });
  c.set("user", user);
  c.set("db", await getDb(resolveConnectionString(c.env)));
  await next();
});

recurrenceRoutes.post("/", async (c) => {
  const tenant = c.get("tenant");
  const user = c.get("user");
  if (!hasPermission(user.role, "finance:write")) return c.json({ error: "Forbidden" }, 403);

  const parsed = RecurrenceCreate.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return validationError(c, parsed.error);
  const body = parsed.data;

  const rec = await createRecurrence(c.get("db"), tenant.tenantId, {
    type: body.type,
    name: body.name,
    amount: body.amount,
    dayOfMonth: body.dayOfMonth,
    branchId: body.branchId,
    costCenterId: body.costCenterId,
  });
  await writeAuditLog(c.get("db"), { tenantId: tenant.tenantId, actorId: user.userId, action: "recurrence.created", resource: rec.id }).catch(() => {});
  return c.json({ data: rec }, 201);
});

recurrenceRoutes.get("/", async (c) => {
  const tenant = c.get("tenant");
  return c.json({ data: await listRecurrences(c.get("db"), tenant.tenantId) });
});

// Gera os títulos do mês para as recorrências ativas (idempotente). month = YYYY-MM (default: mês corrente).
recurrenceRoutes.post("/run", async (c) => {
  const tenant = c.get("tenant");
  const user = c.get("user");
  if (!hasPermission(user.role, "finance:write")) return c.json({ error: "Forbidden" }, 403);
  // Idempotente: body inválido/ausente usa o mês corrente (comportamento preservado).
  const parsed = RecurrenceRun.safeParse(await c.req.json().catch(() => ({})));
  const month = parsed.success && parsed.data.month ? parsed.data.month : new Date().toISOString().slice(0, 7);
  const result = await runRecurrences(c.get("db"), tenant.tenantId, month);
  await writeAuditLog(c.get("db"), { tenantId: tenant.tenantId, actorId: user.userId, action: "recurrence.run", resource: month, payload: result }).catch(() => {});
  return c.json({ data: { month, ...result } });
});
