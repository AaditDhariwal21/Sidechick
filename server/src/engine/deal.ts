import { ACTIVITIES } from "@sidechick/shared";
import { handSizeFor } from "./rules.js";
import type { Rng } from "./rng.js";
import type { PlayerState } from "./state.js";

/**
 * A fresh hand for every active player, with no type twice in one hand.
 * `players.length` is the starting count, so hand sizes never change mid-game.
 */
export function dealHands(players: readonly PlayerState[], rng: Rng): PlayerState[] {
  return players.map((player) => ({
    ...player,
    hand: player.active
      ? rng.shuffle(ACTIVITIES).slice(0, handSizeFor(players.length, player.role))
      : [],
  }));
}
