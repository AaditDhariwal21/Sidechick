import type { PlayerId } from "@sidechick/shared";
import { currentCards, findPlayer, withCurrentCards } from "./lookups.js";
import { fail, ok, type CardRecord, type GameState, type Result } from "./state.js";

export interface LeaveAction {
  type: "leave";
  playerId: PlayerId;
}

export function leaveGame(state: GameState, { playerId }: LeaveAction): Result {
  const leaver = findPlayer(state, playerId);
  if (!leaver) return fail("unknown_player");
  if (!leaver.active) return fail("player_not_active");
  // Allowed, but the result is already final, so nothing changes.
  if (state.phase === "ended") return ok(state);

  const players = state.players.map((player) =>
    player.id === playerId ? { ...player, active: false, hand: [] } : player,
  );
  // Links and meters vanish. This is not a breakup, so nobody gains a victim.
  // Victims already earned stay on the Heartbreaker's list.
  const relationships = Object.fromEntries(
    Object.entries(state.relationships).filter(([, r]) => r.a !== playerId && r.b !== playerId),
  );
  const next: GameState = { ...state, players, relationships };

  // Once a round is resolved its cards stand.
  if (state.phase === "discussion") return ok(next);

  const cards = currentCards(state).map((record): CardRecord =>
    record.from === playerId || record.to === playerId
      ? { ...record, outcome: "void", automatic: false }
      : record,
  );
  return ok(withCurrentCards(next, cards));
}
