// Test and demo helper only. Excluded from the build.

import type { PlayerId } from "@sidechick/shared";
import { botTurn } from "../bots/index.js";
import type { Phone } from "./testing.js";

/**
 * Plays for this phone over its socket, deciding from what it has received:
 * cards, answers, and "End discussion". As host it also steps the reveal.
 */
export function autoplay(phone: Phone, seed: number): void {
  let rngState = seed;
  let done = "";
  phone.onView = (view) => {
    const step = view.game?.reveal?.step ?? 0;
    const isHost = view.hostId === view.playerId;
    const moment = `${view.stage}:${view.game?.round}:${step}:${isHost}`;
    if (!view.game || moment === done) return;
    done = moment;

    if (view.stage === "send" || view.stage === "accept") {
      const turn = botTurn(view.game, rngState);
      rngState = turn.rngState;
      for (const move of turn.moves) {
        if (move.type === "send") void phone.act("game:send", { to: move.to, card: move.card });
        else void phone.act("game:answer", { from: move.from, accept: move.accept });
      }
    }
    if (view.stage === "discussion") void phone.act("game:ready", { ready: true });
    if (view.stage === "reveal" && isHost && step < 5) void phone.act("reveal:next", { step });
  };
}

export const nameIn = (phone: Phone) => (id: PlayerId) =>
  phone.view.players.find((p) => p.id === id)?.name ?? id;
