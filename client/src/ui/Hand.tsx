import type { Card } from "@sidechick/shared";
import { useEffect, useRef, type CSSProperties } from "react";
import { CardFace } from "./Card";
import { LockIcon } from "./icons";
import { fanLayout, lineCard, lineLayout } from "./fan";
import { useSize } from "./useSize";

export interface HandCard {
  /** Stays the same while the card is in the hand. */
  key: string;
  card: Card;
  locked?: boolean;
  /** Unlocked just now: its padlock springs off once. */
  unlocking?: boolean;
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
 * Where a full hand fits side by side at a comfortable size, usually on
 * tablets and computers, the cards lie in a straight line instead, and a
 * tapped card rises a little and is outlined.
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
  const inLine = lineCard(width, card);
  const size = inLine ?? card;
  const places = (inLine ? lineLayout : fanLayout)({
    count: cards.length,
    width,
    height: strip,
    card: size,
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
      data-hand={inLine ? "line" : "fan"}
      className={`relative ${className}`}
    >
      {cards.map(({ key, card: face, locked = false, unlocking }, i) => {
        const lifted = key === selected;
        const place = places[i]!;
        const style = {
          width: size,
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
            className={`fan-card absolute top-0 left-0 ${inLine ? "in-line" : ""} ${lifted ? "is-lifted" : ""} ${unlocking ? "is-unlocking" : ""}`}
          >
            <CardFace card={face} locked={locked} />
            {unlocking && (
              <span aria-hidden className="unlock-pop">
                <LockIcon className="w-full" />
              </span>
            )}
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
