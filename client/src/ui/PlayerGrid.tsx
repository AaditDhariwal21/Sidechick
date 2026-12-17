import type { Avatar, PlayerId } from "@sidechick/shared";
import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from "react";
import { gridLayout } from "./layout";
import { Meter } from "./Meter";
import { Photo } from "./Photo";
import { Pin } from "./Thread";
import { routeThreads, threadPath, type Point } from "./threads";
import { useSize } from "./useSize";

export interface GridPlayer {
  id: PlayerId;
  name: string;
  avatar: Avatar;
  /** Your meter with them. */
  meter: number;
  /** You are linked with them. */
  linked: boolean;
  /** Already sent a card this round, so greyed out. */
  used: boolean;
  /** The picked card cannot go to them, so greyed out too. */
  blocked?: boolean;
}

interface Threads {
  /** The pin on your own photo, where every thread starts. */
  from: Element | null;
  /** A card is picked: the threads step back so the players stand out. */
  quiet: boolean;
}

interface PlayerGridProps {
  players: readonly GridPlayer[];
  /** Red threads to the players you are linked with. */
  threads?: Threads | null;
  /** A deliberate tap on a player, never a scroll or a drag. */
  onPick(id: PlayerId): void;
  className?: string;
}

const TILTS = [-1.2, 0.8, -0.4, 1.2, -0.8];
/** A finger that moves further than this is scrolling, not tapping. */
const SLOP = 10;
/** A tap this soon after a scroll is most likely the finger stopping it. */
const SETTLE_MS = 250;
/** The list's own space above and below, pt-1 and pb-4: room for tilted prints. */
const LIST_PADDING = 20;
const LIST_TOP = 4;
/** The strip above the grid that threads run along. It never scrolls. */
const CHANNEL = 16;

/** Everyone else, each with your meter above their print. Only this part scrolls. */
export function PlayerGrid({
  players,
  threads,
  onPick,
  className = "",
}: PlayerGridProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(scroller);
  const { columns, tile, gap } = gridLayout(
    width,
    height - LIST_PADDING,
    players.length,
  );
  const press = useRef<{ x: number; y: number; top: number } | null>(null);
  const channel = useRef<SVGSVGElement>(null);
  const source = useSource(threads?.from ?? null, channel, width, height);
  const lastScroll = useRef(0);

  // Resizing or turning a tablet keeps you at the same place in the list.
  const share = useRef(0);
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    element.scrollTop =
      share.current * (element.scrollHeight - element.clientHeight);
  }, [columns, tile]);

  const onScroll = () => {
    const element = scroller.current;
    if (!element) return;
    lastScroll.current = performance.now();
    const room = element.scrollHeight - element.clientHeight;
    share.current = room > 0 ? element.scrollTop / room : 0;
  };

  const onPointerDown = (event: PointerEvent) => {
    press.current = {
      x: event.clientX,
      y: event.clientY,
      top: scroller.current?.scrollTop ?? 0,
    };
  };

  const pick = (id: PlayerId) => (event: MouseEvent) => {
    // Keyboard presses have no pointer and are always meant.
    if (event.detail !== 0) {
      const start = press.current;
      const moved =
        !start ||
        Math.hypot(event.clientX - start.x, event.clientY - start.y) > SLOP;
      const scrolled = start && scroller.current?.scrollTop !== start.top;
      if (
        moved ||
        scrolled ||
        performance.now() - lastScroll.current < SETTLE_MS
      )
        return;
    }
    onPick(id);
  };

  const targets = players.flatMap((player, i) => (player.linked ? [i] : []));
  const routes =
    threads && source
      ? routeThreads(
          { columns, tile, gap, width, top: LIST_TOP },
          targets,
          source,
          CHANNEL,
        )
      : null;
  const opacity = threads?.quiet ? 0.3 : 0.85;
  // A little heavier beside large prints, but always thin enough for two to share a gap.
  const weight = Math.min(1.4, Math.max(1, tile / 130));

  return (
    <div className={`flex flex-col ${className}`}>
      <div
        aria-hidden
        style={{ height: CHANNEL }}
        className="relative shrink-0"
      >
        <svg
          ref={channel}
          className="pointer-events-none absolute top-0 left-3 size-px overflow-visible"
        >
          <g style={{ opacity }} className="transition-opacity duration-200">
            <Strands
              lines={routes?.channel.map((line) => threadPath(line)) ?? []}
              weight={weight}
            />
          </g>
        </svg>
      </div>
      <div
        ref={scroller}
        data-scroller
        onScroll={onScroll}
        onPointerDownCapture={onPointerDown}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-3 select-none"
      >
        <ul
          style={
            {
              gridTemplateColumns: `repeat(${columns}, ${tile}px)`,
              gap: `${gap.y}px ${gap.x}px`,
            } as CSSProperties
          }
          className="relative my-auto grid justify-center pt-1 pb-4"
        >
          {players.map((player, i) => (
            <li key={player.id}>
              <button
                type="button"
                data-player={player.id}
                disabled={player.used || player.blocked}
                onClick={pick(player.id)}
                className="player-tile block w-full text-left transition-opacity duration-150 disabled:opacity-40"
              >
                <Meter value={player.meter} name={player.name} />
                <Photo
                  {...player}
                  tilt={TILTS[i % TILTS.length]}
                  className="mt-1.5"
                />
              </button>
            </li>
          ))}
          {/* The threads' part inside the list scrolls with the photos, with no script. */}
          {routes && (
            <li
              aria-hidden
              className="pointer-events-none absolute top-0 left-0 z-10"
            >
              <svg className="block size-px overflow-visible">
                <g
                  style={{ opacity }}
                  className="transition-opacity duration-200"
                >
                  <Strands
                    lines={routes.inner.map((line) => threadPath(line))}
                    weight={weight}
                  />
                  {routes.pins.map((pin) => (
                    <g key={pin.target} data-pin={players[pin.target]?.id}>
                      <Pin x={pin.x} y={pin.y} scale={0.62 * weight} />
                    </g>
                  ))}
                </g>
              </svg>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}

/**
 * Where your pin is, in the channel's pixels. Measured again whenever the
 * screen's layout changes, never while scrolling.
 */
function useSource(
  from: Element | null,
  channel: RefObject<SVGSVGElement | null>,
  width: number,
  height: number,
): Point | null {
  const [point, setPoint] = useState<Point | null>(null);
  useLayoutEffect(() => {
    const svg = channel.current;
    if (!from || !svg) {
      setPoint(null);
      return;
    }
    const measure = () => {
      const pin = from.getBoundingClientRect();
      const origin = svg.getBoundingClientRect();
      const next = {
        x: pin.left + pin.width / 2 - origin.left,
        y: pin.top + pin.height / 2 - origin.top,
      };
      setPoint((old) =>
        old && Math.abs(old.x - next.x) < 0.5 && Math.abs(old.y - next.y) < 0.5
          ? old
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(from.closest("header") ?? from);
    if (svg.parentElement) observer.observe(svg.parentElement);
    // The header's text moves your photo a little when its font arrives.
    void document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [from, channel, width, height]);
  return point;
}

/**
 * Game-screen thread: thinner and quieter than on the reveal board. All the
 * dark edges go first, so where threads share a way they read as one.
 */
function Strands({ lines, weight }: { lines: string[]; weight: number }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {lines.map((d, i) => (
        <path
          key={`edge${i}`}
          d={d}
          className="stroke-shade"
          strokeWidth={4.6 * weight}
        />
      ))}
      {lines.map((d, i) => (
        <path
          key={`yarn${i}`}
          d={d}
          className="stroke-lipstick"
          strokeWidth={3 * weight}
        />
      ))}
      {lines.map((d, i) => (
        <path
          key={`twist${i}`}
          d={d}
          stroke="#ffb3c6"
          strokeWidth={1 * weight}
          strokeDasharray="2.5 4"
        />
      ))}
    </g>
  );
}
