// Serves the built client in production. Every file is read and compressed
// once, at start-up: the whole client is a few hundred kilobytes, and it never
// changes while the server runs.

import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import type { RequestHandler } from "express";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};

/** Text compresses well. Fonts and pictures are compressed already. */
const COMPRESS = new Set([".html", ".js", ".css", ".json", ".svg", ".txt", ".webmanifest"]);

/** Vite names files in assets/ after their content, so they never change. */
const FOREVER = "public, max-age=31536000, immutable";
/** Anything else, index.html above all, is checked again on every visit. */
const CHECK_EACH_TIME = "no-cache";

interface Served {
  type: string;
  body: Buffer;
  br?: Buffer;
  gzip?: Buffer;
  etag: string;
  cacheControl: string;
}

function* filesIn(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* filesIn(path);
    else if (entry.isFile()) yield path;
  }
}

function load(dir: string): Map<string, Served> {
  const files = new Map<string, Served>();
  for (const path of filesIn(dir)) {
    const url = "/" + relative(dir, path).split(sep).join("/");
    const ext = extname(path).toLowerCase();
    const body = readFileSync(path);
    const served: Served = {
      type: TYPES[ext] ?? "application/octet-stream",
      body,
      etag: `"${createHash("sha256").update(body).digest("base64url").slice(0, 27)}"`,
      cacheControl: url.startsWith("/assets/") ? FOREVER : CHECK_EACH_TIME,
    };
    if (COMPRESS.has(ext) && body.length > 1024) {
      const br = brotliCompressSync(body, {
        params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: body.length },
      });
      const gzip = gzipSync(body, { level: 9 });
      if (br.length < body.length) served.br = br;
      if (gzip.length < body.length) served.gzip = gzip;
    }
    files.set(url, served);
  }
  return files;
}

/** Picks the smallest encoding the browser accepts. */
function encodingFor(header: string, file: Served): "br" | "gzip" | null {
  // "gzip, deflate, br;q=0.9": each name, with how much it is wanted (q).
  const accepted = new Map<string, number>();
  for (const part of header.toLowerCase().split(",")) {
    const [name = "", ...params] = part.split(";").map((piece) => piece.trim());
    const q = params.find((param) => param.startsWith("q="));
    if (name) accepted.set(name, q ? Number(q.slice(2)) : 1);
  }
  const wants = (name: string) => (accepted.get(name) ?? accepted.get("*") ?? 0) > 0;
  if (file.br && wants("br")) return "br";
  if (file.gzip && wants("gzip")) return "gzip";
  return null;
}

/** Serves the files in `dir`; "/" is index.html. Throws if there is no index.html. */
export function serveClient(dir: string): RequestHandler {
  const files = load(dir);
  if (!files.has("/index.html")) throw new Error(`No index.html in ${dir}. Run npm run build first.`);

  return (req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    const file = files.get(req.path === "/" ? "/index.html" : req.path);
    if (!file) return next();

    res.setHeader("Content-Type", file.type);
    res.setHeader("Cache-Control", file.cacheControl);
    res.setHeader("ETag", file.etag);
    if (file.br || file.gzip) res.setHeader("Vary", "Accept-Encoding");
    if (req.headers["if-none-match"] === file.etag) {
      res.status(304).end();
      return;
    }
    const encoding = encodingFor(req.headers["accept-encoding"] ?? "", file);
    const body = encoding === "br" ? file.br! : encoding === "gzip" ? file.gzip! : file.body;
    if (encoding) res.setHeader("Content-Encoding", encoding);
    res.setHeader("Content-Length", body.length);
    res.status(200);
    res.end(req.method === "HEAD" ? undefined : body);
  };
}
