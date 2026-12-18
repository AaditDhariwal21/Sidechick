// Your private history with one other player, for the player detail panel.
// Only card types and answers: never plus or minus amounts.

import {
  GAME_CONFIG,
  type Card,
  type PlayerId,
  type PlayerView,
  type SentCard,
} from "@sidechick/shared";

export interface HistoryRound {
  round: number;
  /** You to them. */
  mine: string;
  /** Them to you. */
  theirs: string;
}

const cardName = (card: Card) =>
  card.kind === "activity"
    ? GAME_CONFIG.activities[card.activity].name
    : `"${GAME_CONFIG.specialCards[card.kind].line}"`;

/** What came of a card, as the sender (`you`) or the receiver (`them`) says it. */
function answer(card: SentCard, by: "them" | "you"): string {
  switch (card.outcome) {
    case "accepted":
      return by === "you" ? "you accepted" : "accepted";
    case "rejected":
      return by === "you" ? "you rejected" : "rejected";
    case "void":
      return "didn't count";
    default:
      return "waiting";
  }
}

/** "You sent Movies, accepted", "You're out", or "You sent —". */
export function mineLine(card: SentCard | undefined): string {
  if (!card) return "You sent —";
  if (card.card.kind === "breakup") return "You're out";
  return `You sent ${cardName(card.card)}, ${answer(card, "them")}`;
}

/** "Riya sent Food, you rejected", "They're out", or "Riya sent —". */
export function theirsLine(name: string, card: SentCard | undefined): string {
  if (!card) return `${name} sent —`;
  if (card.card.kind === "breakup") return "They're out";
  return `${name} sent ${cardName(card.card)}, ${answer(card, "you")}`;
}

/**
 * Two lines per round, newest round first, from round 1 to the current one.
 * Only rounds already resolved: the history is shown in the discussion.
 */
export function historyWith(
  game: PlayerView,
  other: PlayerId,
  otherName: string,
): HistoryRound[] {
  const me = game.playerId;
  const rounds: HistoryRound[] = [];
  for (let round = game.round; round >= 1; round--) {
    const cards = game.history.filter((c) => c.round === round);
    rounds.push({
      round,
      mine: mineLine(cards.find((c) => c.from === me && c.to === other)),
      theirs: theirsLine(
        otherName,
        cards.find((c) => c.from === other && c.to === me),
      ),
    });
  }
  return rounds;
}
