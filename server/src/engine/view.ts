// The only thing about a game that may be sent to a phone. Everything here is
// built field by field: never spread state objects into a view.

import { FINAL_REVEAL_STEP, GAME_CONFIG, type InboxCard, type PlayerId, type PlayerView, type RevealStep, type RevealView, type SelfView, type SentCard } from "@sidechick/shared";
import { byName, getBoardRow } from "./board.js";
import { currentCards, findPlayer, linksOf, meterEntries } from "./lookups.js";
import { compositionFor, victimTargetFor } from "./rules.js";
import type { CardRecord, GameState, PlayerState } from "./state.js";

/**
 * `revealStep` matters only once the game has ended. Before the last step the
 * view keeps the last round's results hidden and holds only the parts of the
 * reveal already reached. The default, 0, reveals nothing.
 */
export function getPlayerView(
  state: GameState,
  playerId: PlayerId,
  revealStep: RevealStep | 0 = 0,
): PlayerView | null {
  const viewer = findPlayer(state, playerId);
  if (!viewer) return null;

  const reveal = revealView(state, playerId, revealStep);
  if (state.phase === "ended" && revealStep < FINAL_REVEAL_STEP) {
    if (!state.beforeResults) throw new Error("An ended game must keep the state before its results");
    const before = getPlayerView(state.beforeResults, playerId);
    return before && { ...before, phase: "ended", inbox: [], reveal };
  }

  const resolved = state.phase === "discussion" || state.phase === "ended";
  const seat = new Map(state.players.map((player, index) => [player.id, index]));
  // Cards are listed by seat, so their order says nothing about who sent first.
  const bySeat = (x: CardRecord, y: CardRecord) =>
    (seat.get(x.from) ?? 0) - (seat.get(y.from) ?? 0) ||
    (seat.get(x.to) ?? 0) - (seat.get(y.to) ?? 0);

  return {
    playerId,
    round: state.round,
    phase: state.phase,
    composition: compositionFor(state.players.length),
    players: state.players.map(({ id, name, active }) => ({ id, name, active })),
    meters: meterEntries(state),
    board: resolved
      ? state.players
          .filter((player) => player.active)
          .sort(byName)
          .map((player) => ({ playerId: player.id, changes: getBoardRow(state, player.id) }))
      : null,
    self: selfView(state, viewer),
    inbox: state.phase === "accept" ? inbox(state, playerId, bySeat) : [],
    history: history(state, playerId, resolved, bySeat),
    reveal,
  };
}

function revealView(
  state: GameState,
  playerId: PlayerId,
  step: RevealStep | 0,
): RevealView | null {
  if (!state.reveal || step === 0) return null;
  const data = structuredClone(state.reveal);
  return {
    step,
    leftPlayerIds: data.leftPlayerIds,
    roles: data.roles,
    pairChecks: step >= 2 ? data.pairChecks : null,
    sidechickResults: step >= 3 ? data.sidechickResults : null,
    heartbreakerResults: step >= 4 ? data.heartbreakerResults : null,
    personal:
      step >= FINAL_REVEAL_STEP
        ? {
            verdict: data.verdicts.find((v) => v.playerId === playerId) ?? null,
            finalMap: data.finalMap,
          }
        : null,
  };
}

function selfView(state: GameState, viewer: PlayerState): SelfView {
  const sent = currentCards(state).filter((record) => record.from === viewer.id);
  const usedUp = (kind: "proposal" | "breakup") =>
    sent.filter((record) => record.card.kind === kind).length >=
    GAME_CONFIG.specialCardsPerRound[kind];
  const partner = viewer.partnerId === null ? undefined : findPlayer(state, viewer.partnerId);

  return {
    role: viewer.role,
    favorites:
      viewer.favorite && partner?.favorite
        ? { own: viewer.favorite, partner: partner.favorite }
        : null,
    partnerLeft: partner ? !partner.active : false,
    victimProgress:
      viewer.role === "heartbreaker"
        ? { victims: [...viewer.victims], target: victimTargetFor(state.players.length) }
        : null,
    links: linksOf(state, viewer.id),
    hand: [...viewer.hand],
    used: {
      activities: sent.flatMap(({ card }) => (card.kind === "activity" ? [card.activity] : [])),
      targets: sent.map((record) => record.to),
      proposal: usedUp("proposal"),
      breakup: usedUp("breakup"),
    },
  };
}

type CardOrder = (x: CardRecord, y: CardRecord) => number;

/**
 * Everything sent to this player this round. A breakup is listed too, so its
 * receiver knows, but it needs no answer and changes nothing until the round
 * is resolved.
 */
function inbox(state: GameState, playerId: PlayerId, order: CardOrder): InboxCard[] {
  return currentCards(state)
    .filter((r) => r.to === playerId && r.outcome !== "void")
    .sort(order)
    .map((record) => ({
      from: record.from,
      card: { ...record.card },
      response:
        record.outcome === "accepted" || record.outcome === "rejected" ? record.outcome : null,
      automatic: record.automatic,
    }));
}

function history(
  state: GameState,
  playerId: PlayerId,
  resolved: boolean,
  order: CardOrder,
): SentCard[] {
  return state.cards.flatMap((cards, index) => {
    const open = index === state.round - 1 && !resolved;
    return cards
      .filter(
        (r) => r.from === playerId || (r.to === playerId && !open && r.outcome !== "void"),
      )
      .sort(order)
      .map(({ round, from, to, card, outcome }): SentCard => ({
        round,
        from,
        to,
        card: { ...card },
        // Until the round is resolved, a sender learns nothing about the answer.
        outcome: open && outcome !== "void" ? "pending" : outcome,
      }));
  });
}
