// What one phone is allowed to see. The server builds it; nothing else is sent.

import type { Activity } from "./config.js";
import type { MeterEntry, RevealView } from "./results.js";
import type { BoardChange, Card, Composition, Phase, PlayerId, Role, SentCard } from "./types.js";

export interface BoardRow {
  playerId: PlayerId;
  /** All of this round's changes, already in display order. */
  changes: BoardChange[];
}

export interface InboxCard {
  from: PlayerId;
  card: Card;
  /** Null until you answer. */
  response: "accepted" | "rejected" | null;
  /** A mutual "You and me?": already accepted, and cannot be answered. */
  automatic: boolean;
}

/** Private to the player whose view this is. */
export interface SelfView {
  role: Role;
  /** Committed only. */
  favorites: { own: Activity; partner: Activity } | null;
  /** Committed only: your true partner is no longer in the game. */
  partnerLeft: boolean;
  /** Heartbreakers only. */
  victimProgress: { victims: PlayerId[]; target: number } | null;
  links: PlayerId[];
  hand: Activity[];
  /** What you have used up this round. */
  used: {
    activities: Activity[];
    targets: PlayerId[];
    proposal: boolean;
    breakup: boolean;
  };
}

export interface PlayerView {
  playerId: PlayerId;
  round: number;
  phase: Phase;
  composition: Composition;
  players: { id: PlayerId; name: string; active: boolean }[];
  /** Cumulative meters above 0. */
  meters: MeterEntry[];
  /**
   * This round's net changes, one row per active player in name order. Null
   * until the round is resolved.
   */
  board: BoardRow[] | null;
  self: SelfView;
  /**
   * Cards sent to you this round. Accept phase only. A breakup is listed too:
   * it needs no answer and takes effect when the round is resolved.
   */
  inbox: InboxCard[];
  /** Cards you sent, plus cards sent to you in rounds already resolved. */
  history: SentCard[];
  /**
   * What the reveal has reached. Null before it starts. Until its last step, the
   * rest of this view stays as it was before the last round was resolved.
   */
  reveal: RevealView | null;
}
