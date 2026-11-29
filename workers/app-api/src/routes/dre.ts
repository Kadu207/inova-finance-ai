import { Hono } from "hono";
import type { PrismaClient } from "@inova/db";
import type { Env, TenantContext, AuthUser } from "../types";
import { hasPermission } from "../rbac";
import { requireAuth } from "../middleware/auth";
import { getDb, resolveConnectionString } from "../db/client";
import { writeAuditLog } from "../db/audit-store";
import { createCostCenter, listCostCenters, getDre } from "../db/dre-store";
import { CostCenterCreate, validationError } from "../schemas";

type DreVars = { tenant: TenantContext; user: AuthUser; db: PrismaClient | null };

export const dreRoutes = new Hono<{ Bindings: Env; Variables: DreVars }>();

dreRoutes.use("*", requireAuth("finance:read"));
dreRoutes.use("*", async (c, next) => {
  c.set("db", await getDb(resolveConnectionString(c.env)));
  await next();
});

dreRoutes.post("/cost-centers", async (c) => {
  const tenant = c.get("tenant");
  const user = c.get("user");
  if (!hasPermission(user.role, "finance:write")) return c.json({ error: "Forbidden" }, 403);
  const parsed = CostCenterCreate.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return validationError(c, parsed.error);
  const body = parsed.data;
  const result = await createCostCenter(c.get("db"), tenant.tenantId, { name: body.name, code: body.code });
  if ("error" in result) return c.json({ error: result.error }, 409);
  await writeAuditLog(c.get("db"), { tenantId: tenant.tenantId, actorId: user.userId, action: "costcenter.created", resource: result.id }).catch(() => {});
  return c.json({ data: result }, 201);
});

dreRoutes.get("/cost-centers", async (c) => {
  const tenant = c.get("tenant");
  return c.json({ data: await listCostCenters(c.get("db"), tenant.tenantId) });
});

// DRE gerencial por centro de custo. ?period=YYYY-MM filtra por vencimento.
dreRoutes.get("/", async (c) => {
  const tenant = c.get("tenant");
  const period = c.req.query("period");
  const dre = await getDre(c.get("db"), tenant.tenantId, period && /^\d{4}-\d{2}$/.test(period) ? period : undefined);
  return c.json({ data: dre });
});
