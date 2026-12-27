import { defineConfig } from "vitest/config";

export default defineConfig({
  esbuild: { jsx: "automatic" },
  test: {
    environment: "jsdom",
    testTimeout: 20_000,
    include: ["tests/**/*.test.{ts,tsx}"],
  },
});
