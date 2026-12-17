// The one connection to the server. It is created outside React, once, and the
// rest of the app talks to it through `Wire`, so tests can stand in for it.

import type {
  ClientToServerEvents,
  Reply,
  RequestName,
  Requests,
  RoomView,
  SeatClosedReason,
  ServerToClientEvents,
} from "@sidechick/shared";
import { io, type Socket } from "socket.io-client";
import type { ClientErrorCode } from "../state/messages";

export type Answer<K extends RequestName> =
  Reply<Requests[K]["reply"]> | { ok: false; error: ClientErrorCode };

export interface WireEvents {
  connect(): void;
  disconnect(): void;
  state(view: RoomView): void;
  seatClosed(reason: SeatClosedReason): void;
}

export interface Wire {
  ask<K extends RequestName>(
    name: K,
    payload: Requests[K]["payload"],
  ): Promise<Answer<K>>;
  listen(events: WireEvents): void;
  /** Connects again after the server closed this connection. */
  reconnect(): void;
}

/** How long to wait for any answer. */
const PATIENCE = 8000;

/** Opens the connection to the server that served this page. */
export function connect(): Wire {
  const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io({
    autoConnect: false,
    reconnectionDelay: 500,
    reconnectionDelayMax: 3000,
  });
  return {
    ask(name, payload) {
      const wasConnected = socket.connected;
      return new Promise((resolve) => {
        // Typed loosely here only: each request's payload and reply are tied
        // together by `Requests`.
        (socket.timeout(PATIENCE) as Socket).emit(
          name,
          payload,
          (error: Error | null, reply: Answer<typeof name>) =>
            resolve(
              error
                ? {
                    ok: false,
                    error: wasConnected ? "timeout" : "no_connection",
                  }
                : reply,
            ),
        );
      });
    },
    listen(events) {
      socket.on("connect", events.connect);
      socket.on("disconnect", events.disconnect);
      socket.on("room:state", events.state);
      socket.on("seat:closed", ({ reason }) => events.seatClosed(reason));
      socket.connect();
    },
    reconnect() {
      if (!socket.connected) socket.connect();
    },
  };
}
