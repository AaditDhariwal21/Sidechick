import type { Activity } from "./config.js";

export type PlayerId = string;

export type Role = "committed" | "sidechick" | "heartbreaker";

export type Phase = "send" | "accept" | "discussion" | "ended";

export type Card =
  | { kind: "activity"; activity: Activity }
  | { kind: "proposal" }
  | { kind: "breakup" };

/**
 * pending: not answered or not resolved yet. applied: a breakup that took
 * effect. void: the sender or the target left before the round was resolved.
 */
export type CardOutcome = "pending" | "accepted" | "rejected" | "applied" | "void";

export interface SentCard {
  round: number;
  from: PlayerId;
  to: PlayerId;
  card: Card;
  outcome: CardOutcome;
}

/** One line of a player's board row: what changed with one other player. */
export interface BoardChange {
  /** The other player. */
  playerId: PlayerId;
  /** Net meter change this round. Never 0. */
  change: number;
  /** The meter after the change. */
  meter: number;
}

/** How many players hold each role. Public, and fixed when the game starts. */
export type Composition = Record<Role, number>;

export type ErrorCode =
  | "invalid_player_count"
  | "invalid_player_id"
  | "invalid_name"
  | "duplicate_player_id"
  | "duplicate_name"
  | "invalid_action"
  | "wrong_phase"
  | "unknown_player"
  | "player_not_active"
  | "self_target"
  | "target_already_used"
  | "card_not_in_hand"
  | "card_already_used"
  | "cards_locked"
  | "already_linked"
  | "meter_below_link_line"
  | "not_linked"
  | "no_such_card"
  | "automatic_card"
  | "already_answered";
