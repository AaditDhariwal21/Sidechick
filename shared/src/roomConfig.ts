// Room limits and timings. The rules of the game itself are in config.ts.

import { GAME_CONFIG } from "./config.js";

const SECOND = 1000;

/** How many options each part of an avatar has. Choices count from 0. */
export const AVATAR_OPTIONS = { color: 10, hair: 5, eyes: 5, mouth: 5, facialHair: 5 } as const;

export type Avatar = Record<keyof typeof AVATAR_OPTIONS, number>;

export const ROOM_CONFIG = {
  code: {
    /** No 0, O, 1 or I: they look alike. */
    alphabet: "ABCDEFGHJKLMNPQRSTUVWXYZ23456789",
    length: 4,
  },
  nameMaxLength: 12,
  /** Shown for `timings.finale` after round 10, before the reveal. */
  finaleLine: "No more secrets.",
  maxMessageBytes: 10_000,
  /** Bots act between these shares of a phase. */
  botActsBetween: { earliest: 0.05, latest: 0.9 },
} as const;

/** All in milliseconds. */
export interface RoomTimings {
  countdown: number;
  roleReveal: number;
  send: number;
  accept: number;
  discussion: number;
  /** Added to the start of the discussion, for the accepted/rejected flip. */
  flip: number;
  finale: number;
  /** Messages still count this long after a displayed deadline. */
  grace: number;
  /** How long a host may be gone during the reveal or results. */
  hostAway: number;
  /** How long a room with nobody connected is kept. */
  emptyRoom: number;
}

export const ROOM_TIMINGS: RoomTimings = {
  countdown: 5 * SECOND,
  roleReveal: 10 * SECOND,
  send: GAME_CONFIG.phaseSeconds.send * SECOND,
  accept: GAME_CONFIG.phaseSeconds.accept * SECOND,
  discussion: GAME_CONFIG.phaseSeconds.discussion * SECOND,
  flip: 3 * SECOND,
  finale: 3 * SECOND,
  grace: 500,
  hostAway: 20 * SECOND,
  emptyRoom: 5 * 60 * SECOND,
};
