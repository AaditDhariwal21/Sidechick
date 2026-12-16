// Test helpers only. Excluded from the build.

import type { Activity, ErrorCode, PlayerId, Role } from "@sidechick/shared";
import { applyAction, type Action } from "./actions.js";
import { pairKey } from "./lookups.js";
import type { GameState, PlayerState } from "./state.js";

export function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

function person(
  id: PlayerId,
  role: Role,
  partnerId: PlayerId | null = null,
  favorite: Activity | null = null,
): PlayerState {
  return {
    id,
    name: id.charAt(0).toUpperCase() + id.slice(1),
    role,
    active: true,
    partnerId,
    favorite,
    hand: role === "sidechick" ? ["movies", "games"] : ["movies", "games", "food"],
    victims: [],
  };
}

/**
 * A game with known roles. Couples: ann+bo, cat+dan, eve+fay. Sidechick: sid.
 * Heartbreaker: hal, plus ivy in the 9 player (odd) room.
 */
export function fixedGame(players: 8 | 9 = 8): GameState {
  const people = [
    person("ann", "committed", "bo", "movies"),
    person("bo", "committed", "ann", "food"),
    person("cat", "committed", "dan", "games"),
    person("dan", "committed", "cat", "travel"),
    person("eve", "committed", "fay", "art"),
    person("fay", "committed", "eve", "fitness"),
    person("sid", "sidechick"),
    person("hal", "heartbreaker"),
  ];
  if (players === 9) people.push(person("ivy", "heartbreaker"));
  return {
    rngState: 1,
    round: 1,
    phase: "send",
    players: people,
    relationships: {},
    cards: [[]],
    reveal: null,
  };
}

export function atRound(state: GameState, round: number): GameState {
  return { ...state, round, cards: Array.from({ length: round }, (_, i) => state.cards[i] ?? []) };
}

/** Sets what two players share, as if earlier rounds had built it. */
export function withPair(
  state: GameState,
  x: PlayerId,
  y: PlayerId,
  meter: number,
  linked = false,
  everLinked = linked,
): GameState {
  const [a, b] = x < y ? [x, y] : [y, x];
  return {
    ...state,
    relationships: {
      ...state.relationships,
      [pairKey(a, b)]: { a, b, meter, linked, everLinked, net: 0 },
    },
  };
}

export function withVictims(state: GameState, id: PlayerId, victims: PlayerId[]): GameState {
  return {
    ...state,
    players: state.players.map((p) => (p.id === id ? { ...p, victims } : p)),
  };
}

/** Applies actions in order, failing loudly if any is refused. */
export function run(state: GameState, ...actions: Action[]): GameState {
  return actions.reduce((current, action) => {
    const result = applyAction(deepFreeze(current), action);
    if (!result.ok) throw new Error(`${JSON.stringify(action)} was refused: ${result.error}`);
    return result.state;
  }, state);
}

/** The error code of an action that must be refused and must change nothing. */
export function refusal(state: GameState, action: Action): ErrorCode {
  const before = JSON.stringify(state);
  const result = applyAction(deepFreeze(state), action);
  if (result.ok) throw new Error(`${JSON.stringify(action)} should have been refused`);
  if (JSON.stringify(state) !== before) throw new Error("A refused action changed the state");
  return result.error;
}

export const activity = (from: PlayerId, to: PlayerId, type: Activity = "movies"): Action => ({
  type: "send",
  from,
  to,
  card: { kind: "activity", activity: type },
});
export const propose = (from: PlayerId, to: PlayerId): Action => ({
  type: "send",
  from,
  to,
  card: { kind: "proposal" },
});
export const breakUp = (from: PlayerId, to: PlayerId): Action => ({
  type: "send",
  from,
  to,
  card: { kind: "breakup" },
});
export const accept = (playerId: PlayerId, from: PlayerId): Action => ({
  type: "answer",
  playerId,
  from,
  accept: true,
});
export const reject = (playerId: PlayerId, from: PlayerId): Action => ({
  type: "answer",
  playerId,
  from,
  accept: false,
});
export const leave = (playerId: PlayerId): Action => ({ type: "leave", playerId });
export const END_SEND: Action = { type: "endSend" };
export const END_ACCEPT: Action = { type: "endAccept" };
export const END_DISCUSSION: Action = { type: "endDiscussion" };

/** A whole round: the sends, then the answers, then resolution. */
export function playRound(state: GameState, sends: Action[], answers: Action[] = []): GameState {
  return run(state, ...sends, END_SEND, ...answers, END_ACCEPT);
}
