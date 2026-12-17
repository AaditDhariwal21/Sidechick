import { GAME_NAME } from "@sidechick/shared";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Pin } from "./Thread";

// Where things are in Bagel Fat One, in em. Heights are above the baseline;
// stems are from the left of their letter.
/** The pins, which are the dots of the i's. */
const PIN = 0.736;
/** The solid upright strokes of the d and the h, which the thread passes behind. */
const D_STEM = [0.36, 0.545] as const;
const H_STEM = [0.027, 0.217] as const;
/** How high it passes behind them: above the short letters, below the rounded tops. */
const BEHIND = 0.655;

/** Where the letters landed, in pixels from the top left of the logo. */
interface Measured {
  /** The font size. */
  em: number;
  baseline: number;
  /** The middles of the two i's. */
  i1: number;
  i2: number;
  /** The left edges of the d and the h. */
  d: number;
  h: number;
}

type Refs = {
  box: RefObject<HTMLHeadingElement | null>;
} & Record<"base" | "i1" | "i2" | "d" | "h", RefObject<HTMLSpanElement | null>>;

/**
 * The dots of its two i's are pins, and a thread secretly links them. The
 * thread only ever runs behind the letters, never in front of one or through
 * the opening of one, so the name always reads. On its way it ties into a
 * small heart above "ec". Everything is in em, so it scales with the text
 * size it is given.
 */
export function Logo({ className = "" }: { className?: string }) {
  const refs: Refs = {
    box: useRef<HTMLHeadingElement>(null),
    base: useRef<HTMLSpanElement>(null),
    i1: useRef<HTMLSpanElement>(null),
    i2: useRef<HTMLSpanElement>(null),
    d: useRef<HTMLSpanElement>(null),
    h: useRef<HTMLSpanElement>(null),
  };
  const at = useMeasured(refs);
  const [side, , chick, , rest] = GAME_NAME.split(/(i)/);
  const [d = "", e = "", c = "", h = ""] = [...(chick ?? "")];

  return (
    <h1
      ref={refs.box}
      aria-label={GAME_NAME}
      className={`relative isolate w-fit pt-[0.06em] font-display leading-none whitespace-nowrap ${className}`}
    >
      <span aria-hidden>
        <span ref={refs.base} className="inline-block" />
        {side}
        <span ref={refs.i1} className="inline-block">
          ı
        </span>
        <span ref={refs.d}>{d}</span>
        {e}
        {c}
        <span ref={refs.h}>{h}</span>
        <span ref={refs.i2} className="inline-block">
          ı
        </span>
        {rest}
      </span>
      {at && <Thread at={at} />}
    </h1>
  );
}

function useMeasured(refs: Refs): Measured | null {
  const [at, setAt] = useState<Measured | null>(null);
  useLayoutEffect(() => {
    const box = refs.box.current;
    if (!box) return;
    // Offsets, not screen boxes, so a tilted logo measures the same.
    const measure = () => {
      const [base, i1, i2, d, h] = (
        ["base", "i1", "i2", "d", "h"] as const
      ).map((name) => refs[name].current);
      const em = parseFloat(getComputedStyle(box).fontSize);
      if (!base || !i1 || !i2 || !d || !h || !em || !i1.offsetWidth) return;
      const middle = (el: HTMLElement) => el.offsetLeft + el.offsetWidth / 2;
      setAt({
        em,
        baseline: base.offsetTop + base.offsetHeight,
        i1: middle(i1),
        i2: middle(i2),
        d: d.offsetLeft,
        h: h.offsetLeft,
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    let live = true;
    void document.fonts?.ready.then(() => live && measure());
    return () => {
      live = false;
      observer.disconnect();
    };
    // The refs never change.
  }, []);
  return at;
}

/** The thread behind the letters, and the pins on top of them. */
function Thread({ at }: { at: Measured }) {
  const { em } = at;
  // Points in em: across from the left of the logo, up from the baseline.
  const p = (x: number, y: number) =>
    `${(x * em).toFixed(2)} ${(at.baseline - y * em).toFixed(2)}`;
  const x = { i1: at.i1 / em, i2: at.i2 / em, d: at.d / em, h: at.h / em };
  const d = route(x, p);
  return (
    <>
      <svg
        aria-hidden
        data-thread
        className="pointer-events-none absolute inset-0 -z-10 size-full overflow-visible"
      >
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path
            d={d}
            className="stroke-shade"
            strokeWidth={0.09 * em}
            transform={`translate(0 ${0.02 * em})`}
          />
          <path d={d} className="stroke-lipstick" strokeWidth={0.056 * em} />
          <path
            d={d}
            stroke="#ffb3c6"
            strokeWidth={0.018 * em}
            strokeDasharray={`${0.04 * em} ${0.07 * em}`}
          />
        </g>
      </svg>
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 z-10 size-full overflow-visible"
      >
        {[x.i1, x.i2].map((across, i) => (
          <Pin
            key={i}
            x={across * em}
            y={at.baseline - PIN * em}
            scale={(0.088 * em) / 6}
          />
        ))}
      </svg>
    </>
  );
}

/** A heart on a 50 x 40 square, from its tip round and back to its tip. */
const HEART = [
  [-25, 4, -22, -19, -9, -19],
  [-3, -19, 0, -14, 0, -10],
  [0, -14, 3, -19, 9, -19],
  [22, -19, 25, 4, 0, 21],
] as const;

/**
 * The thread's way from the first pin to the second, as an SVG path: behind
 * the d, into a heart whose tip sits just clear of the tops of the e and the
 * c, then behind the h.
 */
function route(
  x: { i1: number; i2: number; d: number; h: number },
  p: (x: number, y: number) => string,
): string {
  const dStem = x.d + (D_STEM[0] + D_STEM[1]) / 2;
  const hStem = x.h + (H_STEM[0] + H_STEM[1]) / 2;
  const tip = { x: (x.d + D_STEM[1] + x.h + H_STEM[0]) / 2, y: 0.625 };
  const size = 0.0085;
  const at = (u: number, v: number) =>
    p(tip.x + u * size, tip.y + (21 - v) * size);
  const heart = HEART.map(
    ([u1, v1, u2, v2, u3, v3]) => `C${at(u1, v1)} ${at(u2, v2)} ${at(u3, v3)}`,
  ).join(" ");
  return [
    `M${p(x.i1, PIN)}`,
    `Q${p((x.i1 + dStem) / 2, BEHIND - 0.02)} ${p(dStem, BEHIND)}`,
    `Q${p(tip.x - 0.2, tip.y)} ${p(tip.x, tip.y)}`,
    heart,
    `Q${p(tip.x + 0.2, tip.y)} ${p(hStem, BEHIND)}`,
    `Q${p((hStem + x.i2) / 2, BEHIND - 0.02)} ${p(x.i2, PIN)}`,
  ].join(" ");
}
