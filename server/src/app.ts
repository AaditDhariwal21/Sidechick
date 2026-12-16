import { GAME_NAME } from "@sidechick/shared";
import express, { type Express } from "express";

/** Builds the Express app without listening, so tests can use it. */
export function createApp(): Express {
  const app = express();

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", game: GAME_NAME });
  });

  return app;
}
