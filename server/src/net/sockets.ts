// Connects phones to rooms. Checks each message, finds the sender's seat and
// passes it on. Makes no game decisions.

import { randomBytes, randomInt, randomUUID } from "node:crypto";
import type { Server as HttpServer } from "node:http";
import { ROOM_CONFIG, ROOM_TIMINGS, type AnyErrorCode, type ClientToServerEvents, type PlayerId, type Reply, type RequestName, type Requests, type RoomTimings, type Seat, type ServerToClientEvents } from "@sidechick/shared";
import { Server, type Socket } from "socket.io";
import { systemClock, type Clock } from "../rooms/clock.js";
import { RoomRegistry } from "../rooms/registry.js";
import type { Outcome, Room } from "../rooms/room.js";
import { MESSAGES } from "./messages.js";
import { MESSAGE_LIMIT, messageBucket, type RateLimit } from "./rateLimit.js";

export interface SocketOptions {
  timings?: RoomTimings;
  clock?: Clock;
  /** Lets hosts add bots. For development only, so off unless asked for. */
  botsEnabled?: boolean;
  /** How many messages a connection may send. */
  rateLimit?: RateLimit;
  /** Where game logs go. The server's output unless given. */
  log?: (line: string) => void;
}

/** A connection refused this many times in a row is closed. */
const MOST_REFUSED = 100;

interface SocketData {
  seat?: { room: Room; playerId: PlayerId } | undefined;
  /** True if the next message is within the rate limit. */
  allow: () => boolean;
  /** Messages refused in a row for coming too fast. */
  refused: number;
}

type Phone = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

type Answer<K extends RequestName> = (reply: Reply<Requests[K]["reply"]>) => void;

type Handlers = {
  [K in RequestName]: (phone: Phone, payload: Requests[K]["payload"], answer: Answer<K>) => void;
};

export interface SocketServer {
  registry: RoomRegistry;
  /** Closes every room and connection, and the HTTP server with them. */
  close(): Promise<void>;
}

export function attachSockets(http: HttpServer, options: SocketOptions = {}): SocketServer {
  const io = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(
    http,
    { maxHttpBufferSize: ROOM_CONFIG.maxMessageBytes, serveClient: false },
  );

  /** The one live connection of each seated player. */
  const phones = new Map<PlayerId, Phone>();

  const registry = new RoomRegistry({
    clock: options.clock ?? systemClock,
    timings: options.timings ?? ROOM_TIMINGS,
    random: () => randomInt(2 ** 32) / 2 ** 32,
    botsEnabled: options.botsEnabled ?? false,
    log: options.log ?? ((line) => console.log(line)),
    newId: randomUUID,
    newToken: () => randomBytes(24).toString("base64url"),
    emit: {
      state: (playerId, view) => void phones.get(playerId)?.emit("room:state", view),
      seatClosed: (playerId, reason) => {
        const phone = phones.get(playerId);
        if (!phone) return;
        unseat(phone);
        phone.emit("seat:closed", { reason });
      },
    },
  });

  function unseat(phone: Phone): void {
    const { seat } = phone.data;
    if (seat && phones.get(seat.playerId) === phone) phones.delete(seat.playerId);
    phone.data.seat = undefined;
  }

  /** Gives this phone the seat. Any older connection to it is told and dropped. */
  function sit(phone: Phone, room: Room, seat: Seat, answer: (reply: Reply<Seat>) => void): void {
    const older = phones.get(seat.playerId);
    if (older) {
      unseat(older);
      older.emit("seat:closed", { reason: "replaced" });
      older.disconnect(true);
    }
    phones.set(seat.playerId, phone);
    phone.data.seat = { room, playerId: seat.playerId };
    answer({ ok: true, data: seat });
    room.connect(seat.playerId);
  }

  /** For actions by someone who has a seat. */
  function act(
    phone: Phone,
    answer: (reply: Reply<null>) => void,
    action: (room: Room, playerId: PlayerId) => Outcome,
  ): void {
    const { seat } = phone.data;
    const error = seat ? action(seat.room, seat.playerId) : "not_in_room";
    answer(error ? { ok: false, error } : { ok: true, data: null });
  }

  const refuse = (error: AnyErrorCode) => ({ ok: false, error }) as const;

  const handlers: Handlers = {
    "room:create": (phone, profile, answer) => {
      if (phone.data.seat) return answer(refuse("already_in_room"));
      const room = registry.create();
      const result = room.join(profile);
      if ("error" in result) {
        registry.discard(room);
        return answer(refuse(result.error));
      }
      sit(phone, room, result.seat, answer);
    },
    "room:check": (_phone, { code }, answer) => {
      const room = registry.find(code);
      const error = room ? room.joinError() : "room_not_found";
      answer(error ? refuse(error) : { ok: true, data: null });
    },
    "room:join": (phone, { code, token, ...profile }, answer) => {
      if (phone.data.seat) return answer(refuse("already_in_room"));
      const room = registry.find(code);
      if (!room) return answer(refuse("room_not_found"));
      const result = room.join(profile, token);
      if ("error" in result) return answer(refuse(result.error));
      sit(phone, room, result.seat, answer);
    },
    "room:rejoin": (phone, { code, token }, answer) => {
      if (phone.data.seat) return answer(refuse("already_in_room"));
      const room = registry.find(code);
      if (!room) return answer(refuse("room_not_found"));
      const result = room.rejoin(token);
      if ("error" in result) return answer(refuse(result.error));
      sit(phone, room, result.seat, answer);
    },
    "room:leave": (phone, _payload, answer) => {
      const { seat } = phone.data;
      if (!seat) return answer(refuse("not_in_room"));
      unseat(phone);
      seat.room.leave(seat.playerId);
      answer({ ok: true, data: null });
    },
    "lobby:start": (phone, _payload, answer) => act(phone, answer, (room, id) => room.start(id)),
    "lobby:addBots": (phone, { count }, answer) =>
      act(phone, answer, (room, id) => room.addBots(id, count)),
    "game:send": (phone, { to, card }, answer) =>
      act(phone, answer, (room, id) => room.send(id, to, card)),
    "game:answer": (phone, { from, accept }, answer) =>
      act(phone, answer, (room, id) => room.answer(id, from, accept)),
    "game:ready": (phone, { ready }, answer) =>
      act(phone, answer, (room, id) => room.setReady(id, ready)),
    "game:end": (phone, _payload, answer) => act(phone, answer, (room, id) => room.endGame(id)),
    "reveal:next": (phone, { step }, answer) =>
      act(phone, answer, (room, id) => room.revealNext(id, step)),
    "room:playAgain": (phone, _payload, answer) =>
      act(phone, answer, (room, id) => room.playAgain(id)),
  };

  /** Nothing a phone sends gets past here unchecked, or can throw past here. */
  function listen<K extends RequestName>(phone: Phone, name: K): void {
    const receive = (...args: unknown[]): void => {
      const last = args.at(-1);
      const answer: Answer<K> = typeof last === "function" ? (reply) => void last(reply) : () => {};
      try {
        if (!phone.data.allow()) {
          phone.data.refused += 1;
          if (phone.data.refused >= MOST_REFUSED) phone.disconnect(true);
          return answer(refuse("too_many_messages"));
        }
        phone.data.refused = 0;
        const message = MESSAGES[name].safeParse(args[0]);
        if (!message.success) return answer(refuse("invalid_message"));
        handlers[name](phone, message.data, answer);
      } catch (error) {
        console.error(`Handling ${name} failed:`, error);
        answer(refuse("server_error"));
      }
    };
    // Registered untyped on purpose: what arrives is not to be trusted yet.
    (phone as Socket).on(name as string, receive);
  }

  io.on("connection", (phone) => {
    phone.data.allow = messageBucket(options.rateLimit ?? MESSAGE_LIMIT);
    phone.data.refused = 0;
    for (const name of Object.keys(MESSAGES) as RequestName[]) listen(phone, name);
    phone.on("disconnect", () => {
      const { seat } = phone.data;
      unseat(phone);
      seat?.room.disconnect(seat.playerId);
    });
  });

  return {
    registry,
    async close() {
      registry.closeAll();
      await io.close();
    },
  };
}
