// vitest setupFile — roda uma vez por suite (test file), antes de qualquer
// import do suite. Centraliza a higienizacao de env que antes vivia espalhada
// pelos beforeEach de cada *.test.ts, e fixa o JWT_SECRET usado por `tokenFor()`
// de `@inova/testing` — assim `createLocalEnv()` e `verifyJwt()` compartilham
// o mesmo segredo.

// Scrub env que pode vazar de .env/shell e causar chamadas externas ou flake.
delete process.env.OPENROUTER_API_KEY;
delete process.env.DATABASE_URL;
// Chaves de PSP/NFSe (charges/invoices) — mesma motivacao.
delete process.env.ASAAS_API_KEY;
delete process.env.NFSE_API_KEY;

// JWT_SECRET deterministico — tem que casar com TEST_JWT_SECRET de @inova/testing.
process.env.JWT_SECRET = "test-secret-not-for-production";
