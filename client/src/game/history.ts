// Your private history with one other player, for the player detail panel.
// Only card types and answers: never plus or minus amounts.

import {
  GAME_CONFIG,
  type Card,
  type PlayerId,
  type PlayerView,
  type SentCard,
} from "@sidechick/shared";

/** What came of a card, in words, with its mark and its color. */
export interface HistoryResult {
  text: string;
  mark: "tick" | "cross" | null;
  ink: "frost" | "lipstick" | "paper" | "mist";
}

export interface HistoryEntry {
  /** Whether you sent it. */
  mine: boolean;
  /** "You sent" or "They sent". */
  who: string;
  /** Null when nothing was sent that way in the round. */
  sent: { card: Card; name: string; result: HistoryResult } | null;
}

export interface HistoryRound {
  round: number;
  /** You to them, then them to you. */
  entries: HistoryEntry[];
}

const cardName = (card: Card) =>
  card.kind === "activity"
    ? GAME_CONFIG.activities[card.activity].name
    : `"${GAME_CONFIG.specialCards[card.kind].line}"`;

/** A card nobody answered in time is already "rejected" in the server's view. */
const RESULTS: Record<SentCard["outcome"], HistoryResult> = {
  accepted: { text: "Accepted", mark: "tick", ink: "frost" },
  rejected: { text: "Rejected", mark: "cross", ink: "lipstick" },
  // "I'm out." has no answer: the link is simply over.
  applied: { text: "Link over", mark: null, ink: "paper" },
  // Someone left before the round was resolved.
  void: { text: "Didn't count", mark: null, ink: "mist" },
  pending: { text: "Waiting", mark: null, ink: "mist" },
};

const entry = (mine: boolean, card: SentCard | undefined): HistoryEntry => ({
  mine,
  who: mine ? "You sent" : "They sent",
  sent: card
    ? { card: card.card, name: cardName(card.card), result: RESULTS[card.outcome] }
    : null,
});

/** The cards between you and `other`, in both directions. */
const between = (game: PlayerView, other: PlayerId) => ({
  mine: game.history.filter((c) => c.from === game.playerId && c.to === other),
  theirs: game.history.filter((c) => c.from === other && c.to === game.playerId),
});

/**
 * Two entries per round, newest round first, from round 1 to the current one.
 * Only rounds already resolved: the history is shown in the discussion.
 */
export function historyWith(game: PlayerView, other: PlayerId): HistoryRound[] {
  const { mine, theirs } = between(game, other);
  return Array.from({ length: game.round }, (_, i) => game.round - i).map((round) => ({
    round,
    entries: [
      entry(true, mine.find((c) => c.round === round)),
      entry(false, theirs.find((c) => c.round === round)),
    ],
  }));
}

/** "You sent 4 (3 accepted)" and "They sent 2 (2 accepted)". */
export function historySummary(game: PlayerView, other: PlayerId): [string, string] {
  const { mine, theirs } = between(game, other);
  const count = (who: string, cards: SentCard[]) => {
    const accepted = cards.filter((c) => c.outcome === "accepted").length;
    return `${who} sent ${cards.length}${cards.length > 0 ? ` (${accepted} accepted)` : ""}`;
  };
  return [count("You", mine), count("They", theirs)];
}
