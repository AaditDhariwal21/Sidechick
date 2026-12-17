/**
 * Covers the game while a phone is held sideways (see .turn-phone). The game
 * stays underneath, so nothing is lost when the phone turns back.
 */
export function TurnPhone() {
  return (
    <div
      aria-live="polite"
      className="turn-phone safe-pad fixed inset-0 z-[100] place-items-center bg-night [--pad-x:24px] [--pad-y:16px]"
    >
      <div className="flex items-center gap-6">
        <svg viewBox="0 0 64 64" aria-hidden className="w-16 shrink-0">
          <g className="origin-center animate-turn">
            <rect
              x="20"
              y="6"
              width="24"
              height="44"
              rx="5"
              className="fill-velvet-light stroke-paper"
              strokeWidth="3"
            />
            <rect x="26" y="12" width="12" height="28" className="fill-night" />
          </g>
          <path
            d="M50 54 C58 48 60 38 56 30 M56 30 L51 34 M56 30 L58 36"
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            className="stroke-marquee"
          />
        </svg>
        <div>
          <p className="font-display text-title">Turn your phone upright</p>
          <p className="text-mist">
            Sidechick plays with your phone held tall.
          </p>
        </div>
      </div>
    </div>
  );
}
