import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

interface End {
  /** The `data-tie` of what the thread is pinned to, such as a Photo's id. */
  id: string;
  /** top: the middle of the top border. bottom: a corner, clear of the name. */
  edge?: "top" | "bottom";
}

export interface Link {
  from: End;
  to: End;
  /** The link has ended: the thread has snapped. */
  snapped?: boolean;
}

interface Point {
  x: number;
  y: number;
}

interface ThreadLayerProps {
  links: readonly Link[];
  /** Runs the threads under the prints instead of over them. The pins stay on top. */
  under?: boolean;
  /** How far a thread hangs, as a share of its length. */
  slack?: number;
  children: ReactNode;
  className?: string;
}

/**
 * The red thread. It ties together the prints inside it that are linked, and is
 * the only thing that ever means "linked". Never use it as decoration.
 */
export function ThreadLayer({
  links,
  under,
  slack = 0.14,
  children,
  className = "",
}: ThreadLayerProps) {
  const box = useRef<HTMLDivElement>(null);
  const [threads, setThreads] = useState<
    { a: Point; b: Point; snapped: boolean }[]
  >([]);

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const rect = (id: string) =>
      element
        .querySelector(`[data-tie="${CSS.escape(id)}"]`)
        ?.getBoundingClientRect();
    const pinOn = (end: End, other: End): Point | null => {
      const tied = rect(end.id);
      const target = rect(other.id);
      if (!tied || !target) return null;
      const origin = element.getBoundingClientRect();
      const inset = tied.height * 0.045;
      const corner = target.left < tied.left ? 0.07 : 0.93;
      const [across, y] =
        end.edge === "bottom"
          ? [corner, tied.bottom - inset]
          : [0.5, tied.top + inset];
      return {
        x: tied.left + tied.width * across - origin.left,
        y: y - origin.top,
      };
    };
    const measure = () =>
      setThreads(
        links.flatMap(({ from, to, snapped = false }) => {
          const a = pinOn(from, to);
          const b = pinOn(to, from);
          return a && b ? [{ a, b, snapped }] : [];
        }),
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const tied of element.querySelectorAll("[data-tie]"))
      observer.observe(tied);
    return () => observer.disconnect();
  }, [links]);

  return (
    <div ref={box} className={`relative isolate ${className}`}>
      {children}
      <svg
        aria-hidden
        className={`pointer-events-none absolute inset-0 size-full overflow-visible ${under ? "-z-10" : "z-10"}`}
      >
        {threads
          .flatMap(({ a, b, snapped }) =>
            snapped ? looseEnds(a, b) : [hang(a, b, slack)],
          )
          .map((d, i) => (
            <Strand key={i} d={d} />
          ))}
      </svg>
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 z-20 size-full overflow-visible"
      >
        {threads
          .flatMap(({ a, b }) => [a, b])
          .map((point, i) => (
            <Pin key={i} {...point} />
          ))}
      </svg>
    </div>
  );
}

export function hang(a: Point, b: Point, slack: number): string {
  const drop = Math.hypot(b.x - a.x, b.y - a.y) * slack * 2;
  return `M${a.x} ${a.y} Q${(a.x + b.x) / 2} ${(a.y + b.y) / 2 + drop} ${b.x} ${b.y}`;
}

/** Two snapped ends, each dangling from its own pin. */
export function looseEnds(a: Point, b: Point): string[] {
  const side = Math.sign(b.x - a.x) || 1;
  const dangle = ({ x, y }: Point, s: number) =>
    `M${x} ${y} c${s * 8} 22 ${s * 44} 4 ${s * 50} 30 s${s * 16} 10 ${s * 12} 30`;
  return [dangle(a, side), dangle(b, -side)];
}

/** A dark edge, the red yarn, then its twist. The edge keeps it clear on cork. */
export function Strand({ d }: { d: string }) {
  return (
    <g fill="none" strokeLinecap="round">
      <path
        d={d}
        className="stroke-shade"
        strokeWidth="6.5"
        transform="translate(0 1.5)"
      />
      <path d={d} className="stroke-lipstick" strokeWidth="4" />
      <path
        d={d}
        stroke="#ffb3c6"
        strokeWidth="1.3"
        strokeDasharray="2.5 4.5"
      />
    </g>
  );
}

/** A push pin. `scale` makes it smaller, as on the game screen. */
export function Pin({ x, y, scale = 1 }: Point & { scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle cx="1.5" cy="2.5" r="6.5" className="fill-shade" />
      <circle r="6" className="fill-lipstick stroke-night" strokeWidth="1.5" />
      <circle cx="-1.8" cy="-1.8" r="1.8" fill="#ffd6e0" />
    </g>
  );
}
