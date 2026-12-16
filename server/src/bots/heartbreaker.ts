// Courts several players at once, puts cards where a victim is closest, breaks
// up at the heartbreak line and moves on.

import { GAME_CONFIG, type PlayerId, type PlayerView } from "@sidechick/shared";
import type { Rng } from "../engine/rng.js";
import { createSendPlan, openCards, type BotMove } from "./plan.js";
import { BOT_SETTINGS } from "./settings.js";

const settings = BOT_SETTINGS.heartbreaker;

const isVictim = (view: PlayerView) => (id: PlayerId) =>
  view.self.victimProgress?.victims.includes(id) === true;

/** How many of my latest cards to this player were turned down in a row. */
function refusalsInARow(view: PlayerView, id: PlayerId, kind: "activity" | "proposal"): number {
  let count = 0;
  for (const sent of view.history) {
    if (sent.from !== view.playerId || sent.to !== id || sent.card.kind !== kind) continue;
    if (sent.outcome === "accepted") count = 0;
    if (sent.outcome === "rejected") count += 1;
  }
  return count;
}

/**
 * The round in which this player could become a victim, if they accept one card
 * from me every round and send none.
 */
function victimRound(startRound: number, startMeter: number, startLinked: boolean): number {
  const { heartbreakLine, linkLine, points, unlockRound } = GAME_CONFIG;
  let round = startRound;
  let meter = startMeter;
  let linked = startLinked;
  while (!linked || meter < heartbreakLine) {
    if (!linked && round >= unlockRound && meter >= linkLine) {
      linked = true;
      meter += points.proposal;
    } else {
      meter += points.activity;
    }
    round += 1;
  }
  return round;
}

export function heartbreakerSends(view: PlayerView, rng: Rng): BotMove[] {
  const plan = createSendPlan(view);
  const done = isVictim(view);
  const { heartbreakLine, meter: range, points, rounds } = GAME_CONFIG;

  const court = rng
    .shuffle(plan.others)
    .filter((id) => !done(id))
    .map((id) => {
      const meter = plan.meter(id);
      const linked = plan.linked(id);
      const due = victimRound(view.round, meter, linked);
      const proposalRefusals = linked ? 0 : refusalsInARow(view, id, "proposal");
      const refusals = Math.max(refusalsInARow(view, id, "activity"), proposalRefusals);
      return {
        id,
        meter,
        linked,
        due,
        late: due > rounds,
        unwilling: refusals >= settings.giveUpAfter,
        proposalRefusals,
        ready: linked && meter >= heartbreakLine,
      };
    })
    // Do not start on someone new when there is no time to finish.
    .filter((t) => !t.late || t.linked || t.meter > range.min)
    // People with no time left or who keep refusing lose their place to others.
    .sort(
      (a, b) =>
        Number(a.late) - Number(b.late) ||
        Number(a.unwilling) - Number(b.unwilling) ||
        a.due - b.due ||
        b.meter - a.meter,
    )
    .slice(0, (view.self.victimProgress?.target ?? 0) + settings.extraTargets);

  // Break a link that counts now. In the last round there is nothing to lose,
  // so otherwise gamble on the other player's card lifting the meter to the line.
  const breakable = court.filter((t) => plan.canBreakUp(t.id));
  const choice =
    breakable.find((t) => t.ready) ??
    (view.round === rounds
      ? breakable.find((t) => t.meter + points.activity >= heartbreakLine)
      : undefined);
  if (choice) plan.breakUp(choice.id);

  // Ask whoever has turned me down least, then whoever is closest.
  const asked = court
    .filter((t) => plan.canPropose(t.id))
    .sort((a, b) => a.proposalRefusals - b.proposalRefusals)[0];
  if (asked) plan.propose(asked.id);

  // A link that is ready needs no more cards, only its turn to be broken.
  plan.dealTo(court.filter((t) => !t.ready).map((t) => t.id));
  return plan.moves;
}

export function heartbreakerAnswers(view: PlayerView, rng: Rng): BotMove[] {
  const done = isVictim(view);
  return openCards(view).map(({ from, card }): BotMove => {
    // Linking with a victim again gains nothing.
    const pointless = card.kind === "proposal" && done(from);
    return { type: "answer", from, accept: !pointless && rng.next() < settings.acceptChance };
  });
}
