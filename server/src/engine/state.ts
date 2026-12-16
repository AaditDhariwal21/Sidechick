// The full game state. It holds every secret, so it stays on the server: never
// move these types into shared/.

import type { Activity, ErrorCode, Phase, PlayerId, RevealData, Role, SentCard } from "@sidechick/shared";

export interface PlayerState {
  id: PlayerId;
  name: string;
  role: Role;
  /** False once the player has left the game. */
  active: boolean;
  /** True partner. Null for hostile roles. */
  partnerId: PlayerId | null;
  /** Own favorite. Null for hostile roles. */
  favorite: Activity | null;
  hand: Activity[];
  /** Heartbreakers only: distinct victims, in the order they were earned. */
  victims: PlayerId[];
}

/** What two players share. */
export interface Relationship {
  a: PlayerId;
  b: PlayerId;
  meter: number;
  linked: boolean;
  everLinked: boolean;
  /** Meter change in the current round, after clamping. */
  net: number;
}

export interface CardRecord extends SentCard {
  /** A mutual "You and me?": accepted without being answered. */
  automatic: boolean;
}

export interface GameState {
  rngState: number;
  round: number;
  phase: Phase;
  /** In the order given to createGame. The order says nothing about roles. */
  players: PlayerState[];
  /** Keyed by pairKey. A pair appears once its meter has moved. */
  relationships: Record<string, Relationship>;
  /** `cards[round - 1]` holds that round's cards, in the order sent. */
  cards: CardRecord[][];
  /** Computed once, when the game ends. */
  reveal: RevealData | null;
  /**
   * Set when the game ends: the state just before the last round was resolved.
   * Views come from it until the reveal is complete.
   */
  beforeResults?: GameState;
}

export type Result =
  | { ok: true; state: GameState }
  | { ok: false; error: ErrorCode };

export const ok = (state: GameState): Result => ({ ok: true, state });
export const fail = (error: ErrorCode): Result => ({ ok: false, error });
