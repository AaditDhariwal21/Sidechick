// Where everything sits on the reveal's corkboard. Pure geometry from the
// screen's size and how many things each area holds, so it is the same on
// every phone of the same size, and testable.
//
// The board is a planning board: section 1 in the middle, then the arrows go
// round it clockwise: section 2 to the east, 3 to the south, the Heartbreaker to
// the west and, in odd rooms, the second Heartbreaker to the north. Each area is
// about one screen, so a phone sees one at a time and the camera travels; a large
// screen sees the neighbors around it too.

import type { ArrowId, ArrowPart, CameraState, Focus, PanelId } from "./revealPlan";

export interface Point {
  x: number;
  y: number;
}

export interface Rect extends Point {
  w: number;
  h: number;
}

export interface Screen {
  width: number;
  height: number;
  /** Kept clear at the bottom, for Next or "Host controls the reveal". */
  bar: number;
}

export interface Arrow {
  from: Point;
  control: Point;
  to: Point;
  /** Where its paper note goes, and where the camera stops after it. */
  note: Point;
}

export interface BoardLayout {
  screen: Screen;
  /** Where the camera's point of interest sits on the screen. */
  eye: Point;
  panel: { w: number; h: number };
  panels: Partial<Record<PanelId, Rect>>;
  arrows: Partial<Record<ArrowId, Arrow>>;
  /** The whole board, cork included. */
  bounds: Rect;
  /** Narrow screens get smaller notes and stamps. */
  compact: boolean;
}

/** The widest and tallest an area gets: larger screens see more of the board. */
const MAX_PANEL = { w: 1040, h: 760 };

export function boardLayout(screen: Screen, heartbreakers: number): BoardLayout {
  const compact = screen.width < 600;
  const margin = compact ? 10 : 28;
  const w = Math.max(240, Math.min(screen.width - 2 * margin, MAX_PANEL.w));
  const h = Math.max(280, Math.min(screen.height - screen.bar - 2 * margin, MAX_PANEL.h));
  // On a phone, far enough apart that the next area stays off the screen.
  const gap = Math.round(
    Math.min(160, Math.max(screen.bar + 2 * margin + 24, Math.min(w, h) * 0.2)),
  );
  const panels: Partial<Record<PanelId, Rect>> = {
    roles: { x: 0, y: 0, w, h },
    pairs: { x: w + gap, y: 0, w, h },
    sidechick: { x: 0, y: h + gap, w, h },
    heartbreaker0: { x: -(w + gap), y: 0, w, h },
  };
  if (heartbreakers > 1) panels.heartbreaker1 = { x: 0, y: -(h + gap), w, h };

  const out = 8;
  const arrows: Partial<Record<ArrowId, Arrow>> = {
    toPairs: arrow(
      { x: w + out, y: h * 0.5 },
      { x: w + gap / 2, y: h * 0.5 - gap * 0.35 },
      { x: w + gap - out, y: h * 0.5 },
    ),
    toSidechick: arrow(
      { x: w + gap + w * 0.5, y: h + out },
      { x: w + gap + w * 0.5, y: h + gap + h * 0.5 },
      { x: w + out, y: h + gap + h * 0.5 },
    ),
    toHeartbreakers: arrow(
      { x: -out, y: h + gap + h * 0.5 },
      { x: -(gap + w * 0.5), y: h + gap + h * 0.5 },
      { x: -(gap + w * 0.5), y: h + out },
    ),
  };
  if (heartbreakers > 1)
    arrows.toSecond = arrow(
      { x: -(gap + w * 0.5), y: -out },
      { x: -(gap + w * 0.5), y: -(gap + h * 0.5) },
      { x: -out, y: -(gap + h * 0.5) },
    );

  const pad = gap;
  const bounds = {
    x: -(w + gap) - pad,
    y: -(h + gap) - pad,
    w: 3 * w + 2 * gap + 2 * pad,
    h: 3 * h + 2 * gap + 2 * pad,
  };
  const eye = { x: screen.width / 2, y: (screen.height - screen.bar) / 2 };
  return { screen, eye, panel: { w, h }, panels, arrows, bounds, compact };
}

/** Where along an arrow with words its note sits, and the drawing stops. */
const NOTE_AT = 0.55;

function arrow(from: Point, control: Point, to: Point): Arrow {
  return { from, control, to, note: bezier(from, control, to, NOTE_AT) };
}

/** One stretch of an arrow, as a curve of its own. */
export function arrowPart(arrow: Arrow, part: ArrowPart): Omit<Arrow, "note"> {
  if (part === "whole") return arrow;
  // Split the curve where the note is (de Casteljau).
  const t = NOTE_AT;
  const mix = (a: Point, b: Point) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const left = mix(arrow.from, arrow.control);
  const right = mix(arrow.control, arrow.to);
  const middle = mix(left, right);
  return part === "first"
    ? { from: arrow.from, control: left, to: middle }
    : { from: middle, control: right, to: arrow.to };
}

export function bezier(a: Point, c: Point, b: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
    y: u * u * a.y + 2 * u * t * c.y + t * t * b.y,
  };
}

/** The SVG path of an arrow's line, or a stretch of it. */
export const arrowPath = ({ from, control, to }: Omit<Arrow, "note">) =>
  `M${from.x} ${from.y} Q${control.x} ${control.y} ${to.x} ${to.y}`;

export interface Pose {
  /** The board point at the camera's eye. */
  x: number;
  y: number;
  zoom: number;
}

/** What the camera sees when it looks at `focus`. */
export function poseFor(layout: BoardLayout, focus: Focus): Pose {
  if (focus === "board") {
    const { bounds, screen } = layout;
    const zoom = Math.min(
      screen.width / bounds.w,
      (screen.height - screen.bar) / bounds.h,
    );
    return { x: bounds.x + bounds.w / 2, y: bounds.y + bounds.h / 2, zoom };
  }
  const panel = layout.panels[focus as PanelId];
  if (panel) return { x: panel.x + panel.w / 2, y: panel.y + panel.h / 2, zoom: 1 };
  const arrow = layout.arrows[focus as ArrowId];
  if (arrow) return { x: arrow.note.x, y: arrow.note.y, zoom: 1 };
  return poseFor(layout, "roles");
}

/**
 * The camera at one moment. Along an arrow it travels the same curve the arrow
 * draws, a little zoomed out on the way, like a camera pulled back to follow.
 */
export function cameraPose(layout: BoardLayout, camera: CameraState): Pose {
  const a = poseFor(layout, camera.from);
  const b = poseFor(layout, camera.to);
  const p = camera.progress;
  if (p >= 1) return b;
  const whole = camera.arrow && layout.arrows[camera.arrow];
  const arrow = whole && arrowPart(whole, camera.part ?? "whole");
  // The arrow's own curve, shifted to run from where the camera starts to where it stops.
  const point = arrow
    ? bezier(
        a,
        {
          x: arrow.control.x + (a.x - arrow.from.x + b.x - arrow.to.x) / 2,
          y: arrow.control.y + (a.y - arrow.from.y + b.y - arrow.to.y) / 2,
        },
        b,
        p,
      )
    : { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p };
  const dip = arrow ? 0.12 : 0;
  const zoom = (a.zoom + (b.zoom - a.zoom) * p) * (1 - dip * Math.sin(Math.PI * p));
  return { ...point, zoom };
}

/** The CSS transform that puts `pose` at the camera's eye. */
export const cameraTransform = (layout: BoardLayout, { x, y, zoom }: Pose) =>
  `translate(${layout.eye.x}px, ${layout.eye.y}px) scale(${zoom}) translate(${-x}px, ${-y}px)`;

// --- Inside an area -------------------------------------------------------------------

/** A print is this many times as tall as it is wide: avatar, border and name. */
export const PRINT_RATIO = 1.19;
/** The smallest print on the board. Its name still shows at 12 px. */
export const MIN_PRINT = 52;

export interface Placed extends Point {
  /** The print's width. */
  w: number;
}

export interface Spacing {
  pad: number;
  title: number;
  col: number;
  row: number;
}

export const spacing = (compact: boolean, width: number): Spacing => ({
  pad: compact ? 6 : 16,
  title: compact ? 52 : 72,
  col: Math.max(12, Math.round(width * 0.2)),
  row: Math.max(10, Math.round(width * 0.14)),
});

interface Group {
  count: number;
  /** A cell's size for prints `w` wide. */
  cell(w: number): { w: number; h: number };
  /** Room under the group, for its label. */
  below?: number;
}

export interface GroupLayout {
  /** Each cell's top-left corner. */
  cells: Point[];
  cell: { w: number; h: number };
  top: number;
  /** Just under the last row: where the group's label goes. */
  bottom: number;
  height: number;
}

/**
 * The largest print width at which every group fits the area, stacked top to
 * bottom under a fixed `head`, each group in as few rows as its width allows.
 * Whatever room is left moves everything under the title down a little, so it
 * sits in the area rather than at its top; `shift` says how far.
 */
export function fitGroups(
  box: { w: number; h: number },
  head: (w: number) => number,
  groups: Group[],
  max: number,
  compact: boolean,
): { w: number; groups: GroupLayout[]; fits: boolean; shift: number } {
  const tryWidth = (w: number) => {
    const space = spacing(compact, w);
    const inner = box.w - 2 * space.pad;
    let y = space.pad + head(w);
    const placed: GroupLayout[] = [];
    let fits = true;
    for (const group of groups) {
      const cell = group.cell(w);
      if (group.count === 0) {
        placed.push({ cells: [], cell, top: y, bottom: y, height: 0 });
        continue;
      }
      if (cell.w > inner) fits = false;
      const cols = Math.max(1, Math.min(group.count, Math.floor((inner + space.col) / (cell.w + space.col))));
      const rows = Math.ceil(group.count / cols);
      const top = y;
      const cells: Point[] = [];
      for (let i = 0; i < group.count; i++) {
        const row = Math.floor(i / cols);
        const inRow = Math.min(cols, group.count - row * cols);
        const rowWidth = inRow * cell.w + (inRow - 1) * space.col;
        const col = i % cols;
        cells.push({
          x: (box.w - rowWidth) / 2 + col * (cell.w + space.col),
          y: top + row * (cell.h + space.row),
        });
      }
      const rowsHeight = rows * cell.h + (rows - 1) * space.row;
      const height = rowsHeight + (group.below ?? 0);
      placed.push({ cells, cell, top, bottom: top + rowsHeight, height });
      y += height + space.row * 1.6;
    }
    const free = box.h - space.pad - (y - space.row * 1.6);
    if (free < 0) fits = false;
    const shift = Math.round(Math.min(120, Math.max(0, free * 0.4)));
    const shifted = placed.map((group) => ({
      ...group,
      cells: group.cells.map((cell) => ({ x: cell.x, y: cell.y + shift })),
      top: group.top + shift,
      bottom: group.bottom + shift,
    }));
    return { w, groups: shifted, fits, shift };
  };
  for (let w = Math.floor(max); w > MIN_PRINT; w--) {
    const result = tryWidth(w);
    if (result.fits) return result;
  }
  return tryWidth(MIN_PRINT);
}

const printHeight = (w: number) => w * PRINT_RATIO;

/** Section 1: each true pair, then the hostile roles in a row below. */
export function rolesLayout(
  box: { w: number; h: number },
  pairs: number,
  hostiles: number,
  compact: boolean,
) {
  const max = compact ? 118 : 150;
  const caption = compact ? 38 : 40;
  const tag = 30;
  const fit = fitGroups(
    box,
    () => spacing(compact, 0).title,
    [
      { count: pairs, cell: (w) => ({ w: pairWidth(w), h: printHeight(w) + caption }) },
      { count: hostiles, cell: (w) => ({ w: Math.max(hostileWidth(w), 100), h: printHeight(hostileWidth(w)) + tag }) },
    ],
    max,
    compact,
  );
  return { print: fit.w, pairs: fit.groups[0]!, hostiles: fit.groups[1]!, fits: fit.fits, caption, tag };
}

/** The Sidechick and Heartbreakers are shown a little larger than the pairs. */
export const hostileWidth = (w: number) => Math.round(w * 1.25);

/** Two prints with a heart, or a thread, between them. */
export const pairWidth = (w: number) => 2 * w + Math.max(22, w * 0.5);

/** Section 2: every true pair with its stamp. */
export function pairsLayout(box: { w: number; h: number }, pairs: number, compact: boolean) {
  const max = compact ? 118 : 150;
  const stamp = (w: number) => stampSize(w) * 1.15 + 18;
  const fit = fitGroups(
    box,
    () => spacing(compact, 0).title,
    // The stamp sits under the pair, clear of the names on the prints.
    [{ count: pairs, cell: (w) => ({ w: pairWidth(w), h: printHeight(w) + 4 + stamp(w) }) }],
    max,
    compact,
  );
  return { print: fit.w, pairs: fit.groups[0]!, fits: fit.fits };
}

/** A stamp's type size for prints `w` wide. */
export const stampSize = (w: number) => Math.round(Math.min(26, Math.max(16, w * 0.22)));

/**
 * Sections 3 and 4: one player large at the top, with their stamp beside them,
 * then the people their thread or their count leads to.
 */
export function focusLayout(
  box: { w: number; h: number },
  groups: {
    count: number;
    /** A label for the whole group, under it. */
    label: boolean;
    /** A paper caption under each print, such as "Hooked: Aadit". */
    caption?: boolean;
  }[],
  compact: boolean,
) {
  const max = compact ? 104 : 132;
  const label = compact ? 38 : 40;
  const fit = fitGroups(
    box,
    (w) => spacing(compact, 0).title + printHeight(w * 1.3) + Math.max(36, w * 0.45),
    groups.map((group) => ({
      count: group.count,
      below: group.label ? 40 : 0,
      cell: (w: number) =>
        group.caption
          ? { w: Math.max(w, compact ? 72 : 96), h: printHeight(w) + label }
          : { w, h: printHeight(w) },
    })),
    max,
    compact,
  );
  const space = spacing(compact, 0);
  const lead = fit.w * 1.3;
  return {
    print: fit.w,
    lead: { x: (box.w - lead) / 2, y: space.pad + space.title + fit.shift, w: lead },
    groups: fit.groups,
    fits: fit.fits,
    label,
  };
}

// --- The full map ----------------------------------------------------------------------

/** The map's role tag under each print. */
export const RING_TAG = 24;

/**
 * Everyone round an ellipse that fills the space, so the threads between them
 * cross the middle and never a face. When even small prints do not fit, the
 * map grows past the screen and is moved around by scrolling.
 */
export function ringLayout(count: number, box: { w: number; h: number }) {
  const margin = 14;
  const gap = 8;
  /** Each print's box: its width (or its tag's, if wider) and its height with the tag. */
  const extent = (w: number) => ({ w: Math.max(w, 76), h: printHeight(w) + RING_TAG });
  const place = (w: number, size: { w: number; h: number }) => {
    const { w: across, h: down } = extent(w);
    const rx = (size.w - across) / 2 - margin;
    const ry = (size.h - down) / 2 - margin;
    if (rx <= 0 || ry <= 0) return null;
    const spots = evenlyRound(count, { x: size.w / 2, y: size.h / 2 }, rx, ry);
    // No two prints may overlap, neighbors included at the ends of the ring.
    for (let i = 0; i < count; i++)
      for (let j = i + 1; j < count; j++) {
        const a = spots[i]!;
        const b = spots[j]!;
        if (Math.abs(a.x - b.x) < across + gap && Math.abs(a.y - b.y) < down + gap) return null;
      }
    return spots;
  };
  let size = { w: Math.max(320, box.w), h: Math.max(360, box.h) };
  let w = 60;
  let spots: Point[] | null = null;
  search: for (let grow = 0; grow < 40; grow++) {
    for (w = 132; w >= 60; w--) {
      spots = place(w, size);
      if (spots) break search;
    }
    size = { w: size.w * 1.08, h: size.h * 1.08 };
  }
  const centre = { x: size.w / 2, y: size.h / 2 };
  const placed = spots ?? evenlyRound(count, centre, size.w / 3, size.h / 3);
  const h = printHeight(w) + RING_TAG;
  const prints = placed.map((at) => {
    // Each thread is pinned to the side of the print that faces the middle.
    const toward = { x: centre.x - at.x, y: centre.y - at.y };
    const length = Math.hypot(toward.x, toward.y) || 1;
    const reach = Math.min(w, h) * 0.4;
    return {
      x: at.x - w / 2,
      y: at.y - h / 2,
      w,
      pin: { x: at.x + (toward.x / length) * reach, y: at.y + (toward.y / length) * reach },
    };
  });
  return { size, print: w, prints };
}

/**
 * `count` points round an ellipse, from the top and clockwise, equally far
 * apart along the curve. Equal angles would crowd its narrow ends.
 */
export function evenlyRound(count: number, centre: Point, rx: number, ry: number): Point[] {
  const steps = 720;
  const point = (k: number) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * k) / steps;
    return { x: centre.x + rx * Math.cos(angle), y: centre.y + ry * Math.sin(angle) };
  };
  const along = [0];
  for (let k = 1; k <= steps; k++) {
    const a = point(k - 1);
    const b = point(k);
    along.push(along[k - 1]! + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const total = along[steps]!;
  const points: Point[] = [];
  let k = 0;
  for (let i = 0; i < count; i++) {
    const want = (total * i) / count;
    while (k < steps && along[k + 1]! < want) k++;
    const a = point(k);
    const b = point(k + 1);
    const span = along[k + 1]! - along[k]! || 1;
    const t = (want - along[k]!) / span;
    points.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }
  return points;
}
