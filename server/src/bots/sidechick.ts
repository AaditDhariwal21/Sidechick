// Sends everything, accepts nearly everything, proposes whenever it can and
// never breaks up.

import type { PlayerView } from "@sidechick/shared";
import type { Rng } from "../engine/rng.js";
import { createSendPlan, openCards, type BotMove } from "./plan.js";
import { BOT_SETTINGS } from "./settings.js";

export function sidechickSends(view: PlayerView, rng: Rng): BotMove[] {
  const plan = createSendPlan(view);
  // Closest to a link first.
  const targets = rng.shuffle(plan.others).sort((a, b) => plan.meter(b) - plan.meter(a));

  const choice = targets.find(plan.canPropose);
  if (choice !== undefined) plan.propose(choice);

  // New people first, then existing links, so every card goes out.
  plan.dealTo([...targets.filter((id) => !plan.linked(id)), ...targets.filter(plan.linked)]);
  return plan.moves;
}

export function sidechickAnswers(view: PlayerView, rng: Rng): BotMove[] {
  return openCards(view).map(({ from }): BotMove => ({
    type: "answer",
    from,
    accept: rng.next() < BOT_SETTINGS.sidechick.acceptChance,
  }));
}
