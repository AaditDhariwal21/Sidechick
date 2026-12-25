// Discussion: first the results of the cards you sent, then the public board
// on every phone, and End discussion.

import type { RoomView } from "@sidechick/shared";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { boardEntries, isMine, signed, type BoardEntry } from "../../game/board";
import {
  historySummary,
  historyWith,
  type HistoryEntry,
  type HistoryResult,
} from "../../game/history";
import { metersOf, type Person } from "../../game/players";
import { sentLines, type SentLine } from "../../game/sent";
import { serverTime } from "../../net/clock";
import { useGame, useSession } from "../../state/context";
import { errorMessage } from "../../state/messages";
import { AwayLine } from "../../ui/AwayTag";
import { Button } from "../../ui/Button";
import { CardThumb } from "../../ui/Card";
import { Dialog } from "../../ui/Dialog";
import { CrossIcon, LockIcon, TickIcon } from "../../ui/icons";
import { Meter } from "../../ui/Meter";
import { Photo } from "../../ui/Photo";
import { useSteadyTap } from "../../ui/useSteadyTap";
import { GameShell, useNotices } from "./GameShell";
import { SENT_TITLE, SentCardsButton, SentList } from "./SentCards";
import { PlayerNote } from "./YourNotes";

export function Discussion({ view }: { view: RoomView }) {
  const lines = sentLines(view);
  // The server gives every phone the same results window before the talking.
  const showing = useUntil(view.timing?.flipEndsAt ?? null);
  // Skipping is this phone's own: nobody else's timing changes.
  const [skipped, setSkipped] = useState(false);
  const skip = useCallback(() => setSkipped(true), []);
  const results = showing && !skipped;
  // A player's panel opens from their row on the board, or from Your Notes.
  const [person, setPerson] = useState<Person | null>(null);
  const closePerson = useCallback(() => setPerson(null), []);
  // One header for both, so a menu or panel opened during the results stays
  // open when the board takes over.
  return (
    <GameShell
      view={view}
      prompt={results ? "" : "Talk it over"}
      onPerson={setPerson}
    >
      {results ? (
        <Results lines={lines} onSkip={skip} />
      ) : (
        <Board view={view} lines={lines} onOpen={setPerson} />
      )}
      {person && <PlayerDetail view={view} person={person} onClose={closePerson} />}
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

// --- Cards you sent ------------------------------------------------------

/** With no cards sent, the message shows this long before the board. */
export const NOTHING_SENT_MS = 2000;

/**
 * How each card you sent did, one line after another. The button at the bottom
 * goes straight to the board. Nothing else skips, so a tap that closes a panel
 * never does.
 */
function Results({ lines, onSkip }: { lines: SentLine[]; onSkip(): void }) {
  const title = useId();
  const nothing = lines.length === 0;
  useEffect(() => {
    if (!nothing) return;
    const timer = setTimeout(onSkip, NOTHING_SENT_MS);
    return () => clearTimeout(timer);
  }, [onSkip, nothing]);

  return (
    <section
      aria-labelledby={title}
      className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto pt-3 pb-2"
    >
      <h2
        id={title}
        className="text-center font-display text-title leading-tight"
      >
        {SENT_TITLE}
      </h2>
      {nothing ? (
        <p className="mt-6 text-center text-lead text-mist">
          You didn&rsquo;t send any cards
        </p>
      ) : (
        <SentList lines={lines} className="mt-3" />
      )}
      <button
        type="button"
        onClick={onSkip}
        className="mt-auto shrink-0 rounded-full px-4 pt-3 pb-1 text-lead font-bold text-mist underline underline-offset-4"
      >
        Skip to the board
      </button>
    </section>
  );
}

// --- The board --------------------------------------------------------------------

function Board({
  view,
  lines,
  onOpen,
}: {
  view: RoomView;
  lines: SentLine[];
  onOpen(person: Person): void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const tap = useSteadyTap(scroller);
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
            <SentCardsButton lines={lines} />
          </div>
        )}
        <h2 className="sr-only">This round&rsquo;s changes</h2>
        <ul className="board-grid" aria-label="Board">
          {entries.map((entry) => (
            <li key={entry.person.id}>
              <BoardRow
                entry={entry}
                mine={isMine(view, entry.person.id)}
                onOpen={(event) => tap.steady(event) && onOpen(entry.person)}
              />
            </li>
          ))}
        </ul>
      </div>
      <EndDiscussion view={view} />
    </>
  );
}

/** One player's row. How to play shows two of them. */
export function BoardRow({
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

/**
 * One other player: your note on them, their public meters, and your history.
 * From your own row: only your meters with everyone.
 */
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
  const mine = isMine(view, person.id);
  const meters = metersOf(view, person.id);
  const [yours, theirs] = historySummary(game, person.id);
  return (
    <Dialog
      wide="extra"
      scrolls={false}
      onClose={onClose}
      label={mine ? "Your meters" : `${person.name}: meters and history`}
      title={
        <span className="flex items-center gap-3">
          <Photo {...person} tilt={-3} className="w-12 shrink-0" />
          <span className="min-w-0 truncate">{mine ? "You" : person.name}</span>
        </span>
      }
    >
      {!mine && (
        <div className="mb-3 flex shrink-0 items-center gap-3">
          <span className="text-[18px] font-bold sm:text-[21px]">Your note</span>
          <PlayerNote view={view} person={person} />
        </div>
      )}
      {/* Each part scrolls on its own if it must; its heading stays put. The
          history gets the room, so all ten rounds can be read. */}
      <section
        aria-labelledby="detail-meters"
        className={`flex min-h-0 flex-col ${mine ? "" : "max-h-[max(8rem,38dvh-6rem)] shrink-0"}`}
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
          className="mt-3 flex min-h-[9rem] flex-1 flex-col border-t-2 border-velvet-light pt-3"
        >
          <h3 id="detail-history" className="shrink-0 font-display text-lead">
            Your history with {person.name}
          </h3>
          <p className="mt-1 flex shrink-0 items-center gap-1.5 text-caption text-marquee">
            <LockIcon className="w-3.5 shrink-0" />
            Only you can see this.
          </p>
          <p data-summary className="mt-1 shrink-0 text-caption font-bold">
            {/* On a narrow screen it breaks between the two, never inside one. */}
            <span className="whitespace-nowrap">{yours}</span> ·{" "}
            <span className="whitespace-nowrap">{theirs}</span>
          </p>
          <ol
            data-history
            tabIndex={0}
            aria-label={`Rounds with ${person.name}`}
            className="mt-2 min-h-0 space-y-2.5 overflow-y-auto overscroll-contain pr-1"
          >
            {historyWith(game, person.id).map(({ round, entries }) => (
              <li key={round}>
                <h4 className="text-caption font-bold text-mist">Round {round}</h4>
                {/* Every round has the same shape: yours, then theirs. With
                    room, the two sit side by side in two lined-up columns. */}
                <ul className="mt-1 grid gap-1 sm:grid-cols-2">
                  {entries.map((entry) => (
                    <HistoryRow key={entry.who} entry={entry} />
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </section>
      )}
    </Dialog>
  );
}

const INKS: Record<HistoryResult["ink"], string> = {
  frost: "text-frost",
  lipstick: "text-lipstick",
  paper: "text-paper",
  mist: "text-mist",
};

/**
 * "You sent [card] Movies — [tick] Accepted". The words say who sent it; the
 * lighter band and paper edge of your own cards only help to scan. Nothing sent
 * is a short quiet row.
 */
function HistoryRow({ entry: { mine, who, sent } }: { entry: HistoryEntry }) {
  const side = mine ? "mine" : "theirs";
  if (!sent)
    return (
      <li
        data-entry={side}
        className="flex items-center border-l-4 border-transparent py-1 pr-2 pl-2 text-caption leading-tight text-mist"
      >
        {who} —
      </li>
    );
  const { text, mark, ink } = sent.result;
  const Mark = mark === "tick" ? TickIcon : mark === "cross" ? CrossIcon : null;
  return (
    <li
      data-entry={side}
      className={`flex min-w-0 flex-wrap items-center gap-x-1.5 rounded-[3px] border-l-4 py-1 pr-2 pl-2 text-[14px] leading-tight ${
        mine ? "border-paper bg-paper/15" : "border-velvet-light bg-night/50"
      }`}
    >
      <span className="w-[4.1rem] shrink-0">{who}</span>{" "}
      <CardThumb card={sent.card} className="mr-1 w-5 shrink-0" />
      <span className="font-bold">{sent.name}</span>{" "}
      <span className={`flex items-center gap-1 font-bold whitespace-nowrap ${INKS[ink]}`}>
        <span className="text-mist">—</span>{" "}
        {Mark && <Mark className="w-3.5 shrink-0" />}
        {text}
      </span>
    </li>
  );
}
