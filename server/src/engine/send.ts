import { GAME_CONFIG, type Card, type ErrorCode, type PlayerId } from "@sidechick/shared";
import { areLinked, currentCards, findPlayer, meterBetween, withCurrentCards } from "./lookups.js";
import { fail, ok, type CardRecord, type GameState, type PlayerState, type Result } from "./state.js";

export interface SendAction {
  type: "send";
  from: PlayerId;
  to: PlayerId;
  card: Card;
}

export function sendCard(state: GameState, { from, to, card }: SendAction): Result {
  if (state.phase !== "send") return fail("wrong_phase");

  const sender = findPlayer(state, from);
  const target = findPlayer(state, to);
  if (!sender || !target) return fail("unknown_player");
  if (!sender.active || !target.active) return fail("player_not_active");
  if (from === to) return fail("self_target");

  const sent = currentCards(state);
  const mine = sent.filter((record) => record.from === from);
  if (mine.some((record) => record.to === to)) return fail("target_already_used");

  const refusal = checkCard(state, sender, to, card, mine);
  if (refusal) return fail(refusal);

  const record: CardRecord = {
    round: state.round,
    from,
    to,
    card: copyCard(card),
    outcome: "pending",
    automatic: false,
  };
  return ok(withCurrentCards(state, [...sent, record]));
}

function checkCard(
  state: GameState,
  sender: PlayerState,
  to: PlayerId,
  card: Card,
  mine: CardRecord[],
): ErrorCode | null {
  // The card comes from a phone, so trust neither its shape nor its kind.
  if (typeof card !== "object" || card === null) return "invalid_action";
  if (card.kind === "activity") {
    if (!sender.hand.includes(card.activity)) return "card_not_in_hand";
    const used = mine.some(
      (record) => record.card.kind === "activity" && record.card.activity === card.activity,
    );
    return used ? "card_already_used" : null;
  }
  if (card.kind !== "proposal" && card.kind !== "breakup") return "invalid_action";

  if (state.round < GAME_CONFIG.unlockRound) return "cards_locked";
  const used = mine.filter((record) => record.card.kind === card.kind).length;
  if (used >= GAME_CONFIG.specialCardsPerRound[card.kind]) return "card_already_used";

  const linked = areLinked(state, sender.id, to);
  if (card.kind === "breakup") return linked ? null : "not_linked";
  if (linked) return "already_linked";
  return meterBetween(state, sender.id, to) < GAME_CONFIG.linkLine ? "meter_below_link_line" : null;
}

/** Keeps only the known fields, so nothing extra reaches another player. */
function copyCard(card: Card): Card {
  return card.kind === "activity"
    ? { kind: "activity", activity: card.activity }
    : { kind: card.kind };
}
