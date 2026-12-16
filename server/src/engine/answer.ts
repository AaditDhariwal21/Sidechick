import type { PlayerId } from "@sidechick/shared";
import { currentCards, findPlayer, withCurrentCards } from "./lookups.js";
import { fail, ok, type GameState, type Result } from "./state.js";

export interface AnswerAction {
  type: "answer";
  /** The recipient who is answering. */
  playerId: PlayerId;
  /** Who sent the card. One card per sender per round, so this identifies it. */
  from: PlayerId;
  accept: boolean;
}

export function answerCard(state: GameState, { playerId, from, accept }: AnswerAction): Result {
  if (state.phase !== "accept") return fail("wrong_phase");
  // From a phone: a string such as "false" must not count as a yes.
  if (typeof accept !== "boolean") return fail("invalid_action");

  const player = findPlayer(state, playerId);
  if (!player) return fail("unknown_player");
  if (!player.active) return fail("player_not_active");

  const cards = currentCards(state);
  const target = cards.find((record) => record.from === from && record.to === playerId);
  // A breakup gets the same reply as no card at all, so it cannot be probed for.
  if (!target || target.card.kind === "breakup" || target.outcome === "void") {
    return fail("no_such_card");
  }
  if (target.automatic) return fail("automatic_card");
  if (target.outcome !== "pending") return fail("already_answered");

  const outcome = accept ? "accepted" : "rejected";
  return ok(
    withCurrentCards(
      state,
      cards.map((record) => (record === target ? { ...record, outcome } : record)),
    ),
  );
}
