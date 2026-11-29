import { z } from "zod";
import { EntityId } from "./common";

/**
 * Schemas de /api/charges e do webhook /webhook/psp.
 *
 * - `ChargeCreate`: emissão de boleto/PIX a partir de um recebível aberto.
 *   Match do que `src/routes/charges.ts` consome hoje:
 *   `{ receivableId: string; method: "boleto" | "pix" }`.
 * - `PspWebhookPayload`: payload do PSP (Asaas e stubs). O handler só
 *   observa `event`, `providerId` e `externalReference`; mantemos
 *   strict=false (passthrough) para não quebrar com campos extras do PSP.
 */

export const ChargeCreate = z.object({
  receivableId: EntityId,
  method: z.enum(["boleto", "pix"], {
    errorMap: () => ({ message: "method deve ser 'boleto' ou 'pix'" }),
  }),
});
export type ChargeCreateInput = z.infer<typeof ChargeCreate>;

export const PspWebhookPayload = z
  .object({
    event: z.string().min(1).optional(),
    providerId: z.string().min(1).optional(),
    externalReference: z.string().min(1).optional(),
  })
  .passthrough();
export type PspWebhookInput = z.infer<typeof PspWebhookPayload>;
