// npm run test:prod: builds everything, then starts the built server exactly as
// a host would (plain node, production) and checks it from the outside:
// the game page and its files, /health, rooms over a socket, nothing for
// development left switched on, and a clean stop on SIGTERM.
import { spawn } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { io } from "socket.io-client";

const failures = [];
function check(ok, what) {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
}

/** A port nothing else is using. */
const port = await new Promise((resolve) => {
  const probe = createServer().listen(0, () => {
    const { port } = probe.address();
    probe.close(() => resolve(port));
  });
});
const base = `http://localhost:${port}`;

// Development switches set on purpose, to check production ignores them.
const server = spawn(process.execPath, ["server/dist/index.js"], {
  env: { ...process.env, PORT: String(port), NODE_ENV: "production", ENABLE_BOTS: "true" },
  stdio: ["ignore", "pipe", "pipe"],
});
let output = "";
server.stdout.on("data", (chunk) => (output += chunk));
server.stderr.on("data", (chunk) => (output += chunk));
const exited = new Promise((resolve) => server.on("exit", (code, signal) => resolve({ code, signal })));

try {
  const started = Date.now();
  while (!output.includes(`running on port ${port}`)) {
    if (Date.now() - started > 15_000 || server.exitCode !== null)
      throw new Error(`The server did not start:\n${output}`);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  check(output.includes("ENABLE_BOTS is for development only"), "warns that ENABLE_BOTS is ignored");

  // The game page, its script and its styles.
  const page = await fetch(base + "/");
  const html = await page.text();
  check(page.status === 200 && html.includes('<div id="root">'), "serves the game page at /");
  check(page.headers.get("cache-control") === "no-cache", "the page is checked again on every visit");
  check(Boolean(page.headers.get("content-security-policy")), "the page has security headers");
  const files = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1]);
  check(files.some((file) => file.endsWith(".js")) && files.some((file) => file.endsWith(".css")), "the page names its script and styles");
  for (const file of files) {
    const response = await fetch(base + file);
    const size = (await response.arrayBuffer()).byteLength;
    // Files under 1 kB are not worth compressing.
    const compressed = response.headers.get("content-encoding") !== null || size <= 1024;
    check(
      response.status === 200 && response.headers.get("cache-control")?.includes("immutable") && compressed,
      `serves ${file}${size > 1024 ? " compressed" : ""}, kept for a year`,
    );
  }
  for (const path of ["/style.html", "/shots.html"])
    check((await fetch(base + path)).status === 404, `no ${path}`);

  // Nothing for development in the built client.
  const bundle = readdirSync("client/dist/assets")
    .filter((name) => name.endsWith(".js"))
    .map((name) => readFileSync(`client/dist/assets/${name}`, "utf8"))
    .join("\n");
  check(!bundle.includes("main player"), "no player tabs in the build");
  check(readdirSync("client/dist").every((name) => !name.endsWith(".html") || name === "index.html"), "no style page in the build");

  const health = await fetch(base + "/health");
  check(health.status === 200 && (await health.json()).status === "ok", "/health answers ok");

  // Two phones: one creates a room, the other joins it.
  const phone = () => {
    const socket = io(base, { reconnection: false, forceNew: true });
    return new Promise((resolve, reject) => {
      socket.on("connect", () => resolve(socket));
      socket.on("connect_error", reject);
    });
  };
  const avatar = { color: 0, backdrop: 0, hair: 0, eyes: 0, mouth: 0, details: 0 };
  const host = await phone();
  const created = await host.timeout(5000).emitWithAck("room:create", { name: "Ann", avatar });
  check(created.ok, "a phone creates a room");
  const guest = await phone();
  const joined = await guest.timeout(5000).emitWithAck("room:join", { name: "Bo", avatar, code: created.data?.code });
  check(joined.ok, "another phone joins it");
  const bots = await host.timeout(5000).emitWithAck("lobby:addBots", { count: 1 });
  check(!bots.ok && bots.error === "bots_disabled", "bots stay off, even with ENABLE_BOTS=true");
  host.disconnect();
  guest.disconnect();

  // A clean stop. Windows has no SIGTERM to catch: it ends the process at once.
  if (process.platform === "win32") {
    console.log("skip SIGTERM: Windows cannot send it. Hosts run Linux, where it is caught.");
    server.kill();
  } else {
    server.kill("SIGTERM");
    const { code } = await exited;
    check(code === 0 && output.includes("SIGTERM: closing"), "stops cleanly on SIGTERM");
  }
} catch (error) {
  failures.push(String(error));
  console.error(error);
} finally {
  if (server.exitCode === null) server.kill();
}

if (failures.length) {
  console.error(`\n${failures.length} check(s) failed.`);
  process.exit(1);
}
console.log("\nThe production build works.");
process.exit(0);
