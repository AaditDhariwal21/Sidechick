// Discussion: first the results of the cards you sent, then the public board
// on every phone, and End discussion.

import type { RoomView } from "@sidechick/shared";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from "react";
import { boardEntries, signed, type BoardEntry } from "../../game/board";
import { historyWith } from "../../game/history";
import { metersOf, type Person } from "../../game/players";
import { sentLines, type SentLine } from "../../game/sent";
import { serverTime } from "../../net/clock";
import { useGame, useSession } from "../../state/context";
import { errorMessage } from "../../state/messages";
import { AwayLine } from "../../ui/AwayTag";
import { Button } from "../../ui/Button";
import { CardThumb } from "../../ui/Card";
import { Dialog } from "../../ui/Dialog";
import { LockIcon } from "../../ui/icons";
import { Meter } from "../../ui/Meter";
import { Photo } from "../../ui/Photo";
import { Stamp } from "../../ui/Stamp";
import { useSteadyTap } from "../../ui/useSteadyTap";
import { GameShell, useNotices } from "./GameShell";

export function Discussion({ view }: { view: RoomView }) {
  const lines = sentLines(view);
  // The server gives every phone the same results window before the talking.
  const showing = useUntil(view.timing?.flipEndsAt ?? null);
  // Skipping is this phone's own: nobody else's timing changes.
  const [skipped, setSkipped] = useState(false);
  const skip = useCallback(() => setSkipped(true), []);
  const results = showing && !skipped;
  // One header for both, so a menu or panel opened during the results stays
  // open when the board takes over.
  return (
    <GameShell
      view={view}
      prompt={results ? "Tap anywhere to skip" : "Talk it over"}
    >
      {results ? (
        <Results lines={lines} onSkip={skip} />
      ) : (
        <Board view={view} lines={lines} />
      )}
    </GameShell>
  );
}

/** True until the server's clock reaches `until`. */
function useUntil(until: number | null): boolean {
  const offset = useGame((state) => state.offset);
  const [before, setBefore] = useState(
    () => until !== null && serverTime(offset) < until,
  );
  useEffect(() => {
    if (until === null) return;
    const wait = until - serverTime(offset);
    if (wait <= 0) return setBefore(false);
    const timer = setTimeout(() => setBefore(false), wait);
    return () => clearTimeout(timer);
  }, [until, offset]);
  return before;
}

// --- Your cards this round ------------------------------------------------------

/** With no cards sent, the message shows this long before the board. */
export const NOTHING_SENT_MS = 2000;

const SKIP_KEYS = new Set(["Enter", " ", "Escape"]);

/**
 * How each card you sent did, one line after another. A tap or click anywhere,
 * or Enter, Space or Escape, goes straight to the board.
 */
function Results({ lines, onSkip }: { lines: SentLine[]; onSkip(): void }) {
  const title = useId();
  useEffect(() => {
    // Not the header's own buttons, nor anything they open.
    const own = (target: EventTarget | null) =>
      target instanceof Element &&
      target.closest("button, a, input, [role=dialog], [role=menu]") !== null;
    const onClick = (event: globalThis.MouseEvent) => {
      if (!own(event.target)) onSkip();
    };
    const onKey = (event: KeyboardEvent) => {
      if (!SKIP_KEYS.has(event.key) || own(event.target)) return;
      if (document.querySelector("[role=dialog]")) return;
      event.preventDefault();
      onSkip();
    };
    document.addEventListener("click", onClick);
    window.addEventListener("keydown", onKey);
    const timer =
      lines.length === 0 ? setTimeout(onSkip, NOTHING_SENT_MS) : undefined;
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKey);
      clearTimeout(timer);
    };
  }, [onSkip, lines.length]);

  return (
    <section
      aria-labelledby={title}
      className="flex min-h-0 flex-1 cursor-pointer flex-col items-center overflow-y-auto pt-3 pb-2"
    >
      <h2
        id={title}
        className="text-center font-display text-title leading-tight"
      >
        Your cards this round
      </h2>
      {lines.length === 0 ? (
        <p className="mt-6 text-center text-lead text-mist">
          You didn&rsquo;t send any cards
        </p>
      ) : (
        <SentList lines={lines} className="mt-3" />
      )}
      <button
        type="button"
        onClick={onSkip}
        className="mt-auto shrink-0 rounded-full px-4 pt-3 pb-1 text-caption font-bold text-mist underline underline-offset-4"
      >
        Skip to the board
      </button>
    </section>
  );
}

/** One line per card: the card, who it went to, and a stamp with the answer. */
function SentList({
  lines,
  still = false,
  className = "",
}: {
  lines: SentLine[];
  /** Shown again from the board: no need to deal it out. */
  still?: boolean;
  className?: string;
}) {
  return (
    <ul
      aria-label="Cards you sent"
      className={`sent-list ${still ? "is-still" : ""} ${className}`}
    >
      {lines.map((line, i) => (
        <li
          key={line.to.id}
          aria-label={line.label}
          className="sent-line"
          style={{ "--i": i } as CSSProperties}
        >
          <CardThumb card={line.card} className="sent-card" />
          <div
            className={`sent-photo ${line.gone ? "opacity-50" : ""}`}
            aria-hidden
          >
            <Photo {...line.to} name="" tilt={-2} />
          </div>
          <div className="min-w-0 flex-1" aria-hidden>
            <p className="sent-name truncate font-bold">{line.to.name}</p>
            <p className="text-caption leading-tight text-mist">{line.words}</p>
          </div>
          <Stamp ink={line.ink} className="sent-stamp shrink-0">
            {line.result}
          </Stamp>
        </li>
      ))}
    </ul>
  );
}

// --- The board --------------------------------------------------------------------

function Board({ view, lines }: { view: RoomView; lines: SentLine[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  const tap = useSteadyTap(scroller);
  const [open, setOpen] = useState<Person | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const [yours, setYours] = useState(false);
  const closeYours = useCallback(() => setYours(false), []);
  const entries = boardEntries(view);

  return (
    <>
      <div
        ref={scroller}
        data-scroller
        onScroll={tap.onScroll}
        onPointerDownCapture={tap.onPointerDownCapture}
        className="-mx-3 min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-2 pb-3 select-none @xl:-mx-6 @xl:px-6"
      >
        {lines.length > 0 && (
          <div className="mx-auto mb-2 flex max-w-[1700px] justify-end">
            <button
              type="button"
              onClick={() => setYours(true)}
              className="flex items-center gap-1.5 rounded-full bg-velvet py-1.5 pr-3.5 pl-2 text-caption font-bold text-paper outline-2 outline-velvet-light hover:bg-velvet-light"
            >
              <CardThumb card={lines[0]!.card} className="w-5" />
              Your cards
            </button>
          </div>
        )}
        <h2 className="sr-only">This round&rsquo;s changes</h2>
        <ul className="board-grid" aria-label="Board">
          {entries.map((entry) => (
            <li key={entry.person.id}>
              <BoardRow
                entry={entry}
                mine={entry.person.id === view.playerId}
                onOpen={(event) => tap.steady(event) && setOpen(entry.person)}
              />
            </li>
          ))}
        </ul>
      </div>
      <EndDiscussion view={view} />
      {open && <PlayerDetail view={view} person={open} onClose={close} />}
      {yours && (
        <Dialog wide title="Your cards this round" onClose={closeYours}>
          <SentList lines={lines} still />
        </Dialog>
      )}
    </>
  );
}

function BoardRow({
  entry,
  mine,
  onOpen,
}: {
  entry: BoardEntry;
  mine: boolean;
  onOpen(event: MouseEvent): void;
}) {
  const { person, lines, more } = entry;
  return (
    <button
      type="button"
      onClick={onOpen}
      data-row={person.id}
      aria-label={`${person.name}${mine ? " (you)" : ""}: open meters and history`}
      className={`board-row ${mine ? "is-mine" : ""}`}
    >
      <div className="relative w-14 shrink-0">
        <Photo {...person} tilt={mine ? 1.5 : -1.5} />
      </div>
      <div className="board-changes">
        {/* Too long for a band across so small a print. */}
        {person.away && <AwayLine />}
        {lines.length === 0 ? (
          <p className="text-caption text-mist">No change this round</p>
        ) : (
          lines.map((line) => (
            <div key={line.other.id} className="board-line">
              <span className="truncate text-caption font-bold">
                {line.other.name}
              </span>
              <span
                className={`text-right font-display text-[15px] leading-none ${line.change > 0 ? "text-mint" : "text-lipstick"}`}
              >
                {signed(line.change)}
              </span>
              <MovingMeter
                from={line.from}
                to={line.to}
                name={`${person.name} and ${line.other.name}`}
              />
            </div>
          ))
        )}
        {more > 0 && (
          <p className="text-caption font-bold text-mist">+{more} more</p>
        )}
      </div>
    </button>
  );
}

/** A meter that slides from last round's value to this round's. */
function MovingMeter({
  from,
  to,
  name,
}: {
  from: number;
  to: number;
  name: string;
}) {
  const [value, setValue] = useState(from);
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      requestAnimationFrame(() => setValue(to)),
    );
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return <Meter value={value} name={name} />;
}

function EndDiscussion({ view }: { view: RoomView }) {
  const session = useSession();
  const notices = useNotices();
  const ready = view.ready;
  const [asking, setAsking] = useState<boolean | null>(null);
  const you = asking ?? ready?.you ?? false;

  const toggle = async () => {
    if (asking !== null) return;
    const next = !you;
    setAsking(next);
    const error = await session.setReady(next);
    setAsking(null);
    if (error) notices.say(errorMessage(error));
  };

  return (
    <div className="-mx-3 shrink-0 border-t-2 border-velvet bg-night px-3 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] @xl:-mx-6 @xl:px-6">
      <div className="mx-auto flex max-w-lg items-center gap-4">
        <div className="flex-1">
          <Button
            look={you ? "secondary" : "primary"}
            aria-pressed={you}
            onClick={() => void toggle()}
          >
            {you ? "Ready! Tap to undo" : "End discussion"}
          </Button>
        </div>
        {ready && (
          <p
            className="w-16 shrink-0 text-center leading-none"
            aria-live="polite"
          >
            <span className="block font-display text-title">
              {ready.ready}/{ready.needed}
            </span>
            <span className="text-caption text-mist">ready</span>
          </p>
        )}
      </div>
    </div>
  );
}

// --- Player detail ----------------------------------------------------------------

function PlayerDetail({
  view,
  person,
  onClose,
}: {
  view: RoomView;
  person: Person;
  onClose(): void;
}) {
  const game = view.game!;
  const mine = person.id === view.playerId;
  const meters = metersOf(view, person.id);
  const rounds = mine ? [] : historyWith(game, person.id, person.name);
  return (
    <Dialog
      wide
      scrolls={false}
      onClose={onClose}
      label={mine ? "Your meters" : `${person.name}: meters and history`}
      title={
        <span className="flex items-center gap-3">
          <Photo {...person} tilt={-3} className="w-12 shrink-0" />
          {mine ? "You" : person.name}
        </span>
      }
    >
      {/* Each part scrolls on its own if it must; its heading stays put. The
          history gets the room, so all ten rounds can be read. */}
      <section
        aria-labelledby="detail-meters"
        className={`flex min-h-0 flex-col ${mine ? "" : "max-h-[38dvh] shrink-0"}`}
      >
        <h3 id="detail-meters" className="shrink-0 font-display text-lead">
          {mine ? "Your meters" : "Their meters"}
        </h3>
        <ul className="mt-2 grid min-h-0 gap-x-6 gap-y-1.5 overflow-y-auto overscroll-contain pr-1 sm:grid-cols-2">
          {meters.map(({ person: other, meter }) => (
            <li
              key={other.id}
              className="grid grid-cols-[6.5rem_1fr] items-center gap-2"
            >
              <span className="truncate text-caption font-bold">
                {other.id === view.playerId ? "You" : other.name}
              </span>
              <Meter value={meter} name={other.name} />
            </li>
          ))}
        </ul>
      </section>
      {!mine && (
        <section
          aria-labelledby="detail-history"
          className="mt-4 flex min-h-[9rem] flex-1 flex-col border-t-2 border-velvet-light pt-4"
        >
          <h3 id="detail-history" className="shrink-0 font-display text-lead">
            Your history with {person.name}
          </h3>
          <p className="mt-1 flex shrink-0 items-center gap-1.5 text-caption text-marquee">
            <LockIcon className="w-3.5 shrink-0" />
            Only you can see this.
          </p>
          <ol
            data-history
            tabIndex={0}
            aria-label={`Rounds with ${person.name}`}
            className="mt-2 min-h-0 space-y-2 overflow-y-auto overscroll-contain pr-1"
          >
            {rounds.map((round) => (
              <li key={round.round} className="bg-night/50 px-3 py-2">
                <p className="text-caption font-bold text-mist">
                  Round {round.round}
                </p>
                <p>{round.mine}</p>
                <p>{round.theirs}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </Dialog>
  );
}
