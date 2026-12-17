import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defaultClientConditions } from "vite";
import { configDefaults, defineConfig } from "vitest/config";

// The game server the dev server passes the connection on to.
const gameServer = `http://localhost:${process.env.SIDECHICK_SERVER_PORT ?? 3001}`;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Resolve @sidechick/shared to its TypeScript source, so dev and tests need no build.
  resolve: {
    conditions: ["@sidechick/source", ...defaultClientConditions],
  },
  server: {
    // Listen on the network too, so phones on the same Wi-Fi can play. Vite
    // prints the address to open on them.
    host: true,
    proxy: {
      "/socket.io": { target: gameServer, ws: true },
    },
  },
  test: {
    environment: "jsdom",
    // Without this Vitest empties CSS files, and the contrast test reads the theme.
    css: true,
    // e2e holds the Playwright browser tests: npm run test:e2e.
    exclude: [...configDefaults.exclude, "e2e/**"],
    // Run after the server's tests, not alongside them: their real-time game
    // timers are short, and the extra load made them miss phases.
    sequence: { groupOrder: 1 },
  },
});
