// One line per finished game, for playtests: how it went, with nothing that
// could identify anyone. No names, player IDs, tokens or room codes.

import type { Role } from "@sidechick/shared";
import { computeReveal, type GameState } from "../engine/index.js";

export interface GameLog {
  type: "sidechick_game";
  /** "normal": round 10 and the reveal. "endedByHost": the host's End game. */
  ending: "normal" | "endedByHost";
  /** Everyone who started, bots included. */
  players: number;
  bots: number;
  /** Rounds whose cards were all answered. */
  roundsPlayed: number;
  /** Each finished discussion, in order, in whole seconds after the flip. */
  discussionSeconds: number[];
  /**
   * One entry per player, in no particular order. "left" for anyone who left;
   * after End game nobody wins or loses, so it is null.
   */
  results: { role: Role; result: "win" | "lose" | "left" | null }[];
  /** Victims each Heartbreaker had at the end, and the target. */
  heartbreakers: { victims: number; target: number }[];
}

export function gameLog(
  state: GameState,
  ending: GameLog["ending"],
  bots: number,
  discussionMs: readonly number[],
): GameLog {
  const reveal = computeReveal(state);
  const resultOf = (id: string): GameLog["results"][number]["result"] => {
    if (reveal.leftPlayerIds.includes(id)) return "left";
    if (ending === "endedByHost") return null;
    const verdict = reveal.verdicts.find((v) => v.playerId === id);
    return verdict ? (verdict.won ? "win" : "lose") : null;
  };
  const resolved = state.phase === "discussion" || state.phase === "ended";
  return {
    type: "sidechick_game",
    ending,
    players: state.players.length,
    bots,
    roundsPlayed: resolved ? state.round : state.round - 1,
    discussionSeconds: discussionMs.map((ms) => Math.max(0, Math.round(ms / 1000))),
    // Sorted by role, so the order says nothing about who joined when.
    results: state.players
      .map((p) => ({ role: p.role, result: resultOf(p.id) }))
      .sort((a, b) => a.role.localeCompare(b.role) || String(a.result).localeCompare(String(b.result))),
    heartbreakers: reveal.heartbreakerResults.map(({ victims, target }) => ({
      victims: victims.length,
      target,
    })),
  };
}
