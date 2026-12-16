// Test helper only. Excluded from the build.

import type { PlayerId } from "@sidechick/shared";
import { findPlayer, pairKey } from "./lookups.js";
import type { CardRecord, GameState, PlayerState } from "./state.js";

/**
 * Returns a game that differs from `state` in everything `viewerId` must not
 * know: the generator, other players' roles, favorites, hands, victims and
 * links, and cards the viewer cannot see yet. If a view of the result differs
 * from a view of `state`, something leaked.
 */
export function hideAndSeek(state: GameState, viewerId: PlayerId): GameState {
  const viewer = findPlayer(state, viewerId);
  const open = state.phase === "send" || state.phase === "accept";

  return {
    ...state,
    rngState: state.rngState + 12345,
    players: scramblePlayers(state.players, viewerId, viewer?.partnerId ?? null),
    relationships: scrambleRelationships(state, viewerId, open),
    cards: state.cards.map((cards, index) => {
      const hidden = open && index === state.round - 1;
      return scrambleCards(cards, state, viewerId, hidden, index + 1);
    }),
  };
}

function scramblePlayers(
  players: PlayerState[],
  viewerId: PlayerId,
  partnerId: PlayerId | null,
): PlayerState[] {
  const others = players.filter((p) => p.id !== viewerId);
  return players.map((player) => {
    if (player.id === viewerId) return player;
    // Each of the others takes the next one's secrets.
    const next = others[(others.indexOf(player) + 1) % others.length] as PlayerState;
    return {
      ...player,
      role: next.role,
      partnerId: next.partnerId,
      // The partner's favorite is the viewer's clue, so it is allowed to show.
      favorite: player.id === partnerId ? player.favorite : next.favorite === "art" ? "food" : "art",
      hand: ["clubbing"],
      victims: [viewerId],
    };
  });
}

function scrambleRelationships(state: GameState, viewerId: PlayerId, open: boolean) {
  const result = { ...state.relationships };
  for (const [i, first] of state.players.entries()) {
    for (const second of state.players.slice(i + 1)) {
      const key = pairKey(first.id, second.id);
      const shared = result[key];
      const [a, b] = first.id < second.id ? [first.id, second.id] : [second.id, first.id];
      const mine = a === viewerId || b === viewerId;
      if (mine) {
        // Net changes are not public until the round is resolved.
        if (shared && open) result[key] = { ...shared, net: 30 };
        continue;
      }
      result[key] = {
        a,
        b,
        meter: shared?.meter ?? 0,
        linked: !shared?.linked,
        everLinked: !shared?.everLinked,
        net: open ? 30 : (shared?.net ?? 0),
      };
    }
  }
  return result;
}

function scrambleCards(
  cards: CardRecord[],
  state: GameState,
  viewerId: PlayerId,
  hidden: boolean,
  round: number,
): CardRecord[] {
  const visible = cards.flatMap((card): CardRecord[] => {
    if (card.from === viewerId) {
      if (!hidden || card.outcome === "void") return [card];
      // Whether the other player accepted is not known yet.
      return [{ ...card, outcome: card.outcome === "accepted" ? "rejected" : "accepted" }];
    }
    if (card.to !== viewerId) return [];
    if (!hidden) return [card];
    // Incoming cards appear in the accept phase, and breakups never do.
    if (state.phase === "send" || card.card.kind === "breakup") return [];
    return [card];
  });

  // A card between two other people that did not exist before.
  const [x, y] = state.players.filter((p) => p.id !== viewerId);
  const phantom: CardRecord = {
    round,
    from: (x as PlayerState).id,
    to: (y as PlayerState).id,
    card: { kind: "breakup" },
    outcome: "applied",
    automatic: false,
  };
  return [...visible, phantom];
}
