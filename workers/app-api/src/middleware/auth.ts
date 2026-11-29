import type { Context, Next } from "hono";
import { verifyJwt, hasPermission, type Permission } from "@inova/auth";
import type { Env, TenantContext, AuthUser } from "../types";

type AuthVars = { tenant: TenantContext; user: AuthUser };

/**
 * Middleware de autenticação para rotas Hono.
 *
 * - Valida `Authorization: Bearer <JWT>` e retorna 401 se ausente/invalido.
 * - Se `permission` for fornecida, checa RBAC e retorna 403 se faltar.
 * - C1 (isolamento multitenant): o tenant efetivo da requisição é SEMPRE o do
 *   JWT; o header `X-Tenant-Id` é apenas pista/correlação. Se o header estiver
 *   presente e divergir do JWT, emite `tenant.header_mismatch` (warn estruturado).
 * - Popula `c.get("user")` e `c.get("tenant")` para os handlers subsequentes.
 *
 * Os checks de escrita por endpoint (ex.: `hasPermission(user.role, "finance:write")`)
 * continuam DENTRO dos handlers — este middleware só aplica a permissão base.
 */
export function requireAuth(permission?: Permission) {
  return async (c: Context<{ Bindings: Env; Variables: AuthVars }>, next: Next) => {
    const header = c.req.header("Authorization");
    if (!header || !header.startsWith("Bearer ")) {
      return c.json({ error: "unauthorized" }, 401);
    }
    const token = header.slice("Bearer ".length);
    const user = await verifyJwt(token, c.env.JWT_SECRET);
    if (!user) return c.json({ error: "unauthorized" }, 401);
    if (permission && !hasPermission(user.role, permission)) {
      return c.json({ error: "forbidden" }, 403);
    }

    const existing = c.get("tenant") as TenantContext | undefined;
    const correlationId =
      existing?.correlationId ?? c.req.header("X-Correlation-Id") ?? crypto.randomUUID();
    const headerTenantId = c.req.header("X-Tenant-Id");
    if (headerTenantId && headerTenantId !== user.tenantId) {
      console.warn(
        JSON.stringify({
          level: "warn",
          message: "tenant.header_mismatch",
          headerTenantId,
          jwtTenantId: user.tenantId,
          correlationId,
        }),
      );
    }

    c.set("user", user);
    c.set("tenant", {
      ...(existing ?? {}),
      tenantId: user.tenantId,
      correlationId,
      userId: user.userId,
    });
    await next();
  };
}
