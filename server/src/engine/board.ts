import type { BoardChange, PlayerId } from "@sidechick/shared";
import { pairKey } from "./lookups.js";
import type { GameState, PlayerState } from "./state.js";

/** Alphabetical order, with a fixed locale so every machine agrees. */
export const byName = (x: PlayerState, y: PlayerState) => x.name.localeCompare(y.name, "en");

/**
 * A player's board row for the current round, in full: largest absolute change
 * first, then higher meter, then the other player's name.
 */
export function getBoardRow(state: GameState, playerId: PlayerId): BoardChange[] {
  const entries: { line: BoardChange; other: PlayerState }[] = [];

  for (const other of state.players) {
    if (other.id === playerId) continue;
    const shared = state.relationships[pairKey(playerId, other.id)];
    if (!shared || shared.net === 0) continue;
    entries.push({ line: { playerId: other.id, change: shared.net, meter: shared.meter }, other });
  }

  return entries
    .sort(
      (x, y) =>
        Math.abs(y.line.change) - Math.abs(x.line.change) ||
        y.line.meter - x.line.meter ||
        byName(x.other, y.other),
    )
    .map((entry) => entry.line);
}
