import { z } from "zod";
import { Money, EntityId } from "./common";

/**
 * Schemas de /api/invoices (NFS-e) e do webhook do provedor.
 *
 * - `InvoiceCreate`: POST /invoices. Hoje o handler aceita emissão a partir
 *   de um recebível (`receivableId`) OU com valores avulsos
 *   (`amount` + `customerName`). Ambos têm `serviceDescription` obrigatório.
 *   Mantemos um schema permissivo e deixamos a store validar a combinação.
 * - `NfseWebhookPayload`: payload do provedor externo (PlugNotas/etc.).
 *   Permissivo (`passthrough`) para não quebrar o webhook quando o provedor
 *   adiciona campos — o handler ignora o que não conhece.
 */

export const InvoiceCreate = z.object({
  serviceDescription: z.string().min(1, "serviceDescription é obrigatório").max(500),
  receivableId: EntityId.optional(),
  amount: Money.optional(),
  customerName: z.string().min(1).max(200).optional(),
});
export type InvoiceCreateInput = z.infer<typeof InvoiceCreate>;

export const NfseWebhookPayload = z
  .object({
    providerId: z.string().min(1).optional(),
    externalReference: z.string().min(1).optional(),
    status: z.string().min(1).optional(),
    number: z.string().optional(),
    pdfUrl: z.string().url().optional(),
    xmlUrl: z.string().url().optional(),
  })
  .passthrough();
export type NfseWebhookInput = z.infer<typeof NfseWebhookPayload>;
