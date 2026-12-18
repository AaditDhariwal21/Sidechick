// Discussion: first the flip, where each card you sent turns over to show how
// it did, then the public board on every phone, and End discussion.

import type { RoomView, SentCard } from "@sidechick/shared";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";
import { boardEntries, signed, type BoardEntry } from "../../game/board";
import { historyWith } from "../../game/history";
import { metersOf, people, type Person } from "../../game/players";
import { serverTime } from "../../net/clock";
import { useGame, useSession } from "../../state/context";
import { errorMessage } from "../../state/messages";
import { AwayLine } from "../../ui/AwayTag";
import { Button } from "../../ui/Button";
import { CardFace } from "../../ui/Card";
import { Dialog } from "../../ui/Dialog";
import { CrossIcon, LockIcon, TickIcon } from "../../ui/icons";
import { Meter } from "../../ui/Meter";
import { Photo } from "../../ui/Photo";
import { useSteadyTap } from "../../ui/useSteadyTap";
import { GameShell, useNotices } from "./GameShell";

export function Discussion({ view }: { view: RoomView }) {
  const game = view.game!;
  const sent = game.history.filter(
    (c) => c.round === game.round && c.from === view.playerId,
  );
  const flipping = useUntil(view.timing?.flipEndsAt ?? null);
  // Nothing sent, nothing to flip: straight to the board.
  if (flipping && sent.length > 0) return <ResultsFlip view={view} sent={sent} />;
  return <Board view={view} />;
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

// --- The flip ---------------------------------------------------------------------

function ResultsFlip({ view, sent }: { view: RoomView; sent: SentCard[] }) {
  const all = people(view);
  return (
    <GameShell view={view} prompt="How your cards did">
      <div className="grid min-h-0 flex-1 place-items-center overflow-y-auto py-4">
        <ul className="flip-grid" aria-label="Cards you sent">
          {sent.map((card, i) => {
            const target = all.get(card.to);
            return (
              target && (
                <li
                  key={card.to}
                  style={{ "--delay": `${450 + i * 160}ms` } as CSSProperties}
                >
                  <FlipCard card={card} target={target} />
                </li>
              )
            );
          })}
        </ul>
      </div>
    </GameShell>
  );
}

function FlipCard({ card, target }: { card: SentCard; target: Person }) {
  const result = RESULTS[card.outcome] ?? RESULTS.pending;
  return (
    <div className="flip" aria-label={`${target.name}: ${result.text}`}>
      <div className="flip-inner">
        <div className="flip-side" aria-hidden>
          <CardFace card={card.card} />
        </div>
        <div className="flip-side flip-back">
          <Photo {...target} tilt={-2} className="w-[78%]" />
          <p
            className={`mt-2 flex items-center justify-center gap-1 font-display text-[max(14px,12cqi)] leading-none ${result.ink}`}
          >
            {result.icon}
            {result.text}
          </p>
        </div>
      </div>
    </div>
  );
}

const RESULTS: Record<
  SentCard["outcome"],
  { text: string; ink: string; icon: ReactNode }
> = {
  accepted: {
    text: "Accepted",
    ink: "text-frost",
    icon: <TickIcon className="w-[1.1em] shrink-0" />,
  },
  rejected: {
    text: "Rejected",
    ink: "text-lipstick",
    icon: <CrossIcon className="w-[1.1em] shrink-0" />,
  },
  // "I'm out." has no answer: it is simply done.
  applied: { text: "Done", ink: "text-paper", icon: null },
  void: { text: "Left the game", ink: "text-mist", icon: null },
  pending: { text: "Waiting", ink: "text-mist", icon: null },
};

// --- The board --------------------------------------------------------------------

function Board({ view }: { view: RoomView }) {
  const scroller = useRef<HTMLDivElement>(null);
  const tap = useSteadyTap(scroller);
  const [open, setOpen] = useState<Person | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const entries = boardEntries(view);

  return (
    <GameShell view={view} prompt="Talk it over">
      <div
        ref={scroller}
        data-scroller
        onScroll={tap.onScroll}
        onPointerDownCapture={tap.onPointerDownCapture}
        className="-mx-3 min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-2 pb-3 select-none @xl:-mx-6 @xl:px-6"
      >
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
    </GameShell>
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
function MovingMeter({ from, to, name }: { from: number; to: number; name: string }) {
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
          <p className="w-16 shrink-0 text-center leading-none" aria-live="polite">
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
      onClose={onClose}
      label={mine ? "Your meters" : `${person.name}: meters and history`}
      title={
        <span className="flex items-center gap-3">
          <Photo {...person} tilt={-3} className="w-12 shrink-0" />
          {mine ? "You" : person.name}
        </span>
      }
    >
      <section aria-labelledby="detail-meters">
        <h3 id="detail-meters" className="font-bold">
          {mine ? "Your meters with everyone" : `${person.name}'s meters with everyone`}
        </h3>
        <ul className="mt-2 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
          {meters.map(({ person: other, meter }) => (
            <li key={other.id} className="grid grid-cols-[6.5rem_1fr] items-center gap-2">
              <span className="truncate text-caption font-bold">
                {other.id === view.playerId ? "You" : other.name}
              </span>
              <Meter value={meter} name={other.name} />
            </li>
          ))}
        </ul>
      </section>
      {!mine && (
        <section aria-labelledby="detail-history" className="mt-5">
          <h3 id="detail-history" className="font-bold">
            Your history with {person.name}
          </h3>
          <p className="mt-1 flex items-center gap-1.5 text-caption text-marquee">
            <LockIcon className="w-3.5 shrink-0" />
            Only you can see this.
          </p>
          <ol className="mt-2 space-y-2">
            {rounds.map((round) => (
              <li key={round.round} className="bg-night/50 px-3 py-2">
                <p className="text-caption font-bold text-mist">Round {round.round}</p>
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

