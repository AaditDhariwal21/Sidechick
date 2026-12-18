import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { attachSockets } from "./net/sockets.js";
import { timingsFrom } from "./timings.js";

// `npm run dev` passes --dev. Without it this is production: the server serves
// the built client, and nothing made for testing can be switched on.
const dev = process.argv.includes("--dev");
const port = Number(process.env.PORT ?? 3001);
// The same place from src/ (development) and from dist/ (the build).
const clientDir = fileURLToPath(new URL("../../client/dist", import.meta.url));

// Development only. Anything but exactly "true" leaves bots off.
const botsEnabled = dev && process.env.ENABLE_BOTS === "true";
// Shorter phases, for browser tests. Unset, the game's real timings apply.
const timings = dev ? timingsFrom(process.env.SIDECHICK_TIMINGS) : undefined;
if (!dev) {
  for (const name of ["ENABLE_BOTS", "SIDECHICK_TIMINGS"])
    if (process.env[name]) console.warn(`${name} is for development only, so it is ignored.`);
}

let app;
try {
  app = createApp(dev ? {} : { clientDir });
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
const server = createServer(app);
const sockets = attachSockets(server, { botsEnabled, timings });

server.on("error", (error) => {
  throw error;
});
server.listen(port, () => {
  console.log(
    dev
      ? `Server listening on http://localhost:${port}`
      : `Sidechick is running on port ${port}.`,
  );
  if (botsEnabled) console.log("Bots are on: hosts can add them in the lobby.");
});

// Hosts send SIGTERM before a restart or redeploy. Every room lives in memory,
// so games in progress end here.
let closing = false;
function shutDown(signal: string): void {
  if (closing) return;
  closing = true;
  console.log(`${signal}: closing. Games in progress end.`);
  setTimeout(() => process.exit(1), 10_000).unref();
  sockets.close().then(
    () => process.exit(0),
    (error: unknown) => {
      console.error("Closing failed:", error);
      process.exit(1);
    },
  );
}
process.on("SIGTERM", () => shutDown("SIGTERM"));
process.on("SIGINT", () => shutDown("SIGINT"));
