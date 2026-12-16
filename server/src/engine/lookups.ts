import { GAME_CONFIG, type MeterEntry, type PlayerId } from "@sidechick/shared";
import type { CardRecord, GameState, PlayerState } from "./state.js";

/** The same key either way round. The length prefix keeps any two IDs unambiguous. */
export function pairKey(x: PlayerId, y: PlayerId): string {
  const [a, b] = x < y ? [x, y] : [y, x];
  return `${a.length}:${a}${b}`;
}

export function findPlayer(state: GameState, id: PlayerId): PlayerState | undefined {
  return state.players.find((player) => player.id === id);
}

export function meterBetween(state: GameState, x: PlayerId, y: PlayerId): number {
  return state.relationships[pairKey(x, y)]?.meter ?? GAME_CONFIG.meter.min;
}

export function areLinked(state: GameState, x: PlayerId, y: PlayerId): boolean {
  return state.relationships[pairKey(x, y)]?.linked ?? false;
}

/** Everyone this player is linked with, in player order. */
export function linksOf(state: GameState, id: PlayerId): PlayerId[] {
  return state.players
    .filter((other) => other.id !== id && areLinked(state, id, other.id))
    .map((other) => other.id);
}

/** Every meter above 0, in player order so the order reveals nothing. */
export function meterEntries(state: GameState): MeterEntry[] {
  return state.players.flatMap((first, i) =>
    state.players.slice(i + 1).flatMap((second): MeterEntry[] => {
      const meter = meterBetween(state, first.id, second.id);
      return meter > GAME_CONFIG.meter.min ? [{ players: [first.id, second.id], meter }] : [];
    }),
  );
}

export function currentCards(state: GameState): CardRecord[] {
  return state.cards[state.round - 1] ?? [];
}

export function withCurrentCards(state: GameState, cards: CardRecord[]): GameState {
  return {
    ...state,
    cards: state.cards.map((existing, i) => (i === state.round - 1 ? cards : existing)),
  };
}
