import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  plugins: [react()],
  envDir: fileURLToPath(new URL(".", import.meta.url)),
  server: {
    proxy: {
      "/api": `http://127.0.0.1:${process.env.ACCOUNTABLE_API_PORT || "8766"}`,
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test-setup.js"],
    include: ["src/**/*.test.{js,jsx}"],
  },
});
