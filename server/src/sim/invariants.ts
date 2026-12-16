// Things that must hold after every action.

import { GAME_CONFIG } from "@sidechick/shared";
import { currentCards, pairKey } from "../engine/lookups.js";
import { handSizeFor } from "../engine/rules.js";
import type { GameState } from "../engine/state.js";

/** A list of everything wrong with this state. Empty when it is sound. */
export function findViolations(state: GameState): string[] {
  const problems: string[] = [];
  const players = new Map(state.players.map((p) => [p.id, p]));
  const { min, max } = GAME_CONFIG.meter;

  for (const [key, { a, b, meter, linked, everLinked }] of Object.entries(state.relationships)) {
    const who = `${a} and ${b}`;
    if (meter < min || meter > max) problems.push(`meter of ${who} is ${meter}`);
    if (a === b || key !== pairKey(a, b)) problems.push(`link of ${who} is not mutual`);
    if (!players.get(a)?.active || !players.get(b)?.active) {
      problems.push(`${who} still share something after one left`);
    }
    if (state.round < GAME_CONFIG.unlockRound && (linked || everLinked)) {
      problems.push(`${who} linked before round ${GAME_CONFIG.unlockRound}`);
    }
  }

  // Earlier rounds cannot change, so they are only re-read at the end.
  const rounds = state.phase === "ended" ? state.cards : [currentCards(state)];
  for (const cards of rounds) {
    const seen = new Set<string>();
    for (const { from, to, round } of cards) {
      const route = `${from}>${to}`;
      if (seen.has(route)) problems.push(`${from} sent ${to} two cards in round ${round}`);
      seen.add(route);
    }
  }

  for (const { id, role, active, hand, victims } of state.players) {
    const expected = active ? handSizeFor(state.players.length, role) : 0;
    if (hand.length !== expected) problems.push(`${id} holds ${hand.length} cards, not ${expected}`);
    if (new Set(hand).size !== hand.length) problems.push(`${id} holds a duplicate type`);
    if (new Set(victims).size !== victims.length) problems.push(`${id} has a repeated victim`);
    if (victims.includes(id)) problems.push(`${id} is their own victim`);
    if (role !== "heartbreaker" && victims.length > 0) problems.push(`${id} should have no victims`);
  }

  if (state.round > GAME_CONFIG.rounds) problems.push(`round ${state.round} is past the end`);
  if (state.phase !== "ended") {
    if (state.reveal) problems.push("the reveal exists before the game has ended");
    return problems;
  }

  if (state.round !== GAME_CONFIG.rounds) problems.push(`the game ended in round ${state.round}`);
  const judged = (state.reveal?.verdicts ?? []).map((v) => v.playerId).sort();
  const playing = state.players.filter((p) => p.active).map((p) => p.id).sort();
  if (judged.join() !== playing.join()) {
    problems.push("there is not exactly one verdict per active player");
  }
  return problems;
}
