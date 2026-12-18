// What every bot shares: reading its own view and building only legal sends.

import { GAME_CONFIG, type Activity, type Card, type PlayerId, type PlayerView } from "@sidechick/shared";

export type BotMove =
  | { type: "send"; to: PlayerId; card: Card }
  | { type: "answer"; from: PlayerId; accept: boolean };

export function createSendPlan(view: PlayerView) {
  const { self } = view;
  const unlocked = view.round >= GAME_CONFIG.unlockRound;
  const taken = new Set(self.used.targets);
  const cards = self.hand.filter((card) => !self.used.activities.includes(card));
  let proposals = unlocked && !self.used.proposal;
  let breakups = unlocked && !self.used.breakup;
  const moves: BotMove[] = [];

  const others = view.players
    .filter((player) => player.active && player.id !== view.playerId)
    .map((player) => player.id);

  const meter = (id: PlayerId) =>
    view.meters.find((m) => m.players.includes(id) && m.players.includes(view.playerId))?.meter ??
    GAME_CONFIG.meter.min;
  const linked = (id: PlayerId) => self.links.includes(id);
  const free = (id: PlayerId) => !taken.has(id);

  const send = (to: PlayerId, card: Card) => {
    moves.push({ type: "send", to, card });
    taken.add(to);
  };

  const give = (activity: Activity, to: PlayerId) => {
    send(to, { kind: "activity", activity });
    cards.splice(cards.indexOf(activity), 1);
  };

  return {
    moves,
    others,
    meter,
    linked,
    free,
    /** Activity cards not yet used. */
    cards,
    give,
    canPropose: (id: PlayerId) =>
      proposals && free(id) && !linked(id) && meter(id) >= GAME_CONFIG.linkLine,
    canBreakUp: (id: PlayerId) => breakups && free(id) && linked(id),
    propose(id: PlayerId) {
      send(id, { kind: "proposal" });
      proposals = false;
    },
    breakUp(id: PlayerId) {
      send(id, { kind: "breakup" });
      breakups = false;
    },
    /** One remaining card each to these players, in order, while cards last. */
    dealTo(ids: readonly PlayerId[]) {
      for (const id of ids) {
        const card = cards[0];
        if (card === undefined) return;
        if (free(id)) give(card, id);
      }
    },
  };
}

/** Cards that still need an answer. A breakup never does. */
export const openCards = (view: PlayerView) =>
  view.inbox.filter(
    (card) => !card.automatic && card.response === null && card.card.kind !== "breakup",
  );
