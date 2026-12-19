// Where the red threads run on the game screen, from your photo to each player
// you are linked with. Pure, so it can be tested without a browser.
//
// A thread never crosses a print. It leaves the pin on your photo, runs along
// the channel between the header and the grid, then down the gap between two
// columns, and ends at a pin on the side of the linked player's photo, level
// with the top of their picture: clear of their face, name, meter and number.

import { METER, PHOTO_RATIO, tileHeight } from "./layout";

export interface Point {
  x: number;
  y: number;
}

export interface GridShape {
  columns: number;
  /** A print's width. */
  tile: number;
  gap: { x: number; y: number };
  /** The list's width: the grid's columns are centred in it. */
  width: number;
  /** The list's own space above its first row. */
  top: number;
}

export interface Routes {
  /** In the channel's pixels, from your pin to just inside the top of the grid. */
  channel: Point[][];
  /** In the list's pixels, from far above its top down to each pin. */
  inner: Point[][];
  /** The pin on each linked player's photo, in the list's pixels. */
  pins: (Point & { target: number })[];
}

/** How far down a photo its pin goes, as a share of its width: level with the hair. */
const PIN_DOWN = 0.2;
/** How far in from the photo's edge the pin goes: on its paper border. */
const PIN_IN = 0.03;
/** Where a thread runs in the space either side of the whole grid. */
const OUTSIDE = 6;
/** How softly a thread bends, in pixels: like real thread, not a wire. */
const BEND = 12;
/** Far enough above the list that the thread always reaches the top of what shows. */
export const ABOVE = 5000;

const columnLeft = (shape: GridShape, column: number) =>
  left(shape) + column * (shape.tile + shape.gap.x);
const left = ({ columns, tile, gap, width }: GridShape) =>
  (width - (columns * tile + (columns - 1) * gap.x)) / 2;
const rowTop = (shape: GridShape, row: number) =>
  shape.top + row * (tileHeight(shape.tile) + shape.gap.y);

/** The middle of gutter k: 0 is left of the first column, `columns` right of the last. */
function gutterX(shape: GridShape, k: number): number {
  if (k === 0) return left(shape) - OUTSIDE;
  if (k === shape.columns)
    return columnLeft(shape, shape.columns - 1) + shape.tile + OUTSIDE;
  return columnLeft(shape, k) - shape.gap.x / 2;
}

/**
 * A photo's own rectangles, which no thread may cross: its meter row and the
 * print. The meter is inside the print, so it is part of the print's rectangle.
 */
export function tileParts(shape: GridShape, index: number) {
  const x = columnLeft(shape, index % shape.columns);
  const y = rowTop(shape, Math.floor(index / shape.columns));
  const picture = shape.tile * PHOTO_RATIO;
  return {
    meter: { left: x, right: x + shape.tile, top: y + picture, bottom: y + picture + METER },
    photo: { left: x, right: x + shape.tile, top: y, bottom: y + picture + METER },
  };
}

interface Leg {
  target: number;
  gutter: number;
  pin: Point;
  /** Where the thread meets the photo's edge, level with the pin. */
  edge: number;
  lane: number;
}

/**
 * One shared thread that splits off to each player: down from your pin into
 * the channel, along it, down a gutter, and into the side of each photo.
 */
export function routeThreads(
  shape: GridShape,
  targets: readonly number[],
  source: Point,
  channel: number,
): Routes {
  const { columns, tile } = shape;
  if (targets.length === 0 || columns === 0 || tile <= 0)
    return { channel: [], inner: [], pins: [] };

  // Each target can be reached down the gutter on either side of its column.
  // Share a gutter already carrying a branch, or else take the nearer one.
  const load = new Map<number, number>();
  const legs: Leg[] = [...targets]
    .sort((a, b) => a - b)
    .map((target) => {
      const column = target % columns;
      const row = Math.floor(target / columns);
      const near = (k: number) => Math.abs(gutterX(shape, k) - source.x);
      const [a, b] = [column, column + 1] as const;
      const used = (k: number) => load.get(k) ?? 0;
      const gutter =
        used(a) !== used(b) && (used(a) === 0 || used(b) === 0)
          ? used(a) > 0
            ? a
            : b
          : near(a) <= near(b)
            ? a
            : b;
      load.set(gutter, used(gutter) + 1);
      const exit = gutter === column ? "right" : "left";
      const x = columnLeft(shape, column);
      const y = rowTop(shape, row) + tile * PIN_DOWN;
      const edge = exit === "right" ? x : x + tile;
      const pin = {
        x: exit === "right" ? x + tile * PIN_IN : x + tile * (1 - PIN_IN),
        y,
      };
      return {
        target,
        gutter,
        pin,
        edge,
        lane: gutterX(shape, gutter),
      };
    });

  // Down the gutter, bending softly towards the photo, and straight in over
  // its border to the pin.
  const inner = legs.map(({ lane, pin, edge }) => [
    { x: lane, y: -ABOVE },
    { x: lane, y: pin.y },
    { x: edge, y: pin.y },
    pin,
  ]);

  // One thread down to the middle of the channel, then out along it.
  const into = channel + 2;
  const mid = channel / 2;
  const above = legs.map(({ lane }) =>
    Math.abs(lane - source.x) < 0.5
      ? [source, { x: lane, y: into }]
      : [
          source,
          { x: source.x, y: mid },
          { x: lane, y: mid },
          { x: lane, y: into },
        ],
  );

  return {
    channel: above,
    inner,
    pins: legs.map(({ pin, target }) => ({ ...pin, target })),
  };
}

/** One piece of a thread: a straight line, or a curve bent towards `bend`. */
export interface Piece {
  from: Point;
  to: Point;
  bend?: Point;
}

const turns = (a: Point, at: Point, b: Point) =>
  Math.abs((at.x - a.x) * (b.y - at.y) - (at.y - a.y) * (b.x - at.x)) > 1e-6;

/**
 * The pieces of a thread through the points. Each corner bends softly over up
 * to `radius` pixels either side. A corner may use all of a straight stretch
 * that ends in a loose end or runs straight on, but only half of one it shares
 * with another corner.
 */
export function threadPieces(points: readonly Point[], radius = BEND): Piece[] {
  const corner = (i: number) => {
    const a = points[i - 1];
    const b = points[i + 1];
    return !!a && !!b && turns(a, points[i]!, b);
  };
  const pieces: Piece[] = [];
  let from = points[0];
  if (!from) return pieces;
  for (let i = 1; i < points.length; i++) {
    const at = points[i]!;
    if (!corner(i)) {
      if (at.x !== from.x || at.y !== from.y) pieces.push({ from, to: at });
      from = at;
      continue;
    }
    const before = points[i - 1]!;
    const after = points[i + 1]!;
    const inLength = Math.hypot(at.x - before.x, at.y - before.y);
    const outLength = Math.hypot(after.x - at.x, after.y - at.y);
    const rIn = Math.min(radius, corner(i - 1) ? inLength / 2 : inLength);
    const rOut = Math.min(radius, corner(i + 1) ? outLength / 2 : outLength);
    const a = {
      x: at.x - ((at.x - before.x) / inLength) * rIn,
      y: at.y - ((at.y - before.y) / inLength) * rIn,
    };
    const b = {
      x: at.x + ((after.x - at.x) / outLength) * rOut,
      y: at.y + ((after.y - at.y) / outLength) * rOut,
    };
    if (a.x !== from.x || a.y !== from.y) pieces.push({ from, to: a });
    pieces.push({ from: a, to: b, bend: at });
    from = b;
  }
  return pieces;
}

/** An SVG path through the points, its corners bent softly like real thread. */
export function threadPath(points: readonly Point[], radius = BEND): string {
  const pieces = threadPieces(points, radius);
  const first = pieces[0];
  if (!first) return "";
  return pieces
    .map(({ to, bend }) =>
      bend ? `Q${bend.x} ${bend.y} ${to.x} ${to.y}` : `L${to.x} ${to.y}`,
    )
    .reduce((d, piece) => `${d} ${piece}`, `M${first.from.x} ${first.from.y}`);
}
