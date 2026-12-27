import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "kanban-dnd": fileURLToPath(new URL("./src/index.ts", import.meta.url)) } },
  esbuild: { jsx: "automatic" },
  test: {
    environment: "jsdom",
    testTimeout: 20_000,
    include: ["tests/**/*.test.{ts,tsx}"],
  },
});
