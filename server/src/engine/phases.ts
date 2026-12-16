// Phase changes are actions. The server decides when to send them.

import { GAME_CONFIG } from "@sidechick/shared";
import { dealHands } from "./deal.js";
import { currentCards, withCurrentCards } from "./lookups.js";
import { resolveRound } from "./resolve.js";
import { computeReveal } from "./reveal.js";
import { createRng } from "./rng.js";
import { fail, ok, type CardRecord, type GameState, type Result } from "./state.js";

export function endSendPhase(state: GameState): Result {
  if (state.phase !== "send") return fail("wrong_phase");

  const cards = currentCards(state);
  const proposals = cards.filter(isLiveProposal);
  const isMutual = (record: CardRecord) =>
    proposals.some((other) => other.from === record.to && other.to === record.from);

  // If both asked, both are accepted and there is nothing to answer.
  const next = cards.map((record): CardRecord =>
    isLiveProposal(record) && isMutual(record)
      ? { ...record, outcome: "accepted", automatic: true }
      : record,
  );
  return ok({ ...withCurrentCards(state, next), phase: "accept" });
}

const isLiveProposal = (record: CardRecord) =>
  record.card.kind === "proposal" && record.outcome !== "void";

export function endAcceptPhase(state: GameState): Result {
  if (state.phase !== "accept") return fail("wrong_phase");

  const resolved = resolveRound(state);
  if (state.round < GAME_CONFIG.rounds) return ok({ ...resolved, phase: "discussion" });

  // The last round is blind: no discussion, straight to the reveal.
  return ok({
    ...resolved,
    phase: "ended",
    reveal: computeReveal(resolved),
    beforeResults: state,
  });
}

export function endDiscussionPhase(state: GameState): Result {
  if (state.phase !== "discussion") return fail("wrong_phase");

  const rng = createRng(state.rngState);
  const players = dealHands(state.players, rng);
  const relationships = Object.fromEntries(
    Object.entries(state.relationships).map(([key, value]) => [key, { ...value, net: 0 }]),
  );

  return ok({
    ...state,
    rngState: rng.state,
    round: state.round + 1,
    phase: "send",
    players,
    relationships,
    cards: [...state.cards, []],
  });
}
