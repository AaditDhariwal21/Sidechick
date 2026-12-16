// A bot gets exactly what a phone gets: its player view. Plus its own randomness.

import type { PlayerView, Role } from "@sidechick/shared";
import { createRng, type Rng } from "../engine/rng.js";
import { committedAnswers, committedSends } from "./committed.js";
import { heartbreakerAnswers, heartbreakerSends } from "./heartbreaker.js";
import type { BotMove } from "./plan.js";
import { sidechickAnswers, sidechickSends } from "./sidechick.js";

export type { BotMove } from "./plan.js";

type Strategy = (view: PlayerView, rng: Rng) => BotMove[];

const STRATEGIES: Record<Role, { send: Strategy; accept: Strategy }> = {
  committed: { send: committedSends, accept: committedAnswers },
  sidechick: { send: sidechickSends, accept: sidechickAnswers },
  heartbreaker: { send: heartbreakerSends, accept: heartbreakerAnswers },
};

/** All of this bot's moves for the current phase, and its next random state. */
export function botTurn(
  view: PlayerView,
  rngState: number,
): { moves: BotMove[]; rngState: number } {
  const rng = createRng(rngState);
  const { phase } = view;
  const moves =
    phase === "send" || phase === "accept" ? STRATEGIES[view.self.role][phase](view, rng) : [];
  return { moves, rngState: rng.state };
}
