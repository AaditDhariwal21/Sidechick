// What the player can do, and what happens when the server answers. It keeps
// the store and the phone's memory up to date. It never decides what the game
// does: the server does.

import { ROOM_CONFIG, type Profile, type Seat } from "@sidechick/shared";
import { clockOffset } from "../net/clock";
import type { Wire } from "../net/connection";
import type { Memory, SavedSeat } from "../net/storage";
import { errorMessage, SEAT_CLOSED, type ErrorCode } from "./messages";
import type { GameStore, Local } from "./store";

/** Null when it worked, or what went wrong. */
export type Result = ErrorCode | null;

export interface Session {
  /** Wires up the connection. Call once. */
  start(): void;
  go(local: Local): void;
  /** The name and look saved on this phone, if any. */
  savedProfile(): Profile | null;
  /** Checks a room code, then moves on to choosing a name and look. */
  checkCode(code: string): Promise<Result>;
  createRoom(profile: Profile): Promise<Result>;
  joinRoom(code: string, profile: Profile): Promise<Result>;
  /** After dropping out of a lobby: join it again as before. */
  rejoinLobby(): Promise<Result>;
  /** This seat was opened in another tab: take it back here. */
  playHere(): void;
  leave(): Promise<void>;
  startGame(): Promise<Result>;
  addBot(): Promise<Result>;
}

/** Upper case, without spaces. Null if it cannot be a room code. */
export function cleanCode(raw: string): string | null {
  const code = raw.replace(/\s+/g, "").toUpperCase();
  const { alphabet, length } = ROOM_CONFIG.code;
  return code.length === length && [...code].every((c) => alphabet.includes(c))
    ? code
    : null;
}

export function createSession(
  wire: Wire,
  store: GameStore,
  memory: Memory,
  now: () => number = Date.now,
): Session {
  const set = store.setState;

  function home(notice: string | null = null) {
    set({ view: null, local: { screen: "home" }, notice });
  }

  /** A seat was given: remember it, and the name and look that went with it. */
  function seated(seat: Seat, profile?: Profile) {
    if (profile) memory.saveProfile(profile);
    memory.saveSeat({ code: seat.code, token: seat.token, active: true });
    set({ notice: null });
  }

  async function rejoin(seat: SavedSeat) {
    const reply = await wire.ask("room:rejoin", {
      code: seat.code,
      token: seat.token,
    });
    if (reply.ok) return seated(reply.data);
    switch (reply.error) {
      case "seat_expired":
        // Dropped out of the lobby. Say so, and let them choose to go back.
        return set({
          view: null,
          local: { screen: "dropped", code: seat.code },
        });
      case "room_not_found":
        memory.deactivate();
        return home(SEAT_CLOSED.room_closed);
      case "out_of_game":
        memory.deactivate();
        return home(SEAT_CLOSED.out_of_game);
      case "no_connection":
      case "timeout":
      case "already_in_room":
        // Tried again on the next connection, or already back in.
        return;
      default:
        memory.deactivate();
        return home();
    }
  }

  async function join(code: string, profile: Profile): Promise<Result> {
    const saved = memory.seat();
    // The old token, so the room knows who this is: the host gets their
    // room back.
    const token = saved?.code === code ? saved.token : undefined;
    const reply = await wire.ask("room:join", { code, token, ...profile });
    if (!reply.ok) return reply.error;
    seated(reply.data, profile);
    return null;
  }

  return {
    start() {
      if (memory.seat()?.active) set({ local: { screen: "returning" } });
      wire.listen({
        connect() {
          set({ link: "online" });
          const seat = memory.seat();
          const { local } = store.getState();
          if (seat?.active && local.screen !== "elsewhere") void rejoin(seat);
        },
        disconnect() {
          set({ link: "offline" });
        },
        state(view) {
          set({ view, offset: clockOffset(view.serverNow, now()) });
        },
        seatClosed(reason) {
          if (reason === "replaced")
            return set({ view: null, local: { screen: "elsewhere" } });
          memory.deactivate();
          home(SEAT_CLOSED[reason]);
        },
      });
    },

    go(local) {
      set({ local, notice: null });
    },

    savedProfile: () => memory.profile(),

    async checkCode(raw) {
      const code = cleanCode(raw);
      if (!code) return "bad_code";
      const reply = await wire.ask("room:check", { code });
      if (!reply.ok) return reply.error;
      set({ local: { screen: "profile", code }, notice: null });
      return null;
    },

    async createRoom(profile) {
      const reply = await wire.ask("room:create", profile);
      if (!reply.ok) return reply.error;
      seated(reply.data, profile);
      return null;
    },

    joinRoom: join,

    async rejoinLobby() {
      const { local } = store.getState();
      if (local.screen !== "dropped") return null;
      const profile = memory.profile();
      if (!profile) {
        set({ local: { screen: "profile", code: local.code } });
        return null;
      }
      const error = await join(local.code, profile);
      if (error === "duplicate_name" || error === "invalid_name") {
        // Someone took the name meanwhile: choose another.
        set({
          local: {
            screen: "profile",
            code: local.code,
            error: errorMessage(error, { name: profile.name }),
          },
        });
        return null;
      }
      if (error && error !== "no_connection" && error !== "timeout") {
        memory.deactivate();
        home(errorMessage(error));
        return null;
      }
      return error;
    },

    playHere() {
      set({ local: { screen: "returning" } });
      wire.reconnect();
    },

    async leave() {
      // Even if the server cannot be told, this phone stops trying to return.
      // The token stays, so the room recognises this player if they come back.
      memory.deactivate();
      home();
      await wire.ask("room:leave", {});
    },

    async startGame() {
      const reply = await wire.ask("lobby:start", {});
      return reply.ok ? null : reply.error;
    },

    async addBot() {
      const reply = await wire.ask("lobby:addBots", { count: 1 });
      return reply.ok ? null : reply.error;
    },
  };
}
