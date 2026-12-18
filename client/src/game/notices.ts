// Short notes that come and go during a game: someone left, you are the host
// now, a card did not go. Every note looks the same, whatever it says, so
// nobody nearby can tell a private one from a public one.

import { createStore } from "zustand/vanilla";

export interface Note {
  id: number;
  text: string;
}

/** How long a note stays, unless tapped away. */
export const NOTE_MS = 5000;
/** Older notes go when there are more than this. */
const MOST = 3;

export function createNotices() {
  let next = 1;
  const store = createStore<{ notes: Note[] }>()(() => ({ notes: [] }));
  return {
    store,
    /** Adds a note. Returns its id. */
    say(text: string): number {
      const id = next++;
      store.setState(({ notes }) => ({
        notes: [...notes, { id, text }].slice(-MOST),
      }));
      return id;
    },
    dismiss(id: number) {
      store.setState(({ notes }) => ({
        notes: notes.filter((n) => n.id !== id),
      }));
    },
    clear() {
      store.setState({ notes: [] });
    },
  };
}

export type Notices = ReturnType<typeof createNotices>;
