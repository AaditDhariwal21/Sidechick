import { useRef, type MouseEvent, type PointerEvent, type RefObject } from "react";

/** A finger that moves further than this is scrolling, not tapping. */
const SLOP = 10;
/** A tap this soon after a scroll is most likely the finger stopping it. */
const SETTLE_MS = 250;

/**
 * Tells a deliberate tap from a scroll or a drag, inside something that
 * scrolls. Put `onPointerDownCapture` and `onScroll` on the scrolling element,
 * and ask `steady(event)` in each click handler before acting.
 */
export function useSteadyTap(scroller: RefObject<HTMLElement | null>) {
  const press = useRef<{ x: number; y: number; top: number } | null>(null);
  const lastScroll = useRef(0);
  return {
    onPointerDownCapture(event: PointerEvent) {
      press.current = {
        x: event.clientX,
        y: event.clientY,
        top: scroller.current?.scrollTop ?? 0,
      };
    },
    onScroll() {
      lastScroll.current = performance.now();
    },
    /** True if this click was meant: never a scroll, a drag or a scroll's end. */
    steady(event: MouseEvent): boolean {
      // Keyboard presses have no pointer and are always meant.
      if (event.detail === 0) return true;
      const start = press.current;
      const moved =
        !start ||
        Math.hypot(event.clientX - start.x, event.clientY - start.y) > SLOP;
      const scrolled = start && scroller.current?.scrollTop !== start.top;
      return !(
        moved ||
        scrolled ||
        performance.now() - lastScroll.current < SETTLE_MS
      );
    },
  };
}
