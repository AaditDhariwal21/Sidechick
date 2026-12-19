import { defineConfig } from "@playwright/test";

// Browser tests: npm run test:e2e. The style page's sample game, and real games
// with several players. They start their own servers, on ports of their own,
// even when `npm run dev` is already running.
const PORT = 5188;
const SERVER_PORT = 3188;
/** A second pair with short phases, for whole games: see e2e/game.spec.ts. */
export const FAST_PORT = 5189;
const FAST_SERVER_PORT = 3189;
const FAST_TIMINGS = {
  countdown: 1000,
  roleReveal: 2000,
  send: 8000,
  accept: 8000,
  flip: 2000,
  discussion: 60_000,
  finale: 1500,
};

/**
 * A third pair with tiny phases, to reach the final reveal quickly: see
 * e2e/reveal.spec.ts. The reveal itself keeps its own timings. A host who is
 * gone is replaced after 3 s.
 */
export const REVEAL_PORT = 5190;
const REVEAL_SERVER_PORT = 3190;
const REVEAL_TIMINGS = {
  countdown: 300,
  roleReveal: 300,
  intro: 100,
  send: 1500,
  accept: 1500,
  flip: 300,
  discussion: 500,
  finale: 800,
  hostAway: 3000,
};

export default defineConfig({
  testDir: "e2e",
  // Kept out of the source tree, so nothing new needs ignoring.
  outputDir: "node_modules/.cache/playwright",
  reporter: "list",
  use: { baseURL: `http://localhost:${PORT}`, browserName: "chromium" },
  webServer: [
    {
      // The game server, with bots on so tests can fill a room.
      command: "npx tsx --conditions=@sidechick/source ../server/src/index.ts --dev",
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
    {
      command: "npx tsx --conditions=@sidechick/source ../server/src/index.ts --dev",
      url: `http://localhost:${FAST_SERVER_PORT}/health`,
      env: {
        PORT: String(FAST_SERVER_PORT),
        ENABLE_BOTS: "true",
        SIDECHICK_TIMINGS: JSON.stringify(FAST_TIMINGS),
      },
      reuseExistingServer: false,
    },
    {
      command: `npx vite --port ${FAST_PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${FAST_PORT}/style.html`,
      env: { SIDECHICK_SERVER_PORT: String(FAST_SERVER_PORT) },
      reuseExistingServer: false,
    },
    {
      command: "npx tsx --conditions=@sidechick/source ../server/src/index.ts --dev",
      url: `http://localhost:${REVEAL_SERVER_PORT}/health`,
      env: {
        PORT: String(REVEAL_SERVER_PORT),
        ENABLE_BOTS: "true",
        SIDECHICK_TIMINGS: JSON.stringify(REVEAL_TIMINGS),
      },
      reuseExistingServer: false,
    },
    {
      command: `npx vite --port ${REVEAL_PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${REVEAL_PORT}/style.html`,
      env: { SIDECHICK_SERVER_PORT: String(REVEAL_SERVER_PORT) },
      reuseExistingServer: false,
    },
  ],
});
