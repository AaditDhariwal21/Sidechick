import { GAME_CONFIG, type Card } from "@sidechick/shared";

interface Target {
  /** Your meter with them. */
  meter: number;
  linked: boolean;
  /** Already sent a card by you this round. */
  used: boolean;
}

/**
 * Whether the picked card can go to this player, by the same rules the server
 * checks: "You and me?" only to someone not yet linked whose meter has reached
 * the link line, and "I'm out." only to someone linked. Nobody gets a second
 * card in a round.
 */
export function canReceive(card: Card | null, target: Target): boolean {
  if (target.used) return false;
  if (!card || card.kind === "activity") return true;
  if (card.kind === "breakup") return target.linked;
  return !target.linked && target.meter >= GAME_CONFIG.linkLine;
}
