import type { Card } from "@sidechick/shared";
import { useEffect, useRef, type CSSProperties } from "react";
import { CardFace } from "./Card";
import { fanLayout } from "./fan";
import { useSize } from "./useSize";

export interface HandCard {
  /** Stays the same while the card is in the hand. */
  key: string;
  card: Card;
  locked?: boolean;
}

interface HandProps {
  cards: readonly HandCard[];
  selected: string | null;
  onSelect(key: string | null): void;
  /** Card width in pixels. */
  card: number;
  /** The strip of screen the hand has: see `handHeight`. */
  height: number;
  className?: string;
}

/**
 * Cards held in one hand: overlapping, and turned about a point below the
 * screen. A tapped card rises out of the fan, straight and in full, and the
 * cards beside it slide apart so every other card can still be tapped.
 */
export function Hand({
  cards,
  selected,
  onSelect,
  card,
  height: strip,
  className = "",
}: HandProps) {
  const box = useRef<HTMLDivElement>(null);
  const { width } = useSize(box);
  const liftedAt = cards.findIndex((c) => c.key === selected);
  const places = fanLayout({
    count: cards.length,
    width,
    height: strip,
    card,
    lifted: liftedAt < 0 ? null : liftedAt,
  });

  // Escape puts a lifted card back.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onSelect(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onSelect]);

  return (
    <div
      ref={box}
      style={{ height: strip }}
      className={`relative ${className}`}
    >
      {cards.map(({ key, card: face, locked = false }, i) => {
        const lifted = key === selected;
        const place = places[i]!;
        const style = {
          width: card,
          zIndex: lifted ? 50 : i,
          "--x": `${place.x}px`,
          "--y": `${place.y}px`,
          "--turn": `${place.turn}deg`,
        } as CSSProperties;
        return (
          <button
            key={key}
            type="button"
            data-card={key}
            aria-pressed={lifted}
            aria-disabled={locked || undefined}
            aria-label={label(face, locked)}
            onClick={() => !locked && onSelect(lifted ? null : key)}
            style={style}
            className={`fan-card absolute top-0 left-0 ${lifted ? "is-lifted" : ""}`}
          >
            <CardFace card={face} locked={locked} />
          </button>
        );
      })}
    </div>
  );
}

function label(card: Card, locked: boolean): string {
  const name =
    card.kind === "activity"
      ? card.activity
      : card.kind === "proposal"
        ? "You and me?"
        : "I'm out.";
  return locked ? `${name}, locked` : name;
}
