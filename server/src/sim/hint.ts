// EXPERIMENT, simulator only: the "not your partner" hint. The live game, its
// rules and its config know nothing of it. runGame gives it only when asked.
//
// In rooms of HINT.minPlayers or more at the start, each active Committed
// player privately learns, at the start of round HINT.round, the name of one
// active player who is not their true partner. Nothing else.

import type { PlayerId } from "@sidechick/shared";
import { createRng } from "../engine/rng.js";
import type { GameState } from "../engine/state.js";

export const HINT = { minPlayers: 12, round: 5 } as const;

/** Mixed into the game's own random state, so drawing hints never changes the game's later draws. */
const HINT_SALT = 0x4b1d;

/** True for the state in which the hints are given: the start of the hint round. */
export const isHintMoment = (state: GameState): boolean =>
  state.round === HINT.round && state.phase === "send" && state.cards[HINT.round - 1]?.length === 0;

/**
 * Who each active Committed player is told about, from the game's seeded
 * randomness. Empty in rooms that are too small. A partner who has left still
 * leaves a hint for the one who stayed.
 */
export function chooseHints(state: GameState): Map<PlayerId, PlayerId> {
  const hints = new Map<PlayerId, PlayerId>();
  if (state.players.length < HINT.minPlayers) return hints;
  const rng = createRng((state.rngState ^ HINT_SALT) >>> 0);
  for (const player of state.players) {
    if (player.role !== "committed" || !player.active) continue;
    const choices = state.players.filter(
      (other) => other.active && other.id !== player.id && other.id !== player.partnerId,
    );
    const named = choices[rng.int(choices.length)];
    if (named) hints.set(player.id, named.id);
  }
  return hints;
}
