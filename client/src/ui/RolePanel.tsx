import type { PlayerView } from "@sidechick/shared";
import { useEffect, useRef } from "react";
import { ActivityCard } from "./Card";
import { RoleIcon } from "./icons";
import { activityName, compositionText, objective, ROLE_NAMES } from "./roles";

/** A favorite's card: small, since two sit side by side. */
const CLUE = "mx-auto w-17 sm:w-18";

/**
 * Your role, on demand: closed unless you open it, so nobody reads it over your
 * shoulder. Escape, the close button or a tap outside closes it.
 */
export function RolePanel({
  game,
  onClose,
}: {
  game: PlayerView;
  onClose(): void;
}) {
  const close = useRef<HTMLButtonElement>(null);
  const { role, favorites, victimProgress, partnerLeft } = game.self;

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

  const victims = victimProgress?.victims.length ?? 0;
  const names = (victimProgress?.victims ?? [])
    .map((id) => game.players.find((p) => p.id === id)?.name)
    .filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-end bg-shade/70 p-3 pt-[max(12px,env(safe-area-inset-top))]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="role-panel-title"
        onClick={(event) => event.stopPropagation()}
        className="lay relative w-full max-w-sm"
      >
        <div className="bg-velvet p-5 [clip-path:polygon(0_0,calc(100%-28px)_0,100%_28px,100%_100%,0_100%)]">
          <div className="flex items-center gap-3 pr-8">
            <span className="grid size-13 shrink-0 place-items-center rounded-full border-2 border-velvet-light bg-night">
              <RoleIcon role={role} className="w-8" />
            </span>
            <div>
              <p className="text-caption font-bold text-mist">Your role</p>
              <h2
                id="role-panel-title"
                className="font-display text-title text-marquee"
              >
                {ROLE_NAMES[role]}
              </h2>
            </div>
          </div>
          <p className="mt-4 font-bold">
            {objective(role, victimProgress?.target)}
          </p>

          {favorites && (
            // Each favorite is the card itself, to match against your cards.
            <div className="mt-4 grid grid-cols-2 gap-3 text-center leading-tight">
              <figure>
                <div data-clue="own" aria-hidden className={`${CLUE} -rotate-3`}>
                  <ActivityCard activity={favorites.own} />
                </div>
                <figcaption className="mt-2">
                  You like <strong>{activityName(favorites.own)}</strong>
                </figcaption>
              </figure>
              <figure>
                <div data-clue="partner" aria-hidden className={`${CLUE} rotate-3`}>
                  <ActivityCard activity={favorites.partner} />
                </div>
                <figcaption className="mt-2">
                  Your partner likes{" "}
                  <strong>{activityName(favorites.partner)}</strong>
                </figcaption>
              </figure>
            </div>
          )}
          {partnerLeft && (
            <p className="mt-3 -rotate-1 bg-marquee px-3 py-2 font-bold text-night">
              Your true pair left the game. You can stay and play or leave.
            </p>
          )}

          {victimProgress && (
            <div className="mt-4">
              <p className="font-bold">
                Hearts broken: {victims}/{victimProgress.target}
              </p>
              <p aria-hidden className="mt-1.5 flex gap-1.5">
                {Array.from({ length: victimProgress.target }, (_, i) => (
                  <svg key={i} viewBox="-12 -12 24 24" className="w-7">
                    <path
                      d="M0 10 C-13 2 -12 -9 -5 -9 C-2 -9 0 -7 0 -5 C0 -7 2 -9 5 -9 C12 -9 13 2 0 10 Z"
                      className={
                        i < victims
                          ? "fill-lipstick"
                          : "fill-none stroke-velvet-light"
                      }
                      strokeWidth="2"
                    />
                    {i < victims && (
                      <path
                        d="M0 -5 L-2 0 L1.5 2.5 L-1 8"
                        fill="none"
                        strokeWidth="1.8"
                        className="stroke-night"
                      />
                    )}
                  </svg>
                ))}
              </p>
              {names.length > 0 && (
                <p className="mt-1 text-caption text-mist">
                  {names.join(", ")}
                </p>
              )}
            </div>
          )}

          <p className="mt-4 text-caption text-mist">
            In this room: {compositionText(game.composition)}.
          </p>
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
    </div>
  );
}
