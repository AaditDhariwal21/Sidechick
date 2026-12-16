import { createServer } from "node:http";
import { createApp } from "./app.js";
import { attachSockets } from "./net/sockets.js";

const port = Number(process.env.PORT ?? 3001);

const server = createServer(createApp());
// Development only. Anything but exactly "true" leaves bots off.
const botsEnabled = process.env.ENABLE_BOTS === "true";
attachSockets(server, { botsEnabled });

server.on("error", (error) => {
  throw error;
});
server.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
  if (botsEnabled) console.log("Bots are on: hosts can add them in the lobby.");
});
