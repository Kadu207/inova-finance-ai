import type { Context } from "hono";
import type { ZodError } from "zod";

/**
 * Envelope de erro de validação usado por TODAS as rotas de workers/app-api:
 *
 *   { error: { code: "validation", message: "...", details: [...] } }
 *
 * `details` é o array de `issues` do Zod, serializado em forma estável
 * (path = string "a.b.c"). O cliente pode destacar o campo exato que falhou.
 *
 * Retorna um Response Hono com status 400 — o chamador faz `return`.
 */
export function validationError(c: Context, error: ZodError) {
  const details = error.issues.map((issue) => ({
    path: issue.path.map(String).join("."),
    code: issue.code,
    message: issue.message,
  }));
  const message = details[0]?.message ?? "Corpo da requisição inválido";
  return c.json(
    {
      error: {
        code: "validation",
        message,
        details,
      },
    },
    400,
  );
}
