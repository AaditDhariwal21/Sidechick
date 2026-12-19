// The send phase: which cards are still in the hand, and who each can go to.
// These are the server's rules shown in advance; the server still decides.

import {
  GAME_CONFIG,
  type Activity,
  type Card,
  type PlayerId,
  type RoomView,
} from "@sidechick/shared";
import type { GridPlayer } from "../ui/PlayerGrid";
import type { HandCard } from "../ui/Hand";
import { canReceive } from "../ui/targets";
import { activePlayers, meterBetween } from "./players";
import { sentTo } from "./sent";

/** A card in the hand: an activity, or one of the two special cards. */
export type CardKey = Activity | "proposal" | "breakup";

/** A card on its way to the server, already out of the hand. */
export interface InFlight {
  key: CardKey;
  to: PlayerId;
}

export const cardFor = (key: CardKey): Card =>
  key === "proposal" || key === "breakup"
    ? { kind: key }
    : { kind: "activity", activity: key };

/**
 * What is left in the hand: activities not sent yet, then the two special
 * cards, locked before the unlock round. A card on its way is already gone, and
 * comes back only if the server refuses it.
 */
export function handCards(view: RoomView, inFlight: InFlight | null): HandCard[] {
  const game = view.game;
  if (!game) return [];
  const { hand, used } = game.self;
  const locked = game.round < GAME_CONFIG.unlockRound;
  const gone = (key: CardKey) => inFlight?.key === key;
  const activities = hand
    .filter((a) => !used.activities.includes(a) && !gone(a))
    .map((activity) => ({ key: activity, card: cardFor(activity) }));
  const specials = (["proposal", "breakup"] as const)
    .filter((kind) => !used[kind] && !gone(kind))
    .map((kind) => ({ key: kind, card: cardFor(kind), locked }));
  return [...activities, ...specials];
}

/**
 * Everyone else still in the game, alphabetical, with your meter and link. A
 * player already sent a card this round, or about to be, is used up. With a
 * card picked, anyone it cannot go to is blocked.
 */
export function sendTargets(
  view: RoomView,
  picked: Card | null,
  inFlight: InFlight | null,
): (GridPlayer & { away: boolean })[] {
  const game = view.game;
  if (!game) return [];
  const { links, used } = game.self;
  // Which card went to whom, kept by the server: it survives a refresh.
  const sent = sentTo(view);
  return activePlayers(view)
    .filter((p) => p.id !== view.playerId)
    .map((person) => {
      const target = {
        ...person,
        meter: meterBetween(game, view.playerId, person.id),
        linked: links.includes(person.id),
        used: used.targets.includes(person.id) || inFlight?.to === person.id,
        sent:
          sent.get(person.id) ??
          (inFlight?.to === person.id ? cardFor(inFlight.key) : null),
      };
      return { ...target, blocked: picked !== null && !canReceive(picked, target) };
    });
}

/** Whether any card left in the hand can still go to anyone. */
export function canSendAnything(
  cards: readonly HandCard[],
  targets: readonly GridPlayer[],
): boolean {
  return cards.some(
    ({ card, locked }) => !locked && targets.some((t) => canReceive(card, t)),
  );
}
