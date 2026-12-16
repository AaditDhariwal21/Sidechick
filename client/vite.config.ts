import react from "@vitejs/plugin-react";
import { defaultClientConditions } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // Resolve @sidechick/shared to its TypeScript source, so dev and tests need no build.
  resolve: {
    conditions: ["@sidechick/source", ...defaultClientConditions],
  },
  test: {
    environment: "jsdom",
  },
});
