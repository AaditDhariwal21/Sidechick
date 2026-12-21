// "Your Notes": one private guess per player, as a tag. They live on this
// phone only and are never sent anywhere. (The notes that slide in under the
// header are something else: see notices.ts.)

import type { PlayerId, Role, RoomView } from "@sidechick/shared";
import { activePlayers, type Person } from "./players";

/** Every tag there is, with the words on its pill. */
export const NOTE_TAGS = {
  partner: "Partner?",
  notPartner: "Not my partner",
  committed: "Committed",
  sidechick: "Sidechick",
  heartbreaker: "Heartbreaker",
} as const;

export type NoteTag = keyof typeof NOTE_TAGS;

/**
 * The tags each role chooses from, in order. The only place they are set. A game
 * has one Sidechick at most, so the Sidechick knows nobody else is one.
 */
export const NOTE_OPTIONS: Record<Role, readonly NoteTag[]> = {
  committed: ["partner", "notPartner", "sidechick", "heartbreaker"],
  sidechick: ["committed", "heartbreaker"],
  heartbreaker: ["committed", "sidechick", "heartbreaker"],
};

export interface YourNotes {
  /** The game they belong to. Empty when there is none. */
  game: string;
  /** At most one tag per player. */
  tags: Record<PlayerId, NoteTag>;
}

export const NO_NOTES: YourNotes = { game: "", tags: {} };

/**
 * This phone's seat in the game being played, or null when there is none. The
 * server gives games no id, and a room keeps its code and players from one game
 * to the next. What tells games apart is the lobby between them, where there is
 * no game: notes are cleared there.
 */
export const gameKey = (view: RoomView): string | null =>
  view.game ? `${view.code}:${view.playerId}` : null;

/** The notes with this player's tag set, or cleared with null. */
export function withTag(notes: YourNotes, id: PlayerId, tag: NoteTag | null): YourNotes {
  const { [id]: _before, ...others } = notes.tags;
  return { ...notes, tags: tag === null ? others : { ...others, [id]: tag } };
}

/** Who can have a note: everyone else still in the game, alphabetical. */
export const notedPlayers = (view: RoomView): Person[] =>
  activePlayers(view).filter((p) => p.id !== view.playerId);

/** Notes read back from storage, or null if they are not notes. */
export function readNotes(value: unknown): YourNotes | null {
  if (typeof value !== "object" || value === null) return null;
  const { game, tags } = value as Partial<Record<keyof YourNotes, unknown>>;
  if (typeof game !== "string" || typeof tags !== "object" || tags === null) return null;
  return {
    game,
    tags: Object.fromEntries(
      Object.entries(tags).filter(([, tag]) => typeof tag === "string" && Object.hasOwn(NOTE_TAGS, tag)),
    ),
  };
}
