import { z } from "zod";

/**
 * Schemas dos webhooks de integração (POST assinado por HMAC).
 *
 * Todos aceitam campos extras (passthrough): os provedores externos (Chatwoot,
 * n8n, serviço de OCR) podem adicionar campos sem nos quebrar. Só validamos
 * o que o handler efetivamente lê.
 */

export const ChatwootWebhookPayload = z
  .object({
    event: z.string().min(1),
    id: z.number().int(),
    conversation: z
      .object({ id: z.number().int() })
      .passthrough()
      .optional(),
    content: z.string().optional(),
    inbox: z
      .object({ channel_type: z.string() })
      .passthrough()
      .optional(),
  })
  .passthrough();
export type ChatwootWebhookInput = z.infer<typeof ChatwootWebhookPayload>;

export const N8nCallbackPayload = z.object({}).passthrough();
export type N8nCallbackInput = z.infer<typeof N8nCallbackPayload>;

export const OcrCallbackPayload = z
  .object({
    jobId: z.string().min(1),
    documentType: z.string().min(1),
    confidence: z.number().optional(),
  })
  .passthrough();
export type OcrCallbackInput = z.infer<typeof OcrCallbackPayload>;

/**
 * `IntegrationsConfigBody` está no catálogo do backlog, mas no estado atual
 * `src/routes/integrations.ts` NÃO expõe um endpoint de configuração — só
 * recebe webhooks. Mantido como stub para quando o endpoint for criado.
 */
export const IntegrationsConfigBody = z
  .object({
    provider: z.string().min(1),
    enabled: z.boolean(),
    config: z.record(z.unknown()).optional(),
  })
  .passthrough();
export type IntegrationsConfigInput = z.infer<typeof IntegrationsConfigBody>;
