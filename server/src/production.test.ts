// The server as it runs in production: it serves the built client, answers
// /health, and lets phones create and join rooms over the same origin.

import { once } from "node:events";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { GAME_NAME } from "@sidechick/shared";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { createApp } from "./app.js";
import { MESSAGE_LIMIT, messageBucket } from "./net/rateLimit.js";
import { attachSockets, type SocketServer } from "./net/sockets.js";
import { Phone } from "./net/testing.js";
import { profile } from "./rooms/testing.js";
import { serveClient } from "./static.js";

const INDEX = "<!doctype html><title>Sidechick</title><script type=module src=/assets/index-abc123.js></script>";
const SCRIPT = `console.log(${JSON.stringify("the game ".repeat(500))});`;
const FONT = Buffer.from("wOF2 not really a font, but compressed already ".repeat(40));

let dir: string;
let http: Server;
let sockets: SocketServer;
let url: string;
const phones: Phone[] = [];

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "sidechick-client-"));
  mkdirSync(join(dir, "assets"));
  writeFileSync(join(dir, "index.html"), INDEX);
  writeFileSync(join(dir, "assets", "index-abc123.js"), SCRIPT);
  writeFileSync(join(dir, "assets", "font-abc123.woff2"), FONT);

  http = createServer(createApp({ clientDir: dir }));
  sockets = attachSockets(http); // The real rate limit, bots off.
  http.listen(0, "127.0.0.1");
  await once(http, "listening");
  url = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
});

afterAll(async () => {
  for (const phone of phones) phone.socket.disconnect();
  await sockets.close();
  rmSync(dir, { recursive: true, force: true });
});

const get = (path: string, headers: Record<string, string> = {}) =>
  fetch(url + path, { headers: { "accept-encoding": "identity", ...headers } });

async function phone(): Promise<Phone> {
  const next = new Phone(url);
  phones.push(next);
  await once(next.socket as never, "connect");
  return next;
}

describe("the built client", () => {
  test("/ is index.html, checked again on every visit", async () => {
    const response = await get("/");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("no-cache");
    expect(await response.text()).toBe(INDEX);

    const again = await get("/", { "if-none-match": response.headers.get("etag")! });
    expect(again.status).toBe(304);
  });

  test("hashed files are kept for a year", async () => {
    const response = await get("/assets/index-abc123.js");
    expect(response.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(response.headers.get("content-type")).toBe("text/javascript; charset=utf-8");
    expect(await response.text()).toBe(SCRIPT);
  });

  test("text is compressed: Brotli if the browser takes it, else gzip", async () => {
    const raw = (response: Response) => response.arrayBuffer().then((body) => Buffer.from(body));
    // fetch would decompress on its own, so these go through plain HTTP.
    const fetchRaw = async (encoding: string) => {
      const { request } = await import("node:http");
      return new Promise<{ headers: Record<string, unknown>; body: Buffer }>((resolve, reject) => {
        request(url + "/assets/index-abc123.js", { headers: { "accept-encoding": encoding } }, (res) => {
          const chunks: Buffer[] = [];
          res.on("data", (chunk: Buffer) => chunks.push(chunk));
          res.on("end", () => resolve({ headers: res.headers, body: Buffer.concat(chunks) }));
        })
          .on("error", reject)
          .end();
      });
    };

    const br = await fetchRaw("gzip, deflate, br");
    expect(br.headers["content-encoding"]).toBe("br");
    expect(br.headers.vary).toBe("Accept-Encoding");
    expect(br.body.length).toBeLessThan(SCRIPT.length / 10);
    expect(brotliDecompressSync(br.body).toString()).toBe(SCRIPT);

    const gzip = await fetchRaw("gzip, br;q=0");
    expect(gzip.headers["content-encoding"]).toBe("gzip");
    expect(gunzipSync(gzip.body).toString()).toBe(SCRIPT);

    const plain = await get("/assets/index-abc123.js");
    expect(plain.headers.get("content-encoding")).toBeNull();
    expect((await raw(plain)).toString()).toBe(SCRIPT);
  });

  test("fonts are sent as they are: they are compressed already", async () => {
    const response = await get("/assets/font-abc123.woff2", { "accept-encoding": "br, gzip" });
    expect(response.headers.get("content-encoding")).toBeNull();
    expect(response.headers.get("content-type")).toBe("font/woff2");
  });

  test("anything else is not found", async () => {
    for (const path of ["/style.html", "/shots.html", "/src/main.tsx", "/../package.json"])
      expect((await get(path)).status).toBe(404);
  });

  test("security headers on every answer", async () => {
    for (const path of ["/", "/health", "/nothing-here"]) {
      const { headers } = await get(path);
      // Not found pages get Express's stricter default-src 'none' instead.
      expect(headers.get("content-security-policy")).toMatch(/default-src '(self|none)'/);
      expect(headers.get("x-content-type-options")).toBe("nosniff");
      expect(headers.get("x-frame-options")).toBe("DENY");
      expect(headers.get("referrer-policy")).toBe("no-referrer");
      if (path === "/") expect(headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
      expect(headers.get("x-powered-by")).toBeNull();
    }
  });

  test("behind an HTTPS proxy: the socket's own address is allowed, and HTTPS is required from then on", async () => {
    const plain = await get("/");
    expect(plain.headers.get("strict-transport-security")).toBeNull();

    const proxied = await get("/", { "x-forwarded-proto": "https" });
    expect(proxied.headers.get("strict-transport-security")).toBe("max-age=15552000");
    const host = new URL(url).host;
    expect(proxied.headers.get("content-security-policy")).toContain(`connect-src 'self' wss://${host} ws://${host}`);
  });

  test("a build with no index.html is refused at start-up", () => {
    const empty = mkdtempSync(join(tmpdir(), "sidechick-empty-"));
    try {
      expect(() => serveClient(empty)).toThrow("Run npm run build first");
    } finally {
      rmSync(empty, { recursive: true, force: true });
    }
  });
});

test("/health answers", async () => {
  const response = await get("/health");
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({ status: "ok", game: GAME_NAME });
});

test("a phone creates a room and another joins it, over the same address", async () => {
  const host = await phone();
  const { code } = await host.sit("room:create", profile("Ann"));
  const guest = await phone();
  await guest.sit("room:join", { ...profile("Bo"), code });
  await host.until((view) => view.players.length === 2);
  expect(host.view.players.map((player) => player.name)).toEqual(["Ann", "Bo"]);
  // Bots are off unless the server was started for development.
  expect(await host.ask("lobby:addBots", { count: 1 })).toEqual({ ok: false, error: "bots_disabled" });
});

describe("the message rate limit", () => {
  test("a connection flooding the server is slowed down, then closed", async () => {
    const flood = await phone();
    const replies = await Promise.all(
      Array.from({ length: MESSAGE_LIMIT.burst + 20 }, () => flood.ask("room:check", { code: "ZZZZ" })),
    );
    const slowed = replies.filter((reply) => !reply.ok && reply.error === "too_many_messages");
    expect(slowed.length).toBeGreaterThanOrEqual(15);
    expect(replies.slice(0, MESSAGE_LIMIT.burst).every((reply) => !reply.ok && reply.error === "room_not_found")).toBe(true);

    const closed = once(flood.socket as never, "disconnect");
    const raw = flood.socket as unknown as { emit(name: string, payload: unknown): void };
    for (let i = 0; i < 100; i++) raw.emit("room:check", { code: "ZZZZ" });
    await closed;
  });

  test("never reached by the fastest real play", () => {
    let time = 0;
    const allow = messageBucket(MESSAGE_LIMIT, () => time);
    // A whole round at a frantic pace: 14 cards sent and 14 answered, a tap
    // every 150 ms, then End discussion tapped and undone ten times.
    for (let tap = 0; tap < 48; tap++) {
      expect(allow()).toBe(true);
      time += 150;
    }
  });

  test("refills over time", () => {
    let time = 0;
    const allow = messageBucket({ burst: 2, perSecond: 1 }, () => time);
    expect([allow(), allow(), allow()]).toEqual([true, true, false]);
    time += 1000;
    expect([allow(), allow()]).toEqual([true, false]);
  });
});
