import { z } from "zod";

/**
 * Schemas de /api/auth.
 *
 * Match EXATO dos campos consumidos hoje em `src/routes/auth.ts`:
 * - `LoginBody`: `{ email, password, totp? }`.
 * - `RefreshBody`/`LogoutBody`: `{ refreshToken }` (opcional em logout).
 * - `MfaVerifyBody`: `{ totp }` (o e-mail vem do JWT de enrolamento, NUNCA do body — ver C4).
 *
 * `MfaSetupBody` não existe de fato: o handler não lê body, só o JWT de
 * enrolamento. Exportamos um `EmptyBody` para marcar isso explicitamente.
 */

export const LoginBody = z.object({
  email: z.string().email("email inválido").max(254),
  password: z.string().min(1, "password é obrigatório").max(256),
  totp: z
    .string()
    .regex(/^\d{6}$/u, "totp deve ter 6 dígitos")
    .optional(),
});
export type LoginInput = z.infer<typeof LoginBody>;

export const RefreshBody = z.object({
  refreshToken: z.string().min(1, "refreshToken é obrigatório"),
});
export type RefreshInput = z.infer<typeof RefreshBody>;

// Logout aceita body vazio (idempotente: se não houver token, ainda retorna ok).
export const LogoutBody = z.object({
  refreshToken: z.string().min(1).optional(),
});
export type LogoutInput = z.infer<typeof LogoutBody>;

export const MfaVerifyBody = z.object({
  totp: z.string().regex(/^\d{6}$/u, "totp deve ter 6 dígitos"),
});
export type MfaVerifyInput = z.infer<typeof MfaVerifyBody>;

/** /auth/mfa/setup: o handler não lê body — mantido para documentação. */
export const EmptyBody = z.object({}).passthrough();
