// Looks for its partner using the two favorites it knows.

import type { PlayerId, PlayerView } from "@sidechick/shared";
import type { Rng } from "../engine/rng.js";
import type { BotNotes } from "./index.js";
import { createSendPlan, openCards, type BotMove } from "./plan.js";
import { BOT_SETTINGS } from "./settings.js";

const settings = BOT_SETTINGS.committed;

/** How much each player looks like the true partner, from this bot's history. */
export function suspicion(view: PlayerView): (id: PlayerId) => number {
  const scores = new Map<PlayerId, number>();
  const add = (id: PlayerId, points: number) => scores.set(id, (scores.get(id) ?? 0) + points);
  const favorites = view.self.favorites;

  for (const { from, to, card, outcome } of view.history) {
    if (!favorites || card.kind !== "activity") continue;
    if (from === view.playerId && card.activity === favorites.partner && outcome === "accepted") {
      add(to, settings.acceptedProbeScore);
    }
    if (to === view.playerId && card.activity === favorites.own) {
      add(from, settings.receivedFavoriteScore);
    }
  }
  return (id) => scores.get(id) ?? 0;
}

export function committedSends(view: PlayerView, rng: Rng, notes: BotNotes = {}): BotMove[] {
  const plan = createSendPlan(view);
  const score = suspicion(view);
  const ruledOut = (id: PlayerId) => id === notes.notPartner;
  const strong = (id: PlayerId) => !ruledOut(id) && score(id) >= settings.strongSuspectScore;
  // Anyone ruled out last, then most evidence first, then the higher meter, then chance.
  const suspects = rng
    .shuffle(plan.others)
    .sort(
      (a, b) =>
        Number(ruledOut(a)) - Number(ruledOut(b)) ||
        score(b) - score(a) ||
        plan.meter(b) - plan.meter(a),
    );
  const links = suspects.filter(plan.linked);
  const tidying = view.round >= settings.dropExtraLinksFromRound;

  // A link with someone ruled out goes first, as soon as a breakup can be sent.
  const ruledOutLink = links.find(ruledOut);
  if (ruledOutLink !== undefined && plan.canBreakUp(ruledOutLink)) {
    plan.breakUp(ruledOutLink);
  }

  // The links worth keeping. Without a hint, all of them.
  const kept = links.filter((id) => !ruledOut(id));
  const weakest = kept[kept.length - 1];
  if (tidying && kept.length > 1 && weakest !== undefined && plan.canBreakUp(weakest)) {
    plan.breakUp(weakest);
  }

  if (!(tidying && kept.length > 0)) {
    const choice = suspects.find((id) => strong(id) && plan.canPropose(id));
    if (choice !== undefined) plan.propose(choice);
  }

  const probe = view.self.favorites?.partner;
  if (probe !== undefined && plan.cards.includes(probe)) {
    const open = suspects.filter((id) => plan.free(id) && !ruledOut(id));
    const timesProbed = (id: PlayerId) =>
      view.history.filter(
        (sent) => sent.to === id && sent.card.kind === "activity" && sent.card.activity === probe,
      ).length;
    // Follow a strong lead. Otherwise try whoever has been probed least.
    const target = open.find(strong) ?? [...open].sort((a, b) => timesProbed(a) - timesProbed(b))[0];
    if (target !== undefined) plan.give(probe, target);
  }

  // The other cards build meters with the best suspects.
  plan.dealTo(suspects);
  return plan.moves;
}

export function committedAnswers(view: PlayerView, rng: Rng, notes: BotNotes = {}): BotMove[] {
  const score = suspicion(view);
  const strong = (id: PlayerId) =>
    id !== notes.notPartner && score(id) >= settings.strongSuspectScore;
  const settled =
    view.round >= settings.dropExtraLinksFromRound &&
    view.self.links.some((id) => id !== notes.notPartner);

  return openCards(view).map(({ from, card }): BotMove => {
    const accept =
      card.kind === "activity"
        ? card.activity === view.self.favorites?.own ||
          strong(from) ||
          rng.next() < settings.acceptChance
        : strong(from) && !settled;
    return { type: "answer", from, accept };
  });
}
