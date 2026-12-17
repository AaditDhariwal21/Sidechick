import { INK, inked } from "./ink";

/**
 * A print of someone you don't know yet: a greyed-out figure and a question
 * mark. The same size and shape as a Photo.
 */
export function MysteryPhoto({
  label = "?",
  id,
  tilt = 0,
  className = "",
}: {
  label?: string;
  /** Lets a ThreadLayer tie threads to this print. */
  id?: string;
  tilt?: number;
  className?: string;
}) {
  return (
    <figure
      data-tie={id}
      style={{ rotate: `${tilt}deg` }}
      className={`@container relative lay ${className}`}
    >
      <div className="rounded-print bg-paper-dark px-[6cqi] pt-[6cqi]">
        <svg viewBox="0 0 100 100" aria-hidden className="block w-full">
          <rect width="100" height="100" fill="#4a3552" />
          <path
            d="M12 0V100 M37 0V100 M62 0V100 M87 0V100"
            stroke={INK}
            strokeOpacity=".14"
            strokeWidth="11"
          />
          <path
            d="M20 104 C21 86 36 80 50 80 C64 80 79 86 80 104 Z"
            fill="#6d5777"
            {...inked}
          />
          <path
            d="M50 22 C44 11 18 10 15 37 C13 60 25 74 38 83 Q50 90 62 83 C75 74 87 60 85 37 C82 10 56 11 50 22 Z"
            fill="#8c7896"
            {...inked}
          />
          <text
            x="50"
            y="66"
            textAnchor="middle"
            className="font-display"
            fontSize="40"
            fill={INK}
          >
            ?
          </text>
        </svg>
        <figcaption className="-mx-[4cqi] flex h-[25cqi] items-center justify-center text-[max(12px,15cqi)] font-bold text-night/70">
          <span className="truncate">{label}</span>
        </figcaption>
      </div>
    </figure>
  );
}
