import { defineConfig } from "@playwright/test";

// Browser tests: npm run test:e2e. The style page's sample game, and real games
// with several players. They start their own servers, on ports of their own,
// even when `npm run dev` is already running.
const PORT = 5188;
const SERVER_PORT = 3188;

export default defineConfig({
  testDir: "e2e",
  // Kept out of the source tree, so nothing new needs ignoring.
  outputDir: "node_modules/.cache/playwright",
  reporter: "list",
  use: { baseURL: `http://localhost:${PORT}`, browserName: "chromium" },
  webServer: [
    {
      // The game server, with bots on so tests can fill a room.
      command: "npx tsx --conditions=@sidechick/source ../server/src/index.ts",
      url: `http://localhost:${SERVER_PORT}/health`,
      env: { PORT: String(SERVER_PORT), ENABLE_BOTS: "true" },
      reuseExistingServer: false,
    },
    {
      command: `npx vite --port ${PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${PORT}/style.html`,
      env: { SIDECHICK_SERVER_PORT: String(SERVER_PORT) },
      reuseExistingServer: false,
    },
  ],
});
