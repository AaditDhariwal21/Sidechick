// "Cards you sent": this round's cards, one per row. The same list on the
// results screen after the accept phase, and in the panel opened from the
// accept phase and the board. Only your own cards, so nothing here says who
// sent cards to you.

import { useCallback, useState, type CSSProperties } from "react";
import type { SentLine } from "../../game/sent";
import { CardThumb } from "../../ui/Card";
import { Dialog } from "../../ui/Dialog";
import { Photo } from "../../ui/Photo";
import { Stamp } from "../../ui/Stamp";

export const SENT_TITLE = "Cards you sent";

/**
 * One row per card: its picture and line, "to", the player's photo and full
 * name, and the answer in a space of its own at the end: a stamp, or
 * "Waiting" before the answers are known. On a narrow screen the player goes
 * under the card's line and the answer, with the whole width for the name.
 */
export function SentList({
  lines,
  still = false,
  className = "",
}: {
  lines: SentLine[];
  /** Shown again from a button: no need to deal it out. */
  still?: boolean;
  className?: string;
}) {
  return (
    <ul
      aria-label={SENT_TITLE}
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
          <span className="sent-words" aria-hidden>
            {line.words}
          </span>
          <span className="sent-to" aria-hidden>
            <span className="sent-to-word">to</span>
            <span className={`sent-photo ${line.gone ? "opacity-50" : ""}`}>
              <Photo {...line.to} name="" tilt={-2} />
            </span>
            <span className="sent-name">{line.to.name}</span>
          </span>
          <div className="sent-result" aria-hidden>
            {line.waiting ? (
              <span className="sent-waiting">Waiting</span>
            ) : (
              <Stamp ink={line.ink} className="sent-stamp">
                {line.result}
              </Stamp>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

/**
 * A button that opens this round's list in a panel, closed by a tap
 * outside or Escape. Nothing shows if you sent no cards.
 */
export function SentCardsButton({ lines }: { lines: SentLine[] }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  if (lines.length === 0) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-velvet py-2 pr-4.5 pl-2.5 text-[15px] leading-none font-bold whitespace-nowrap text-paper outline-2 outline-velvet-light hover:bg-velvet-light"
      >
        <CardThumb card={lines[0]!.card} className="w-6" />
        {SENT_TITLE}
      </button>
      {open && (
        <Dialog wide title={SENT_TITLE} onClose={close}>
          <SentList lines={lines} still />
        </Dialog>
      )}
    </>
  );
}
