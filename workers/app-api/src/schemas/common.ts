import { z } from "zod";

/**
 * Blocos reutilizáveis de validação (Zod).
 *
 * Convenções do domínio financeiro Inova:
 * - **Money**: valor monetário em Reais serializado como string com 2 casas
 *   decimais (ex.: "1234.56"). Nunca usar `number` para dinheiro (perda de
 *   precisão). As stores já esperam string.
 * - **ISODate**: data ISO-8601 (YYYY-MM-DD ou timestamp). Validada só pelo
 *   parse do `Date`; as stores fazem o `toISOString()` quando necessário.
 * - **UUID**: id opaco emitido pelo servidor (crypto.randomUUID). Aceita
 *   formato UUID padrão (v4/v7) OU qualquer string não vazia para compat
 *   com ids antigos do seed (`user_demo_admin`, `branch_main`, etc.).
 * - **Pagination**: `{limit?, cursor?}` — ainda não aplicado em listas, mas
 *   definido aqui como ponto de extensão.
 */

export const Money = z
  .string()
  .regex(/^\d+\.\d{2}$/u, 'valor monetário deve ser string com 2 casas decimais (ex: "1234.56")');

export const ISODate = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), "data ISO-8601 inválida");

/**
 * Aceita UUID padrão ou slug/id estável (compat com seed e DOs). A rigor,
 * endurecer para `z.string().uuid()` quebra os ids determinísticos de demo.
 */
export const EntityId = z.string().min(1, "id obrigatório").max(128);

export const Pagination = z.object({
  limit: z.coerce.number().int().positive().max(200).optional(),
  cursor: z.string().min(1).max(512).optional(),
});

export type PaginationInput = z.infer<typeof Pagination>;
