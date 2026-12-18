import { useCallback, useLayoutEffect, useRef } from "react";
import { CardFace } from "./Card";
import type { HandCard } from "./Hand";

export interface Flight {
  card: HandCard;
  from: DOMRect;
  to: DOMRect;
}

/** The sent card flies to its player and is gone. */
export function Flying({ card, from, to, onLanded }: Flight & { onLanded(): void }) {
  const element = useRef<HTMLDivElement>(null);
  const landed = useCallback(onLanded, [onLanded]);
  useLayoutEffect(() => {
    const node = element.current;
    if (!node) return;
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const frame = requestAnimationFrame(() => {
      node.style.transform = `translate(${dx}px, ${dy}px) scale(0.35) rotate(-8deg)`;
      node.style.opacity = "0";
    });
    const done = setTimeout(landed, 320);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(done);
    };
  }, [from, to, landed]);
  return (
    <div
      ref={element}
      aria-hidden
      style={{ left: from.left, top: from.top, width: from.width }}
      className="pointer-events-none fixed z-50 transition-[transform,opacity] duration-300 ease-in"
    >
      <CardFace card={card.card} />
    </div>
  );
}
