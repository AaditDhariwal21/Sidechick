import { GAME_NAME } from "@sidechick/shared";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { expect, test } from "vitest";
import { createApp } from "./app.js";

test("GET /health returns ok and the game name", async () => {
  // Port 0 asks the OS for any free port.
  const server = createApp().listen(0, "127.0.0.1");
  await once(server, "listening");

  try {
    const { port } = server.address() as AddressInfo;
    const response = await fetch(`http://127.0.0.1:${port}/health`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok", game: GAME_NAME });
  } finally {
    server.close();
  }
});
