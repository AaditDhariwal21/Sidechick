import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "./Button";
import { Dialog } from "./Dialog";

type Asking = "leave" | "end" | null;

/**
 * The same small menu for everyone: Leave. The host also has End game. Both
 * ask first, because neither can be undone.
 */
export function GameMenu({
  isHost,
  onLeave,
  onEndGame,
}: {
  isHost: boolean;
  onLeave(): void;
  onEndGame(): void;
}) {
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState<Asking>(null);
  const box = useRef<HTMLDivElement>(null);
  const stopAsking = useCallback(() => setAsking(null), []);

  // A tap anywhere else, or Escape, closes the menu.
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const ask = (what: Asking) => {
    setOpen(false);
    setAsking(what);
  };

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-label="Menu"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen(!open)}
        className="grid size-11 place-items-center rounded-full border-2 border-velvet-light bg-velvet hover:bg-velvet-light active:translate-y-0.5 @4xl:size-13"
      >
        <svg viewBox="0 0 24 24" aria-hidden className="w-5">
          <path
            d="M5 7 H19 M5 12 H19 M5 17 H19"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </svg>
      </button>
      {open && (
        <div
          role="menu"
          className="lay absolute top-full right-0 z-[60] mt-2 flex w-48 flex-col bg-velvet p-1.5"
        >
          <MenuItem onClick={() => ask("leave")}>Leave game</MenuItem>
          {isHost && <MenuItem onClick={() => ask("end")}>End game</MenuItem>}
        </div>
      )}
      {asking === "leave" && (
        <Dialog title="Leave the game?" onClose={stopAsking}>
          <p>
            You can&rsquo;t come back into this game, but you can join the next
            one.
          </p>
          <div className="mt-5 space-y-3">
            <Button onClick={onLeave}>Leave</Button>
            <Button look="secondary" onClick={stopAsking}>
              Keep playing
            </Button>
          </div>
        </Dialog>
      )}
      {asking === "end" && (
        <Dialog title="End the game for everyone?" onClose={stopAsking}>
          <p>Everyone sees who was who, and nobody wins.</p>
          <div className="mt-5 space-y-3">
            <Button onClick={onEndGame}>End game</Button>
            <Button look="secondary" onClick={stopAsking}>
              Keep playing
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function MenuItem({
  onClick,
  children,
}: {
  onClick(): void;
  children: string;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="rounded-[3px] px-3 py-3 text-left font-bold hover:bg-velvet-light"
    >
      {children}
    </button>
  );
}
