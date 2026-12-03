import { PrismaClient, Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

// Barrel ESTREITO (valores) + reexport de TYPES: os simbolos de runtime
// estaveis sao `PrismaClient` + `Prisma`; `$queryRawUnsafe` NAO e reexportado
// (precisa ser importado explicitamente de "@prisma/client" para raw SQL
// audits ficarem rastreaveis via grep). Todos os TYPES do client (Payable,
// Receivable, etc.) seguem reexportados — apenas formas, zero runtime.
export { PrismaClient, Prisma };
export type * from "@prisma/client";
export { withTenantScope } from "./tenant-scope";

/** Opcoes de Pool com defaults sensatos para app multi-tenant. */
export interface PoolTuning {
  /** Tamanho maximo do pool. Default: 10 (ajuste para o tier da Hyperdrive/Postgres). */
  max?: number;
  /** Timeout em ms para statements individuais. Default: 30_000 ms (30s). */
  statementTimeoutMs?: number;
  /** TLS. Default: require em producao, false em dev. */
  ssl?: "require" | false;
  /** application_name para rastrear conexoes no pg_stat_activity. Default: "inova". */
  applicationName?: string;
}

/**
 * Cria (ou retorna do cache) um PrismaClient. Caching:
 *  - Node: `globalThis.__INOVA_PRISMA_CACHE__` sobrevive a hot-reload no tsx/dev.
 *  - Workers: cada binding tem seu proprio V8 isolate, entao o cache tambem
 *    e per-isolate (sem overlap entre tenants/bindings).
 * A chave do cache e a `connectionString` normalizada + um resumo das
 * `opts` relevantes, para que um createPrismaClient(cs) e um
 * createPrismaClient(cs, { max: 20 }) retornem instancias diferentes se o
 * operador quiser mudar o tuning em tempo de execucao.
 */
type CacheKey = string;
type CacheMap = Map<CacheKey, PrismaClient>;

function cacheMap(): CacheMap {
  const g = globalThis as unknown as { __INOVA_PRISMA_CACHE__?: CacheMap };
  if (!g.__INOVA_PRISMA_CACHE__) {
    g.__INOVA_PRISMA_CACHE__ = new Map();
  }
  return g.__INOVA_PRISMA_CACHE__;
}

function cacheKey(connectionString: string, opts: PoolTuning | undefined): CacheKey {
  const normalized = JSON.stringify({
    cs: connectionString,
    max: opts?.max ?? 10,
    st: opts?.statementTimeoutMs ?? 30_000,
    ssl: opts?.ssl ?? (process.env.NODE_ENV === "production" ? "require" : false),
    app: opts?.applicationName ?? "inova",
  });
  return normalized;
}

export function createPrismaClient(
  connectionString: string,
  opts?: PoolTuning,
): PrismaClient {
  const cache = cacheMap();
  const key = cacheKey(connectionString, opts);
  const cached = cache.get(key);
  if (cached) return cached;

  const max = opts?.max ?? 10;
  const statementTimeoutMs = opts?.statementTimeoutMs ?? 30_000;
  const ssl = opts?.ssl ?? (process.env.NODE_ENV === "production" ? "require" : false);
  const applicationName = opts?.applicationName ?? "inova";

  const pool = new Pool({
    connectionString,
    max,
    statement_timeout: statementTimeoutMs,
    ssl: ssl === "require" ? { rejectUnauthorized: true } : false,
    application_name: applicationName,
  });
  const adapter = new PrismaPg(pool);
  const client = new PrismaClient({ adapter, log: ["error"] });
  cache.set(key, client);
  return client;
}

/**
 * Fecha e remove do cache um PrismaClient. Util para shutdown gracioso de
 * testes (vitest/jest) e scripts que nao sao workers. Em workers, o isolate
 * e descartado pelo runtime; nao chame manualmente.
 */
export async function disconnectPrismaClient(
  connectionString: string,
  opts?: PoolTuning,
): Promise<void> {
  const cache = cacheMap();
  const key = cacheKey(connectionString, opts);
  const client = cache.get(key);
  if (!client) return;
  await client.$disconnect();
  cache.delete(key);
}

export type TenantContext = {
  tenantId: string;
  branchId?: string;
  correlationId: string;
  userId?: string;
};

export function assertTenantContext(ctx: Partial<TenantContext>): asserts ctx is TenantContext {
  if (!ctx.tenantId || !ctx.correlationId) {
    throw new Error("Missing required tenant context: tenantId and correlationId");
  }
}
