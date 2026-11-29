import { z } from "zod";

/**
 * Schemas de /api/dre.
 *
 * - `CostCenterCreate`: POST /dre/cost-centers consome `{ name, code }`.
 *   O handler atual retorna 409 em conflito — isso continua nas stores.
 * - `DreQuery`: GET /dre?period=YYYY-MM. Documentado como schema mas a
 *   rota continua filtrando com regex local (não quebrar o 200 silencioso
 *   quando `period` vem malformado). Exportado para uso futuro.
 */

export const CostCenterCreate = z.object({
  name: z.string().min(1, "name é obrigatório").max(120),
  code: z
    .string()
    .min(1, "code é obrigatório")
    .max(32)
    .regex(/^[A-Za-z0-9._-]+$/u, "code aceita apenas letras, dígitos, '.', '_' e '-'"),
});
export type CostCenterCreateInput = z.infer<typeof CostCenterCreate>;

export const DreQuery = z.object({
  period: z
    .string()
    .regex(/^\d{4}-\d{2}$/u, "period deve ter o formato YYYY-MM")
    .optional(),
});
export type DreQueryInput = z.infer<typeof DreQuery>;
