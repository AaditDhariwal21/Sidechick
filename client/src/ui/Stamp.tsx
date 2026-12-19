import { useId, type CSSProperties } from "react";

const INKS = {
  lipstick: "var(--color-lipstick)",
  frost: "var(--color-frost)",
  paper: "var(--color-paper)",
  mist: "var(--color-mist)",
};

interface StampProps {
  children: string;
  /**
   * frost: a win, still together, or accepted. lipstick: a loss, split up, or
   * rejected. paper and mist: news that is neither, such as a link that is over
   * or a player who left.
   */
  ink: keyof typeof INKS;
  className?: string;
}

/** Stamped by hand: its edges are never quite clean. */
export function Stamp({ children, ink, className = "" }: StampProps) {
  const rough = useId();
  return (
    <strong className={`block w-fit font-normal ${className}`}>
      <svg aria-hidden className="absolute size-0">
        <filter id={rough}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.14"
            numOctaves="2"
            seed="3"
          />
          <feDisplacementMap in="SourceGraphic" scale="1.8" />
        </filter>
      </svg>
      <span
        style={
          {
            "--stamp": INKS[ink],
            filter: `url(#${CSS.escape(rough)})`,
          } as CSSProperties
        }
        className="stamp-ink block bg-(--stamp) px-5 py-3 font-display text-title leading-none text-night"
      >
        {children}
      </span>
    </strong>
  );
}

/** Win is always blue and Lose always red, whatever the role. */
export function VerdictStamp({
  won,
  className,
}: {
  won: boolean;
  className?: string;
}) {
  return (
    <Stamp ink={won ? "frost" : "lipstick"} className={className}>
      {won ? "Win" : "Lose"}
    </Stamp>
  );
}
