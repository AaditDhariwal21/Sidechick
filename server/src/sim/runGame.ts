// Plays one whole game between bots, checking the invariants after every action.

import type { PlayerId } from "@sidechick/shared";
import { botTurn, type BotMove } from "../bots/index.js";
import { applyAction, type Action } from "../engine/actions.js";
import { createRng } from "../engine/rng.js";
import { createGame } from "../engine/setup.js";
import type { GameState } from "../engine/state.js";
import { getPlayerView } from "../engine/view.js";
import { chooseHints, isHintMoment } from "./hint.js";
import { findViolations } from "./invariants.js";

export interface GameOptions {
  /** Chance, before each turn, that a random player leaves. For stress tests. */
  leaveChance?: number;
  /** Called with every state, once it has passed the invariants. */
  onState?: (state: GameState) => void;
  /** EXPERIMENT: give Committed bots the "not your partner" hint. Off by default. */
  hint?: boolean;
}

/** Throws on a refused bot move or a broken invariant. */
export function runGame(playerCount: number, seed: number, options: GameOptions = {}): GameState {
  const players = Array.from({ length: playerCount }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Bot ${i + 1}`,
  }));
  const created = createGame(players, seed);
  if (!created.ok) throw new Error(`createGame refused: ${created.error}`);
  let state = created.state;

  // The bots' randomness is separate from the engine's.
  const harness = createRng(seed ^ 0x5eed);
  const botStates = new Map<PlayerId, number>(
    players.map((p) => [p.id, Math.floor(harness.next() * 4294967296)]),
  );

  const check = () => {
    const problems = findViolations(state);
    if (problems.length > 0) {
      throw new Error(`round ${state.round}, ${state.phase}: ${problems.join("; ")}`);
    }
    options.onState?.(state);
  };

  const apply = (action: Action) => {
    const result = applyAction(state, action);
    if (!result.ok) {
      throw new Error(
        `round ${state.round}, ${state.phase}: ${JSON.stringify(action)} was refused: ${result.error}`,
      );
    }
    state = result.state;
    check();
  };

  // Who each Committed bot has been told is not its partner, once told.
  let hints = new Map<PlayerId, PlayerId>();

  const maybeSomeoneLeaves = () => {
    if (!options.leaveChance || harness.next() >= options.leaveChance) return;
    const present = state.players.filter((p) => p.active);
    const leaver = present[harness.int(present.length)];
    if (leaver && state.phase !== "ended") apply({ type: "leave", playerId: leaver.id });
  };

  check();
  while (state.phase !== "ended") {
    if (options.hint && isHintMoment(state)) hints = chooseHints(state);
    if (state.phase === "discussion") {
      maybeSomeoneLeaves();
      apply({ type: "endDiscussion" });
      continue;
    }

    for (const { id } of players) {
      maybeSomeoneLeaves();
      if (!state.players.find((p) => p.id === id)?.active) continue;
      const view = getPlayerView(state, id);
      if (!view) throw new Error(`no view for ${id}`);
      const notPartner = hints.get(id);
      const turn = botTurn(view, botStates.get(id) ?? 0, notPartner ? { notPartner } : {});
      botStates.set(id, turn.rngState);
      for (const move of turn.moves) apply(toAction(id, move));
    }
    apply({ type: state.phase === "send" ? "endSend" : "endAccept" });
  }
  return state;
}

function toAction(playerId: PlayerId, move: BotMove): Action {
  return move.type === "send"
    ? { type: "send", from: playerId, to: move.to, card: move.card }
    : { type: "answer", playerId, from: move.from, accept: move.accept };
}
