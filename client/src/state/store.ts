// Everything the app shows comes from here. While in a room, the server's
// latest view decides the screen; before that, `local` does.

import type { RoomView } from "@sidechick/shared";
import { createStore } from "zustand/vanilla";
import { NO_NOTES, type YourNotes } from "../game/yourNotes";

/**
 * connecting: not connected yet since the page opened. offline: connected
 * before, and trying again.
 */
export type Link = "connecting" | "online" | "offline";

/** Screens before you have a seat. */
export type Local =
  | { screen: "home" }
  | { screen: "howTo" }
  /** Entering a room code. */
  | { screen: "code" }
  /** Choosing a name and look. `code` is null when creating a room. */
  | { screen: "profile"; code: string | null; error?: string | null }
  /** Getting back to a saved seat after the page opened. */
  | { screen: "returning" }
  /** Dropped out of a lobby: one tap joins it again. */
  | { screen: "dropped"; code: string }
  /** This seat was opened in another tab. */
  | { screen: "elsewhere" };

export interface GameState {
  link: Link;
  view: RoomView | null;
  /** How far the server's clock is ahead of this phone's, in milliseconds. */
  offset: number;
  local: Local;
  /** Told on the home screen, such as why you left a room. */
  notice: string | null;
  /** "Your Notes" for the game being played. Only ever on this phone. */
  notes: YourNotes;
}

export const createGameStore = (start: Partial<GameState> = {}) =>
  createStore<GameState>()(() => ({
    link: "connecting",
    view: null,
    offset: 0,
    local: { screen: "home" },
    notice: null,
    notes: NO_NOTES,
    ...start,
  }));

export type GameStore = ReturnType<typeof createGameStore>;
