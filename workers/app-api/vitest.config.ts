import { defineWorkersConfig } from "@cloudflare/vitest-pool-workers/config";

export default defineWorkersConfig({
  test: {
    setupFiles: ["./vitest.setup.ts"],
    poolOptions: {
      workers: {
        wrangler: { configPath: "./wrangler.jsonc" },
      },
    },
    coverage: {
      provider: "v8",
      // lcovonly: relatório consumido pelo SonarCloud (sonar.javascript.lcov.reportPaths).
      // text: resumo no log do CI.
      reporter: ["text", "lcovonly"],
      reportsDirectory: "./coverage",
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.test.ts", "src/dev-node.ts", "src/local-env.ts"],
    },
  },
});
