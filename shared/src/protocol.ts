// Every message between a phone and the server.

import type { Avatar } from "./roomConfig.js";
import type { RevealData } from "./results.js";
import type { Card, ErrorCode, PlayerId } from "./types.js";
import type { PlayerView } from "./view.js";

export type RoomErrorCode =
  | "invalid_message"
  | "server_error"
  | "room_not_found"
  | "room_full"
  | "game_in_progress"
  /** The game is over, but the host has not reopened the room yet. */
  | "waiting_for_host"
  | "already_in_room"
  | "not_in_room"
  /** The token does not belong to any seat in this room. */
  | "invalid_token"
  /** You have no seat in the current game. Join again once the lobby reopens. */
  | "out_of_game"
  /** Your old seat is gone, but the lobby is open: join again. */
  | "seat_expired"
  | "host_only"
  | "not_enough_players"
  /** The reveal had already moved on, for example after a double tap. */
  | "stale_step"
  | "bots_disabled"
  /** This connection sent far more messages than playing ever needs. */
  | "too_many_messages";

export type AnyErrorCode = RoomErrorCode | ErrorCode;

export type Reply<T> = { ok: true; data: T } | { ok: false; error: AnyErrorCode };

/** Keep `token` secret and on this phone: it is the only way back to the seat. */
export interface Seat {
  code: string;
  playerId: PlayerId;
  token: string;
}

export interface Profile {
  name: string;
  avatar: Avatar;
}

/** Phone to server. Each one is answered with a Reply. */
export interface Requests {
  "room:create": { payload: Profile; reply: Seat };
  "room:check": { payload: { code: string }; reply: null };
  /** Pass the old token, if there is one, to be recognised as the same person. */
  "room:join": { payload: Profile & { code: string; token?: string | undefined }; reply: Seat };
  "room:rejoin": { payload: { code: string; token: string }; reply: Seat };
  "room:leave": { payload: Nothing; reply: null };
  "lobby:start": { payload: Nothing; reply: null };
  /** Host only, and only on a server with bots switched on. */
  "lobby:addBots": { payload: { count: number }; reply: null };
  "game:send": { payload: { to: PlayerId; card: Card }; reply: null };
  /** `from` is who sent the card: at most one per sender per round. */
  "game:answer": { payload: { from: PlayerId; accept: boolean }; reply: null };
  /** The "End discussion" button. False takes it back. */
  "game:ready": { payload: { ready: boolean }; reply: null };
  /** Host only: ends the game without the final reveal. */
  "game:end": { payload: Nothing; reply: null };
  /** Host only. `step` is the step being left, so a double tap cannot skip one. */
  "reveal:next": { payload: { step: number }; reply: null };
  "room:playAgain": { payload: Nothing; reply: null };
}

export type Nothing = Record<string, never>;

export type RequestName = keyof Requests;

export type ClientToServerEvents = {
  [K in RequestName]: (
    payload: Requests[K]["payload"],
    reply: (reply: Reply<Requests[K]["reply"]>) => void,
  ) => void;
};

/**
 * replaced: this seat was opened on another connection. out_of_game: the next
 * game started without you. room_closed: the room no longer exists.
 */
export type SeatClosedReason = "replaced" | "out_of_game" | "room_closed";

export interface ServerToClientEvents {
  /** Everything this phone may know, in full, after every change. */
  "room:state": (view: RoomView) => void;
  "seat:closed": (message: { reason: SeatClosedReason }) => void;
}

/**
 * intro: "Round N" before each send phase, with no input. finale: the themed
 * line between round 10 and the reveal. endedEarly: the host ended the game,
 * so only the roles are shown.
 */
export type GameStage =
  | "roleReveal"
  | "intro"
  | "send"
  | "accept"
  | "discussion"
  | "finale"
  | "reveal"
  | "endedEarly";

/**
 * countdown: still the lobby, about to start. There is no game yet, and it stops
 * if anyone comes or goes.
 */
export type Stage = "lobby" | "countdown" | GameStage;

/** Why the countdown stopped: someone came into the lobby, or someone left it. */
export type CountdownStopped = "joined" | "left";

/** Server times in milliseconds. Compare them with `serverNow`, not the phone's clock. */
export interface Timing {
  startedAt: number;
  endsAt: number;
  /** Discussion only: until when to show the results of the cards you sent. */
  flipEndsAt: number | null;
}

export interface ReadyCount {
  /** Out of `needed`, for "6/9 ready". Never says who. */
  ready: number;
  needed: number;
  /** Whether this phone has tapped "End discussion". */
  you: boolean;
}

export interface RoomPlayer {
  id: PlayerId;
  name: string;
  avatar: Avatar;
  connected: boolean;
  isBot: boolean;
}

export interface RoomView {
  code: string;
  stage: Stage;
  playerId: PlayerId;
  /** Null only while nobody connected could be the host. */
  hostId: PlayerId | null;
  /** In the lobby and countdown: who is there. Afterwards: everyone who started the game. */
  players: RoomPlayer[];
  serverNow: number;
  /** Null when nothing is being timed. */
  timing: Timing | null;
  /**
   * The reveal and End game: the server time at which the current section
   * started. Every phone animates it from there, so all play in sync and a phone
   * that returns joins at the right moment. Null otherwise.
   */
  sectionStartedAt: number | null;
  /** In the lobby, after a countdown that stopped. Cleared by the next Start. */
  countdownStopped: CountdownStopped | null;
  /** Discussion only. */
  ready: ReadyCount | null;
  /**
   * Your own view of the game, including the reveal. Null in the lobby, until
   * the role reveal, and after the host ended the game.
   */
  game: PlayerView | null;
  /** Everyone's role, after the host ended the game. */
  endedEarly: Pick<RevealData, "leftPlayerIds" | "roles"> | null;
  /** You tapped Play again and the host has not yet. */
  waitingForHost: boolean;
  /** Development only: whether the host may add bots. */
  botsAllowed: boolean;
}
