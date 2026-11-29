import { z } from "zod";

/**
 * Schema de POST /api/assistant.
 *
 * O handler lê apenas `question: string` e limpa com `.trim()`. Impomos um
 * tamanho máximo defensivo para evitar prompts gigantes no LLM.
 */

export const AssistantQuery = z.object({
  question: z.string().min(1, "question é obrigatório").max(2000),
});
export type AssistantQueryInput = z.infer<typeof AssistantQuery>;
