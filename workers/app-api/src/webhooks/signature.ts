import { timingSafeEqual } from "@inova/auth";

/**
 * Verifica HMAC SHA-256 de um webhook. Retorna true se a assinatura bate;
 * false se faltar o header ou se a assinatura estiver errada. NUNCA lanca.
 *
 * Aceita a assinatura em base64 OU hex (common across providers).
 *
 * @param secret  — chave HMAC compartilhada com o provider.
 * @param body    — corpo RAW (string) da requisicao, antes de qualquer parse.
 * @param header  — valor do header que carrega a assinatura (ex.: req.header("X-Signature")).
 */
export async function verifyHmac(
  secret: string,
  body: string,
  header: string | undefined,
): Promise<boolean> {
  if (!header) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  const bytes = new Uint8Array(sig);
  const expectedBase64 = btoa(String.fromCharCode(...bytes));
  const expectedHex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return timingSafeEqual(header, expectedBase64) || timingSafeEqual(header, expectedHex);
}
