// A bot gets exactly what a phone gets: its player view. Plus its own randomness.

import type { PlayerId, PlayerView, Role } from "@sidechick/shared";
import { createRng, type Rng } from "../engine/rng.js";
import { committedAnswers, committedSends } from "./committed.js";
import { heartbreakerAnswers, heartbreakerSends } from "./heartbreaker.js";
import type { BotMove } from "./plan.js";
import { sidechickAnswers, sidechickSends } from "./sidechick.js";

export type { BotMove } from "./plan.js";

/**
 * Private knowledge a bot may get outside its view. Only the simulator's
 * experiments give any. The live game never does.
 */
export interface BotNotes {
  /** Someone this Committed bot has been told is not its true partner. */
  notPartner?: PlayerId;
}

type Strategy = (view: PlayerView, rng: Rng, notes: BotNotes) => BotMove[];

const STRATEGIES: Record<Role, { send: Strategy; accept: Strategy }> = {
  committed: { send: committedSends, accept: committedAnswers },
  sidechick: { send: sidechickSends, accept: sidechickAnswers },
  heartbreaker: { send: heartbreakerSends, accept: heartbreakerAnswers },
};

/** All of this bot's moves for the current phase, and its next random state. */
export function botTurn(
  view: PlayerView,
  rngState: number,
  notes: BotNotes = {},
): { moves: BotMove[]; rngState: number } {
  const rng = createRng(rngState);
  const { phase } = view;
  const moves =
    phase === "send" || phase === "accept" ? STRATEGIES[view.self.role][phase](view, rng, notes) : [];
  return { moves, rngState: rng.state };
}
