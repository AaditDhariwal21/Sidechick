// The reveal's clock. Every phone measures the current section from the
// server's start time, so all show the same thing at the same moment, and one
// that returns mid-section picks up where the others are.

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { playCue } from "../../../game/revealCues";
import type { SectionPlan } from "../../../game/revealPlan";
import { serverTime } from "../../../net/clock";

export interface Clock {
  /** Milliseconds into the section. Infinite for a section already over. */
  elapsed: number;
  startedAt: number;
  offset: number;
}

const SectionClock = createContext<Clock>({ elapsed: Infinity, startedAt: 0, offset: 0 });

export const ClockProvider = SectionClock.Provider;
export const FINISHED: Clock = { elapsed: Infinity, startedAt: 0, offset: 0 };

export const useClock = () => useContext(SectionClock);

/**
 * When this section began, by the server's clock. Before a server that says so,
 * it is when this phone first saw the section.
 */
export function useStartedAt(given: number | null, step: number, offset: number): number {
  const [seen, setSeen] = useState(() => ({ step, at: serverTime(offset) }));
  if (seen.step !== step) setSeen({ step, at: serverTime(offset) });
  return given ?? seen.at;
}

/**
 * Milliseconds into the section, updated at each moment something appears.
 * Each sound cue fires as its moment passes, never for moments already past
 * when this phone arrived.
 */
export function useElapsed(startedAt: number, offset: number, plan: SectionPlan): number {
  const times = useMemo(
    () => [...new Set([...plan.beats.map((b) => b.at), plan.doneAt])].sort((a, b) => a - b),
    [plan],
  );
  const now = () => serverTime(offset) - startedAt;
  const [elapsed, setElapsed] = useState(now);
  useEffect(() => {
    let last = serverTime(offset) - startedAt;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const wait = (from: number) => {
      const next = times.find((t) => t > from);
      if (next !== undefined) timer = setTimeout(tick, next - from + 4);
    };
    const tick = () => {
      const at = serverTime(offset) - startedAt;
      for (const beat of plan.beats) if (beat.at > last && beat.at <= at) playCue(beat.cue);
      last = at;
      setElapsed(at);
      wait(at);
    };
    setElapsed(last);
    wait(last);
    return () => clearTimeout(timer);
  }, [startedAt, offset, plan, times]);
  return elapsed;
}

interface BeatProps {
  /** Milliseconds into the section. */
  at: number;
  as?: "div" | "g" | "p";
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

/**
 * Shows its children from `at`. Their animation starts as if it had begun at
 * `at`, so a phone that arrives late sees it already part way or done.
 */
export function Beat(props: BeatProps) {
  const clock = useClock();
  if (clock.elapsed < props.at) return null;
  return <Shown {...props} clock={clock} />;
}

function Shown({ at, as = "div", className = "", style, children, clock }: BeatProps & { clock: Clock }) {
  const [delay] = useState(() =>
    Number.isFinite(clock.elapsed)
      ? Math.min(0, at - (serverTime(clock.offset) - clock.startedAt))
      : null,
  );
  const still = delay === null;
  const Element = as as "div";
  return (
    <Element
      className={`${className}${still ? " is-still" : ""}`}
      style={still ? style : ({ ...style, "--delay": `${delay}ms` } as CSSProperties)}
    >
      {children}
    </Element>
  );
}
