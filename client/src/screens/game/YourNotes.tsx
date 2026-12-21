// "Your Notes": your private guesses about the other players, one tag each.
// Only the button is always on screen, and it is the same for every role. Tags
// show in this panel and in the player panel, nowhere else.

import type { RoomView } from "@sidechick/shared";
import type { Person } from "../../game/players";
import { notedPlayers } from "../../game/yourNotes";
import { useGame, useSession } from "../../state/context";
import { Dialog } from "../../ui/Dialog";
import { LockIcon, NotesIcon } from "../../ui/icons";
import { NoteMenu } from "../../ui/NoteMenu";
import { Photo } from "../../ui/Photo";

export const NOTES_TITLE = "Your Notes";

/**
 * Only the picture on a phone; with its name where there is room. It takes taps
 * a little past its edge.
 */
export function YourNotesButton({ onOpen }: { onOpen(): void }) {
  return (
    <button
      type="button"
      aria-label={NOTES_TITLE}
      onClick={onOpen}
      className="relative flex h-9 min-w-11 items-center justify-center gap-2 rounded-full border-2 border-velvet-light bg-velvet text-caption leading-none font-bold whitespace-nowrap hover:bg-velvet-light active:translate-y-0.5 before:absolute before:-inset-1 before:content-[''] @xl:px-4 @4xl:h-11 @4xl:text-base"
    >
      <NotesIcon className="w-5 shrink-0" />
      <span className="hidden @xl:inline">{NOTES_TITLE}</span>
    </button>
  );
}

/** The tag for one player, reading and writing this phone's notes. */
export function PlayerNote({ view, person }: { view: RoomView; person: Person }) {
  const session = useSession();
  const tag = useGame((state) => state.notes.tags[person.id] ?? null);
  return (
    <NoteMenu
      role={view.game!.self.role}
      name={person.name}
      tag={tag}
      onTag={(next) => session.note(person.id, next)}
    />
  );
}

export function YourNotesPanel({
  view,
  onPerson,
  onClose,
}: {
  view: RoomView;
  /** Discussion only: opens this player's panel, with your history. */
  onPerson?(person: Person): void;
  onClose(): void;
}) {
  return (
    <Dialog wide="extra" title={NOTES_TITLE} onClose={onClose}>
      <p className="flex items-center gap-1.5 text-caption text-marquee sm:text-base">
        <LockIcon className="w-3.5 shrink-0" />
        Only you can see this.
      </p>
      <p className="mt-1 text-caption text-mist sm:text-base">
        Tap a name&rsquo;s tag to set your guess.
        {onPerson && " Tap the name for your history."}
      </p>
      <ul aria-label="Players" className="mt-3 divide-y-2 divide-velvet-light/60">
        {notedPlayers(view).map((person) => (
          <li
            key={person.id}
            data-note={person.id}
            className="flex items-center justify-between gap-3 py-1.75 sm:gap-6 sm:py-2.5"
          >
            {onPerson ? (
              <button
                type="button"
                aria-label={`${person.name}: open meters and history`}
                onClick={() => onPerson(person)}
                className="flex min-h-12 min-w-0 items-center gap-3 text-left underline decoration-mist underline-offset-4 sm:gap-4"
              >
                <Who person={person} />
              </button>
            ) : (
              <div className="flex min-h-12 min-w-0 items-center gap-3 sm:gap-4">
                <Who person={person} />
              </div>
            )}
            <PlayerNote view={view} person={person} />
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

function Who({ person }: { person: Person }) {
  return (
    <>
      <span aria-hidden className="w-10 shrink-0 sm:w-13">
        <Photo {...person} id={undefined} name="" tilt={-2} />
      </span>
      <span className="min-w-0 truncate text-[18px] font-bold sm:text-[21px]">{person.name}</span>
    </>
  );
}
