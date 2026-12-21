import type { Role } from "@sidechick/shared";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { NOTE_OPTIONS, NOTE_TAGS, type NoteTag } from "../game/yourNotes";
import { TickIcon } from "./icons";
import { placePopover } from "./popover";

/** Each tag's own soft color, on its pill and beside its name in the list. */
const COLORS: Record<NoteTag, { pill: string; dot: string }> = {
  partner: { pill: "border-mint/60 bg-mint/25", dot: "bg-mint" },
  notPartner: { pill: "border-mist/60 bg-mist/30", dot: "bg-mist" },
  committed: { pill: "border-frost/60 bg-frost/25", dot: "bg-frost" },
  sidechick: { pill: "border-marquee/60 bg-marquee/25", dot: "bg-marquee" },
  heartbreaker: { pill: "border-lipstick/70 bg-lipstick/30", dot: "bg-lipstick" },
};

/**
 * One player's note: a pill with the tag, or a dash. It opens a short list of
 * the tags your role can use, with Clear at the end.
 */
export function NoteMenu({
  role,
  name,
  tag,
  onTag,
}: {
  role: Role;
  /** Whose note it is, for screen readers. */
  name: string;
  tag: NoteTag | null;
  onTag(tag: NoteTag | null): void;
}) {
  const pill = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button
        ref={pill}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Your note on ${name}: ${tag ? NOTE_TAGS[tag] : "none"}`}
        onClick={() => setOpen(true)}
        // It takes taps a little past its edge.
        className={`relative flex h-10 min-w-18 shrink-0 items-center justify-center gap-2 rounded-full border-2 px-3 text-[15px] leading-none font-bold whitespace-nowrap before:absolute before:-inset-1 sm:h-12 sm:min-w-24 sm:gap-2.5 sm:px-5 sm:text-lead sm:leading-none before:content-[''] ${
          tag ? COLORS[tag].pill : "border-velvet-light text-mist"
        }`}
      >
        {tag ? NOTE_TAGS[tag] : "—"}
        <svg viewBox="0 0 10 6" aria-hidden className="w-2.5 shrink-0 sm:w-3">
          <path d="M0.5 0.5 H9.5 L5 5.5 Z" fill="currentColor" />
        </svg>
      </button>
      {open && (
        <NoteList role={role} name={name} tag={tag} onTag={onTag} onClose={close} pill={pill} />
      )}
    </>
  );
}

/**
 * The list. It is part of the panel, but outside the part of it that scrolls, so
 * nothing cuts it off. While it is open, a tap anywhere else only closes it, so
 * there is never more than one.
 */
function NoteList({
  role,
  name,
  tag,
  onTag,
  onClose,
  pill,
}: {
  role: Role;
  name: string;
  tag: NoteTag | null;
  onTag(tag: NoteTag | null): void;
  onClose(): void;
  pill: RefObject<HTMLButtonElement | null>;
}) {
  const list = useRef<HTMLDivElement>(null);
  const panel = pill.current?.closest<HTMLElement>("[role=dialog]") ?? document.body;

  useLayoutEffect(() => {
    const place = () => {
      if (!list.current || !pill.current) return;
      const box = panel.getBoundingClientRect();
      const size = { width: list.current.offsetWidth, height: list.current.offsetHeight };
      const screen = { width: window.innerWidth, height: window.innerHeight };
      const button = pill.current.getBoundingClientRect();
      // Scrolled out of the panel: there is nothing left to belong to.
      if (button.bottom < box.top || button.top > box.bottom) return onClose();
      const at = placePopover(button, size, box, screen);
      list.current.style.left = `${at.left - box.left}px`;
      list.current.style.top = `${at.top - box.top}px`;
    };
    place();
    // It follows its pill. A scroll may still be settling when the pill is
    // tapped, so scrolling must not close the list.
    window.addEventListener("resize", place);
    document.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      document.removeEventListener("scroll", place, true);
    };
  }, [panel, pill, onClose]);

  useEffect(() => {
    const button = pill.current;
    const options = [...list.current!.querySelectorAll("button")];
    (options.find((o) => o.ariaSelected === "true") ?? options[0])?.focus({ preventScroll: true });
    return () => button?.focus({ preventScroll: true });
  }, [pill]);

  useEffect(() => {
    // Both come before the panel hears of them: closing the list is all they do.
    const onClick = (event: MouseEvent) => {
      if (list.current?.contains(event.target as Node)) return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopImmediatePropagation();
      onClose();
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [onClose]);

  const onKeyDown = (event: ReactKeyboardEvent) => {
    if (event.key === "Tab") return onClose();
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const options = [...list.current!.querySelectorAll("button")];
    const at = options.indexOf(document.activeElement as HTMLButtonElement);
    options[(at + step + options.length) % options.length]?.focus();
  };

  const choose = (next: NoteTag | null) => {
    onTag(next);
    onClose();
  };

  return createPortal(
    <div
      ref={list}
      role="listbox"
      aria-label={`Your note on ${name}`}
      onKeyDown={onKeyDown}
      className="absolute z-10 max-h-[calc(100dvh-16px)] w-54 overflow-y-auto rounded-[8px] border-2 border-velvet-light bg-night p-1.5 sm:w-68"
    >
      {NOTE_OPTIONS[role].map((option) => (
        <button
          key={option}
          type="button"
          role="option"
          aria-selected={option === tag}
          onClick={() => choose(option)}
          className="flex min-h-12.5 w-full items-center gap-2.5 rounded-[5px] px-2.5 text-left text-[18px] font-bold sm:min-h-14 sm:gap-3.5 sm:px-3.5 sm:text-[21px] hover:bg-velvet aria-selected:bg-velvet focus-visible:-outline-offset-3"
        >
          <span aria-hidden className={`size-3.5 shrink-0 sm:size-4 rounded-full ${COLORS[option].dot}`} />
          <span className="flex-1 whitespace-nowrap">{NOTE_TAGS[option]}</span>
          {option === tag && <TickIcon className="w-4.5 shrink-0 sm:w-5" />}
        </button>
      ))}
      <div aria-hidden className="mx-2.5 my-1.5 border-t-2 border-velvet" />
      <button
        type="button"
        role="option"
        aria-selected={false}
        onClick={() => choose(null)}
        className="flex min-h-12.5 w-full items-center gap-2.5 rounded-[5px] px-2.5 text-left text-[18px] font-bold sm:min-h-14 sm:gap-3.5 sm:px-3.5 sm:text-[21px] text-mist hover:bg-velvet focus-visible:-outline-offset-3"
      >
        <span aria-hidden className="size-3.5 shrink-0 sm:size-4 rounded-full border-2 border-mist/70" />
        Clear
      </button>
    </div>,
    panel,
  );
}
