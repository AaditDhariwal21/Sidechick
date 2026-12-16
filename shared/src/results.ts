// Verdicts and the final reveal, as codes and player IDs. The client writes the words.

import type { PlayerId } from "./types.js";

export type PlayerPair = [PlayerId, PlayerId];

export interface MeterEntry {
  players: PlayerPair;
  meter: number;
}

/** A Committed player the Sidechick is linked with, and that player's true partner. */
export interface Hooked {
  playerId: PlayerId;
  partnerId: PlayerId;
}

/**
 * only_partner wins. partner_left takes priority over everything. others_only:
 * linked, but not to the true partner. split_up and never_linked: no links at all.
 */
export type CommittedReason =
  | "only_partner"
  | "partner_plus_others"
  | "others_only"
  | "split_up"
  | "never_linked"
  | "partner_left";

export type Verdict =
  | {
      playerId: PlayerId;
      role: "committed";
      won: boolean;
      reason: CommittedReason;
      partnerId: PlayerId;
      /** Links at the end with anyone but the true partner. */
      otherLinks: PlayerId[];
    }
  | {
      playerId: PlayerId;
      role: "sidechick";
      won: boolean;
      reason: "hooked" | "hooked_nobody";
      hooked: Hooked[];
    }
  | {
      playerId: PlayerId;
      role: "heartbreaker";
      won: boolean;
      reason: "reached_target" | "below_target";
      victims: PlayerId[];
      target: number;
    };

export type PairStatus = "together" | "split_up" | "never_linked" | "left_game";

export interface RevealData {
  /** Everyone to be marked "left the game". */
  leftPlayerIds: PlayerId[];
  /** Section 1, shown in this order. */
  roles: {
    truePairs: PlayerPair[];
    sidechicks: PlayerId[];
    heartbreakers: PlayerId[];
  };
  /** Section 2. */
  pairChecks: { players: PlayerPair; status: PairStatus }[];
  /** Section 3. `won` is null for a player who left. */
  sidechickResults: { playerId: PlayerId; won: boolean | null; hooked: Hooked[] }[];
  /** Section 4. `victims` are in the order earned. `won` is null if they left. */
  heartbreakerResults: {
    playerId: PlayerId;
    won: boolean | null;
    victims: PlayerId[];
    target: number;
    linksStanding: PlayerId[];
  }[];
  finalMap: { meters: MeterEntry[]; links: PlayerPair[] };
  /** One per player still in the game. */
  verdicts: Verdict[];
}

export type RevealStep = 1 | 2 | 3 | 4 | 5;

/** The part of the reveal the host has reached. Later parts are null. */
export interface RevealView {
  step: RevealStep;
  leftPlayerIds: PlayerId[];
  /** Step 1. */
  roles: RevealData["roles"];
  /** Step 2. */
  pairChecks: RevealData["pairChecks"] | null;
  /** Step 3. */
  sidechickResults: RevealData["sidechickResults"] | null;
  /** Step 4. */
  heartbreakerResults: RevealData["heartbreakerResults"] | null;
  /** Step 5. `verdict` is your own only. */
  personal: { verdict: Verdict | null; finalMap: RevealData["finalMap"] } | null;
}
