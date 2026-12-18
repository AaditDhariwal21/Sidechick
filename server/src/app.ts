import { GAME_NAME } from "@sidechick/shared";
import express, { type Express } from "express";
import { securityHeaders } from "./headers.js";
import { serveClient } from "./static.js";

export interface AppOptions {
  /** The built client to serve, in production. In development Vite serves it. */
  clientDir?: string;
}

/** Builds the Express app without listening, so tests can use it. */
export function createApp(options: AppOptions = {}): Express {
  const app = express();
  app.disable("x-powered-by");
  // Hosts put an HTTPS proxy in front: trust its one hop, so req.secure and
  // req.ip describe the phone, not the proxy.
  app.set("trust proxy", 1);
  app.use(securityHeaders);

  app.get("/health", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json({ status: "ok", game: GAME_NAME });
  });

  if (options.clientDir) app.use(serveClient(options.clientDir));

  return app;
}
