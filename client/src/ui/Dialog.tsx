import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * A flyer over a dimmed screen. Escape, the close button or a tap outside
 * closes it, and focus goes back to where it came from. It is drawn over the
 * whole page, wherever it is used.
 */
export function Dialog({
  title,
  onClose,
  children,
  wide = false,
  label,
  scrolls = true,
}: {
  title: ReactNode;
  onClose(): void;
  children: ReactNode;
  /**
   * Room for lists, such as a player's meters and history. "extra": for bigger
   * rows on tablets and larger screens.
   */
  wide?: boolean | "extra";
  /** Read out instead of the title, when the title is not plain words. */
  label?: string;
  /**
   * False when the content scrolls its own parts, so their headings stay put.
   * The content then gets the dialog's height as a column to share.
   */
  scrolls?: boolean;
}) {
  const close = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, [onClose]);

  return createPortal(
    <div
      // One row the screen's height, so the flyer can never be taller.
      className="safe-pad fixed inset-0 z-[70] grid grid-rows-[minmax(0,1fr)] place-items-center bg-shade/75 [--pad-x:12px] [--pad-y:12px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        aria-labelledby={label ? undefined : titleId}
        onClick={(event) => event.stopPropagation()}
        className={`lay relative flex max-h-full w-full min-w-0 flex-col ${wide === "extra" ? "max-w-2xl" : wide ? "max-w-xl" : "max-w-sm"}`}
      >
        <div className="flex min-h-0 flex-col bg-velvet [clip-path:polygon(0_0,calc(100%-28px)_0,100%_28px,100%_100%,0_100%)]">
          <div className="shrink-0 px-5 pt-5 pr-24">
            <h2 id={titleId} className="font-display text-title">
              {title}
            </h2>
          </div>
          <div
            className={`min-h-0 px-5 pt-3 pb-5 ${scrolls ? "overflow-y-auto overscroll-contain" : "flex flex-col"}`}
          >
            {children}
          </div>
        </div>
        <span
          aria-hidden
          className="absolute top-0 right-0 size-7 bg-velvet-light [clip-path:polygon(0_0,100%_100%,0_100%)]"
        />
        <button
          ref={close}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-10 grid size-10 place-items-center rounded-full bg-night/60 hover:bg-night"
        >
          <svg viewBox="0 0 24 24" aria-hidden className="w-3.5">
            <path
              d="M5 5 L19 19 M19 5 L5 19"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </div>,
    document.body,
  );
}
