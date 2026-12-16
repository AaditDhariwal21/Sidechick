// How Heartbreakers did, and what held back the ones who fell short.

import { GAME_CONFIG } from "@sidechick/shared";
import { victimTargetFor } from "../engine/rules.js";
import type { GameState } from "../engine/state.js";

/**
 * few_links: linked with fewer different players than the target, so it could
 * not be reached however the links ended. Otherwise, whichever spoiled more of
 * the links: low_meter (ended below the heartbreak line) or no_time (still
 * standing after the last round, also used for a tie).
 */
export type Shortfall = "few_links" | "low_meter" | "no_time";

export interface HeartbreakerStats {
  players: number;
  victims: number;
  /** `byVictims[n]` is how many Heartbreakers finished with n victims. */
  byVictims: number[];
  shortfalls: Record<Shortfall, number>;
  /** Different players linked with. */
  links: number;
  /** Links to non-victims that ended below the line, or never ended. */
  endedLow: number;
  standing: number;
  proposalsSent: number;
  proposalsAccepted: number;
}

export const emptyStats = (): HeartbreakerStats => ({
  players: 0,
  victims: 0,
  byVictims: [],
  shortfalls: { few_links: 0, low_meter: 0, no_time: 0 },
  links: 0,
  endedLow: 0,
  standing: 0,
  proposalsSent: 0,
  proposalsAccepted: 0,
});

/** Adds one finished game to `stats`. */
export function tallyHeartbreakers(stats: HeartbreakerStats, state: GameState): void {
  const target = victimTargetFor(state.players.length);

  for (const { id, role, active, victims } of state.players) {
    if (role !== "heartbreaker" || !active) continue;
    const links = Object.values(state.relationships).filter(
      (r) => r.everLinked && (r.a === id || r.b === id),
    );
    const wasted = links.filter((r) => !victims.includes(r.a === id ? r.b : r.a));
    const standing = wasted.filter((r) => r.linked).length;
    const endedLow = wasted.length - standing;
    const proposals = state.cards.flat().filter((c) => c.from === id && c.card.kind === "proposal");

    stats.players += 1;
    stats.victims += victims.length;
    stats.byVictims[victims.length] = (stats.byVictims[victims.length] ?? 0) + 1;
    stats.links += links.length;
    stats.endedLow += endedLow;
    stats.standing += standing;
    stats.proposalsSent += proposals.length;
    stats.proposalsAccepted += proposals.filter((c) => c.outcome === "accepted").length;

    if (victims.length >= target) continue;
    const reason: Shortfall =
      links.length < target ? "few_links" : endedLow > standing ? "low_meter" : "no_time";
    stats.shortfalls[reason] += 1;
  }
}

export function formatStats(playerCount: number, stats: HeartbreakerStats): string {
  const share = (count: number, of: number) =>
    of === 0 ? "-" : `${((100 * count) / of).toFixed(1)}%`;
  const each = (total: number) => (stats.players === 0 ? "-" : (total / stats.players).toFixed(2));

  // A row for every possible count up to the highest target, even if empty.
  const highest = Math.max(...GAME_CONFIG.victimTargets.map((band) => band.target));
  const counts = Array.from(
    { length: Math.max(highest + 1, stats.byVictims.length) },
    (_, n) => `${n}: ${share(stats.byVictims[n] ?? 0, stats.players)}`,
  );
  const { few_links, low_meter, no_time } = stats.shortfalls;
  const short = few_links + low_meter + no_time;

  return [
    `${playerCount} players: ${each(stats.victims)} victims on average (target ${victimTargetFor(playerCount)})`,
    `  victims   ${counts.join("  ")}`,
    `  short     ${short} of ${stats.players}. too few links ${share(few_links, short)}, meter too low ${share(low_meter, short)}, out of rounds ${share(no_time, short)}`,
    `  each      links ${each(stats.links)}, ended low ${each(stats.endedLow)}, still standing ${each(stats.standing)}, proposals accepted ${each(stats.proposalsAccepted)} of ${each(stats.proposalsSent)}`,
  ].join("\n");
}
