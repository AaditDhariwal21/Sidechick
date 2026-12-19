// Room limits and timings. The rules of the game itself are in config.ts.

import { GAME_CONFIG } from "./config.js";

const SECOND = 1000;

/**
 * How many options each part of an avatar has. Choices count from 0. `color` is
 * the body, `backdrop` the booth's curtain behind it, and `details` the face
 * details: facial hair, blush, freckles, tattoos and a beauty mark.
 */
export const AVATAR_OPTIONS = {
  color: 10,
  backdrop: 8,
  hair: 10,
  eyes: 7,
  mouth: 7,
  details: 9,
} as const;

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
  /** "Round N" before each send phase. The send phase keeps its full length. */
  intro: number;
  send: number;
  accept: number;
  discussion: number;
  /**
   * Added to the start of the discussion, for the results screen: how each
   * card you sent did. The discussion's own time starts after it. (Named for
   * the short flip it replaced.)
   */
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
  roleReveal: 12 * SECOND,
  intro: 2.5 * SECOND,
  send: GAME_CONFIG.phaseSeconds.send * SECOND,
  accept: GAME_CONFIG.phaseSeconds.accept * SECOND,
  discussion: GAME_CONFIG.phaseSeconds.discussion * SECOND,
  flip: 6 * SECOND,
  finale: 3 * SECOND,
  grace: 500,
  hostAway: 20 * SECOND,
  emptyRoom: 5 * 60 * SECOND,
};
