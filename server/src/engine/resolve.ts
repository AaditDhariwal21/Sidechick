// Round resolution: brief section 7, one pair at a time.

import { GAME_CONFIG, type PlayerId } from "@sidechick/shared";
import { currentCards, pairKey, withCurrentCards } from "./lookups.js";
import type { CardRecord, GameState, PlayerState, Relationship } from "./state.js";

const clamp = (value: number) =>
  Math.min(GAME_CONFIG.meter.max, Math.max(GAME_CONFIG.meter.min, value));

export function resolveRound(state: GameState): GameState {
  const settled = currentCards(state).map(settle);

  const cardsByPair = new Map<string, CardRecord[]>();
  for (const record of settled) {
    if (record.outcome === "void") continue;
    const key = pairKey(record.from, record.to);
    const list = cardsByPair.get(key);
    if (list) list.push(record);
    else cardsByPair.set(key, [record]);
  }

  const relationships = { ...state.relationships };
  let players = state.players;

  for (const [key, cards] of cardsByPair) {
    const start = state.relationships[key] ?? emptyRelationship(cards[0] as CardRecord);
    let { meter, linked, everLinked } = start;

    // 1. Each accepted activity card.
    for (const record of cards) {
      if (record.card.kind === "activity" && record.outcome === "accepted") {
        meter = clamp(meter + GAME_CONFIG.points.activity);
      }
    }

    // 2. An accepted proposal, counted once even if both asked.
    if (cards.some((r) => r.card.kind === "proposal" && r.outcome === "accepted")) {
      meter = clamp(meter + GAME_CONFIG.points.proposal);
      linked = true;
      everLinked = true;
    }

    if (cards.some((r) => r.card.kind === "breakup")) {
      // 3. Heartbreaker check, on the meter before the breakup takes its toll.
      if (meter >= GAME_CONFIG.heartbreakLine) {
        players = claimVictims(players, start.a, start.b);
      }
      // 4. The breakup, counted once even if both sent one.
      meter = clamp(meter + GAME_CONFIG.points.breakup);
      linked = false;
    }

    // A pair that has never had anything is not worth storing.
    if (meter !== GAME_CONFIG.meter.min || everLinked || state.relationships[key]) {
      relationships[key] = { ...start, meter, linked, everLinked, net: meter - start.meter };
    }
  }

  return { ...withCurrentCards(state, settled), players, relationships };
}

function settle(record: CardRecord): CardRecord {
  if (record.outcome !== "pending") return record;
  // Breakups are automatic. Anything else left unanswered counts as rejected.
  return { ...record, outcome: record.card.kind === "breakup" ? "applied" : "rejected" };
}

function emptyRelationship({ from, to }: CardRecord): Relationship {
  const [a, b] = from < to ? [from, to] : [to, from];
  return { a, b, meter: GAME_CONFIG.meter.min, linked: false, everLinked: false, net: 0 };
}

/**
 * Whichever of the two is a Heartbreaker gains the other as a victim, so two
 * linked Heartbreakers both do. A player counts only once.
 */
function claimVictims(players: PlayerState[], a: PlayerId, b: PlayerId): PlayerState[] {
  return players.map((player) => {
    if (player.role !== "heartbreaker" || (player.id !== a && player.id !== b)) return player;
    const victim = player.id === a ? b : a;
    if (player.victims.includes(victim)) return player;
    return { ...player, victims: [...player.victims, victim] };
  });
}
