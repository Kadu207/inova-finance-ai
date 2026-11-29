/**
 * Barrel de schemas Zod das rotas de workers/app-api.
 *
 * Padrão de uso dentro de um handler Hono:
 *
 *   import { PayableCreate, validationError } from "../schemas";
 *   const parsed = PayableCreate.safeParse(await c.req.json().catch(() => ({})));
 *   if (!parsed.success) return validationError(c, parsed.error);
 *   const body = parsed.data;
 *
 * Erros caem no envelope { error: { code, message, details } } com 400.
 */

export * from "./common";
export * from "./errors";
export * from "./auth";
export * from "./assistant";
export * from "./finance";
export * from "./charges";
export * from "./dre";
export * from "./invoices";
export * from "./integrations";
