import type { Prisma, PrismaClient } from "@prisma/client";

/**
 * Executa `fn` dentro de uma transacao Prisma que:
 *  1. Verifica que a sessao NAO tem BYPASSRLS (ANTES do set_config — fail-fast
 *     defense-in-depth, caso o guard de boot em workers/app-api tenha sido pulado).
 *  2. Faz `SELECT set_config('app.tenant_id', <tenantId>, true)` — LOCAL a
 *     transacao, visivel so pelas policies de RLS, reseta no commit/rollback
 *     (seguro com pool).
 *  3. Roda `fn(tx)` recebendo o Prisma transactional com RLS aplicado.
 *
 * Qualquer chamada Prisma dentro de `fn` sera escopada pelo tenant do contexto.
 * NAO use este wrapper para operacoes de sistema (sem tenant) — use o Prisma
 * raw fora dele (e aceite que a RLS do role de aplicacao ainda vai filtrar).
 *
 * A assinatura (db, tenantId: string, fn) e PRESERVADA dos callers existentes
 * em workers/app-api/src/db/*-store.ts — nao mude sem migrar todos os callers.
 */
export function withTenantScope<T>(
  db: PrismaClient,
  tenantId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return db.$transaction(async (tx) => {
    // Guard — se o role da sessao ignora RLS, o SET LOCAL abaixo nao protege.
    const rows = await tx.$queryRaw<Array<{ rolbypassrls: boolean }>>`
      SELECT rolbypassrls FROM pg_roles WHERE rolname = current_user`;
    if (rows[0]?.rolbypassrls) {
      throw new Error("withTenantScope: current role has BYPASSRLS; refuse to proceed");
    }
    await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
    return fn(tx);
  });
}
