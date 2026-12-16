import { defaultServerConditions } from "vite";
import { defineProject } from "vitest/config";

export default defineProject({
  // Resolve @sidechick/shared to its TypeScript source, so tests need no build.
  ssr: {
    resolve: {
      conditions: ["@sidechick/source", ...defaultServerConditions],
    },
  },
});
