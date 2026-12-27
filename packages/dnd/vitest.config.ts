import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "kanban-dnd": new URL("./src/index.ts", import.meta.url).pathname } },
  esbuild: { jsx: "automatic" },
  test: {
    environment: "jsdom",
    testTimeout: 20_000,
    include: ["tests/**/*.test.{ts,tsx}"],
  },
});
