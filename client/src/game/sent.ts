// The cards you sent this round and how each did, for the results screen after
// the accept phase and the "Your cards" list on the board. Only cards you sent:
// nothing here says who sent cards to you.

import { GAME_CONFIG, type Card, type RoomView, type SentCard } from "@sidechick/shared";
import { people, type Person } from "./players";

export type SentInk = "frost" | "lipstick" | "paper" | "mist";

export interface SentLine {
  card: Card;
  /** The words printed on the card. */
  words: string;
  to: Person;
  /** The stamp. */
  result: string;
  ink: SentInk;
  /** The whole line, said in plain words. */
  label: string;
  /** The player had left, so the card never reached them. */
  gone: boolean;
}

/** The words printed on a card, such as "Movie night?" or "I'm out.". */
export const cardWords = (card: Card) =>
  card.kind === "activity"
    ? GAME_CONFIG.activities[card.activity].line
    : GAME_CONFIG.specialCards[card.kind].line;

const RESULTS: Record<
  SentCard["outcome"],
  { result: string; ink: SentInk; said: string }
> = {
  accepted: { result: "Accepted", ink: "frost", said: "accepted" },
  rejected: { result: "Rejected", ink: "lipstick", said: "rejected" },
  // "I'm out." has no answer: the link is simply over.
  applied: { result: "Link over", ink: "paper", said: "the link is over" },
  void: { result: "Left", ink: "mist", said: "they left the game" },
  pending: { result: "Waiting", ink: "mist", said: "waiting" },
};

/** Your cards from this round, in the order you sent them. */
export function sentThisRound(view: RoomView): SentCard[] {
  const game = view.game;
  if (!game) return [];
  return game.history.filter(
    (card) => card.round === game.round && card.from === view.playerId,
  );
}

/** One line per card you sent this round. */
export function sentLines(view: RoomView): SentLine[] {
  const all = people(view);
  return sentThisRound(view).flatMap((card) => {
    const to = all.get(card.to);
    if (!to) return [];
    const { result, ink, said } = RESULTS[card.outcome];
    const words = cardWords(card.card);
    return [
      {
        card: card.card,
        words,
        to,
        result,
        ink,
        label: `${words} to ${to.name}: ${said}`,
        gone: card.outcome === "void",
      },
    ];
  });
}
