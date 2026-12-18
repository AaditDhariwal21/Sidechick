import { useEffect } from "react";
import { useStore } from "zustand";
import { NOTE_MS, type Note, type Notices } from "../game/notices";

/**
 * Notes slide in under the header and leave on their own, or when tapped.
 * They never cover the hand or the buttons at the bottom.
 */
export function Notes({ notices }: { notices: Notices }) {
  const notes = useStore(notices.store, (state) => state.notes);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[calc(max(12px,env(safe-area-inset-top))+6.5rem)] z-[65] flex flex-col items-center gap-2 px-4 @container"
    >
      {notes.map((note) => (
        <NoteSlip key={note.id} note={note} onGone={notices.dismiss} />
      ))}
    </div>
  );
}

function NoteSlip({ note, onGone }: { note: Note; onGone(id: number): void }) {
  useEffect(() => {
    const timer = setTimeout(() => onGone(note.id), NOTE_MS);
    return () => clearTimeout(timer);
  }, [note.id, onGone]);
  return (
    <button
      type="button"
      onClick={() => onGone(note.id)}
      className="note-slip lay pointer-events-auto w-full max-w-sm bg-velvet px-4 py-2.5 text-left font-bold"
    >
      {note.text}
    </button>
  );
}
