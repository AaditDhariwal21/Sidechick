// The engine's public surface. Everything here is pure: (state, input) -> result.

export { applyAction, type Action } from "./actions.js";
export { getBoardRow } from "./board.js";
export { areLinked, linksOf, meterBetween, pairKey } from "./lookups.js";
export { computeReveal } from "./reveal.js";
export { compositionFor, handSizeFor, victimTargetFor } from "./rules.js";
export { createGame, nameKey, type NewPlayer } from "./setup.js";
export type { CardRecord, GameState, PlayerState, Relationship, Result } from "./state.js";
export { getPlayerView } from "./view.js";
