export interface AuthUser {
  userId: string;
  email: string;
  tenantId: string;
  role: string;
  branchIds: string[];
}

/**
 * Escopo do token. Sem escopo (`undefined`) = token de sessão pleno. `mfa-enrollment`
 * = token restrito, emitido a admin/owner que ainda precisa habilitar o MFA obrigatório;
 * só é aceito por `/auth/mfa/setup` e `/auth/mfa/verify` (ver `verifyJwt`).
 */
export type JwtScope = "mfa-enrollment";
