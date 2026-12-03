import type { Hono } from "hono";
import { signJwt, type AuthUser } from "@inova/auth";

/**
 * JWT secret usado em todos os testes do monorepo. `vitest.setup.ts` dos workers
 * seta `process.env.JWT_SECRET` com este MESMO valor — assim `createLocalEnv()`
 * e `verifyJwt()` do app lado usam o mesmo segredo que o `tokenFor()` daqui.
 */
export const TEST_JWT_SECRET = "test-secret-not-for-production";

/**
 * Gera um JWT valido para o secret de teste. Preserva a assinatura usada
 * pelos testes atuais: `tokenFor(tenantId, role?)` — `role` default "finance".
 * Coloca sempre `branchIds: ["branch_main"]` (conforme fixtures existentes).
 */
export function tokenFor(tenantId: string, role: string = "finance"): Promise<string> {
  const user: AuthUser = {
    userId: `u-${tenantId}`,
    email: `a@${tenantId}.test`,
    tenantId,
    role,
    branchIds: ["branch_main"],
  };
  return signJwt(user, TEST_JWT_SECRET);
}

/**
 * Factory: retorna um `call(method, path, token, tenantId, body?)` amarrado
 * a um `app` (Hono) e `env` (Workers bindings) especificos. Preserva a
 * assinatura usada hoje nos testes; o unico ajuste nos call-sites e o
 * preambulo `const call = makeCall(app, env)`.
 *
 * Headers padroes: Content-Type JSON, X-Tenant-Id, X-Correlation-Id "t", e
 * Authorization quando ha token (token "" = request sem auth — usado para
 * cobrir 401).
 */
export function makeCall(app: Hono<any>, env: unknown) {
  return function call(
    method: string,
    path: string,
    token: string,
    tenantId: string,
    body?: unknown,
  ): Promise<Response> {
    return Promise.resolve(
      app.fetch(
        new Request(`http://localhost${path}`, {
          method,
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            "X-Tenant-Id": tenantId,
            "X-Correlation-Id": "t",
          },
          body: body ? JSON.stringify(body) : undefined,
        }),
        // Hono<any>.fetch assina o env como `any | {}`; o cast absorve a
        // variacao entre tipos `Env` locais de cada worker.
        env as Record<string, unknown>,
      ),
    );
  };
}

/**
 * Fixtures OFX compartilhadas entre reconciliation.test, reconciliation-us2
 * e reconciliation-us4. As tres sao mantidas distintas de proposito: o parser
 * (`parseOfx`) aceita OFX com e sem BANKMSGSRSV1/STMTTRNRS e com nomes curtos
 * ou longos, e os testes casam esses nomes com `supplierName`/`customerName`
 * de titulos semeados — unificar perderia cobertura e quebraria semantica.
 */
export const OFX_FIXTURES = {
  /** US1: BANKMSGSRSV1 + STMTTRNRS, nomes "Fornecedor A" / "Cliente B". */
  canonical: [
    "<OFX><BANKMSGSRSV1><STMTTRNRS><BANKTRANLIST>",
    "<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20260901<TRNAMT>-100.00<FITID>TX1<NAME>Fornecedor A</STMTTRN>",
    "<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20260901<TRNAMT>250.00<FITID>TX2<NAME>Cliente B</STMTTRN>",
    "</BANKTRANLIST></STMTTRNRS></BANKMSGSRSV1></OFX>",
  ].join("\n"),
  /** US2: forma curta (sem BANKMSGSRSV1/STMTTRNRS), nomes "F" / "C". */
  shortDebitAndCredit: [
    "<OFX><BANKTRANLIST>",
    "<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20260901<TRNAMT>-100.00<FITID>TX1<NAME>F</STMTTRN>",
    "<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20260901<TRNAMT>250.00<FITID>TX2<NAME>C</STMTTRN>",
    "</BANKTRANLIST></OFX>",
  ].join("\n"),
  /** US4: so debit (ambiguidade / suggest). */
  debitOnly: [
    "<OFX><BANKTRANLIST>",
    "<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20260901<TRNAMT>-100.00<FITID>TX1<NAME>F</STMTTRN>",
    "</BANKTRANLIST></OFX>",
  ].join("\n"),
} as const;
