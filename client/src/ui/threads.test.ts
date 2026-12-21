import { GAME_CONFIG } from "@sidechick/shared";
import { describe, expect, test } from "vitest";
import { gridLayout } from "./layout";
import {
  routeThreads,
  threadPieces,
  tileParts,
  type GridShape,
  type Point,
} from "./threads";

// Grids the game screen really makes for a full room's other players: 3 columns on a
// small phone, 4 on a larger one, and more on a laptop.
const GRIDS: [string, number, number][] = [
  ["360x640", 336, 364],
  ["390x844", 366, 560],
  ["768x1024", 720, 560],
  ["1366x650", 1318, 330],
  ["1920x1080", 1872, 640],
];
const OTHERS = GAME_CONFIG.maxPlayers - 1;
const LINKS = [[4], [1, 5, 9], [0, 4, 6, 8, 9, 10], [0, 1, 2, 3, 4, 5]];
/** Half a thread's drawn width, with its dark edge. */
const HALF = 2.3;

type Box = { left: number; right: number; top: number; bottom: number };

/** How much a thick segment overlaps a box, across and down. */
function overlap(a: Point, b: Point, box: Box) {
  const seg = {
    left: Math.min(a.x, b.x) - HALF,
    right: Math.max(a.x, b.x) + HALF,
    top: Math.min(a.y, b.y) - HALF,
    bottom: Math.max(a.y, b.y) + HALF,
  };
  const across = Math.min(seg.right, box.right) - Math.max(seg.left, box.left);
  const down = Math.min(seg.bottom, box.bottom) - Math.max(seg.top, box.top);
  return across > 0 && down > 0 ? { across, down } : null;
}

/** The thread as drawn, curves and all, in short straight steps. */
function drawn(line: Point[]): (readonly [Point, Point])[] {
  return threadPieces(line).flatMap(({ from, to, bend }) => {
    if (!bend) return [[from, to] as const];
    const at = (t: number) => ({
      x: (1 - t) ** 2 * from.x + 2 * t * (1 - t) * bend.x + t * t * to.x,
      y: (1 - t) ** 2 * from.y + 2 * t * (1 - t) * bend.y + t * t * to.y,
    });
    return Array.from(
      { length: 16 },
      (_, i) => [at(i / 16), at((i + 1) / 16)] as const,
    );
  });
}

describe.each(GRIDS)("a %s grid", (_, width, height) => {
  const { columns, tile, gap } = gridLayout(width, height, OTHERS);
  const shape: GridShape = { columns, tile, gap, width, top: 4 };

  for (const targets of LINKS) {
    for (const source of [width * 0.3, width * 0.5, width * 0.8]) {
      const routes = routeThreads(shape, targets, { x: source, y: -10 }, 16);

      test(`links ${targets.join(" ")}, from ${Math.round(source)}: no thread crosses a print`, () => {
        expect(routes.inner).toHaveLength(targets.length);
        routes.inner.forEach((line, n) => {
          const target = routes.pins[n]!.target;
          for (const [a, b] of drawn(line)) {
            for (let i = 0; i < OTHERS; i++) {
              const { meter, photo } = tileParts(shape, i);
              expect(overlap(a, b, meter), `meter ${i}`).toBeNull();
              const hit = overlap(a, b, photo);
              if (!hit) continue;
              // Only the last few pixels, into the border of the photo it is pinned to.
              expect(i, `photo ${i}`).toBe(target);
              expect(hit.across).toBeLessThanOrEqual(tile * 0.03 + HALF + 0.5);
              expect(hit.down).toBeLessThanOrEqual(2 * HALF + 0.5);
            }
          }
        });
      });

      test(`links ${targets.join(" ")}, from ${Math.round(source)}: pins sit beside the face, at the top of the picture`, () => {
        for (const pin of routes.pins) {
          const { photo } = tileParts(shape, pin.target);
          const fromEdge = Math.min(pin.x - photo.left, photo.right - pin.x);
          expect(fromEdge).toBeGreaterThanOrEqual(0);
          expect(fromEdge).toBeLessThanOrEqual(tile * 0.05);
          expect(pin.y - photo.top).toBeLessThan(tile * 0.3);
        }
      });

      test(`links ${targets.join(" ")}, from ${Math.round(source)}: threads start at your pin and stay in the channel`, () => {
        for (const line of routes.channel) {
          expect(line[0]).toEqual({ x: source, y: -10 });
          for (const point of line.slice(1)) {
            expect(point.y).toBeGreaterThanOrEqual(0);
            expect(point.y).toBeLessThanOrEqual(18);
          }
        }
      });
    }
  }
});

test("branching threads share their way as far as they can", () => {
  const shape: GridShape = {
    columns: 3,
    tile: 105,
    gap: { x: 10, y: 14 },
    width: 336,
    top: 4,
  };
  const routes = routeThreads(shape, [0, 3, 6], { x: 168, y: -10 }, 16);
  // Three players in one column: one branch down one gutter.
  expect(new Set(routes.inner.map((line) => line[0]!.x)).size).toBe(1);
});

test("a thread bends softly into each pin, not at a sharp corner", () => {
  const shape: GridShape = {
    columns: 3,
    tile: 105,
    gap: { x: 10, y: 14 },
    width: 336,
    top: 4,
  };
  const routes = routeThreads(shape, [4], { x: 168, y: -10 }, 16);
  const bends = threadPieces(routes.inner[0]!).filter((piece) => piece.bend);
  expect(bends).toHaveLength(1);
  const { from, to } = bends[0]!;
  // The bend starts well above the pin, and turns across the gap.
  expect(to.y - from.y).toBeGreaterThanOrEqual(10);
  expect(Math.abs(to.x - from.x)).toBeGreaterThanOrEqual(4);
});

test("no links, no threads", () => {
  const shape: GridShape = {
    columns: 3,
    tile: 105,
    gap: { x: 10, y: 14 },
    width: 336,
    top: 4,
  };
  expect(routeThreads(shape, [], { x: 100, y: -10 }, 16)).toEqual({
    channel: [],
    inner: [],
    pins: [],
  });
});
