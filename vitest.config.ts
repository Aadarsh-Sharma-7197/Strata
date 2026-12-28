import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@strata/contracts": path.resolve(__dirname, "packages/contracts/src/index.ts"),
      "@strata/domain": path.resolve(__dirname, "packages/domain/src/index.ts"),
      "@strata/authz": path.resolve(__dirname, "packages/authz/src/index.ts"),
      "@strata/db": path.resolve(__dirname, "packages/db/src/index.ts"),
      "@strata/ai": path.resolve(__dirname, "packages/ai/src/index.ts"),
      "@strata/fixtures": path.resolve(__dirname, "packages/fixtures/src/index.ts"),
      "@strata/evals": path.resolve(__dirname, "packages/evals/src/index.ts"),
      "@strata/ui": path.resolve(__dirname, "packages/ui/src/index.ts"),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    include: [
      "packages/**/*.test.{ts,tsx}",
      "apps/**/*.test.{ts,tsx}",
      "tests/**/*.test.{ts,tsx}",
    ],
    exclude: ["node_modules", ".next", "tests/e2e/**"],
  },
});
