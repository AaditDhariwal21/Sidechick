// Where each card of a hand goes: a small, tight fan like cards held in one
// hand, low on the screen. Pure, so it can be tested without a browser.

import { CARD_RATIO } from "./layout";

export interface Placed {
  /** Left and top of the card before it turns, in pixels. */
  x: number;
  y: number;
  /** Degrees, about the middle of the card's bottom edge. */
  turn: number;
}

interface FanInput {
  /** Cards in the hand. */
  count: number;
  /** The hand's strip of screen. */
  width: number;
  height: number;
  /** Card width. */
  card: number;
  /** The lifted card, if one is. */
  lifted: number | null;
}

/** Room kept clear at each edge of the screen. */
const EDGE = 4;
/** Space between a lifted card and the cards beside it. */
const GAP = 4;
/** How far the lifted card stays from the top of the strip. */
export const LIFT_TOP = 6;
/** The share of a resting card that shows above the bottom of the screen. */
export const SHOWS = 0.5;
/** Degrees between neighbouring cards, the same for any number of cards. */
const TURN = 1.3;
/** How far the outer cards drop, as a share of the card, per card from the middle, squared. */
const ARC = 0.01;

/**
 * Each resting card shows this much of its width: its corner picture, which is
 * 4% in and 25% wide with a 1.5% edge, and a little room past it to tap. Never
 * less than 36 px. The same for any number of cards, so the hand stays compact.
 */
export const stripWidth = (card: number) => Math.max(36, card * 0.305 + 6);

/** The part of a card, in its own pixels, that shows when it rests. */
const restDepth = (card: number) => card * CARD_RATIO * SHOWS;

/** A point of a card, in the card's own pixels, as it lands on the screen. */
export function onScreen(place: Placed, card: number, u: number, v: number) {
  const tall = card * CARD_RATIO;
  const a = (place.turn * Math.PI) / 180;
  const dx = u - card / 2;
  const dy = v - tall;
  return {
    x: place.x + card / 2 + dx * Math.cos(a) - dy * Math.sin(a),
    y: place.y + tall + dx * Math.sin(a) + dy * Math.cos(a),
  };
}

/** How far left and right a part of a card reaches on screen. */
export function across(
  place: Placed,
  card: number,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
) {
  const xs = [u0, u1].flatMap((u) =>
    [v0, v1].map((v) => onScreen(place, card, u, v).x),
  );
  return { left: Math.min(...xs), right: Math.max(...xs) };
}

/** The part of a resting card above the bottom of the strip, or all of a lifted one. */
export function showing(
  place: Placed,
  card: number,
  height: number,
  lifted: boolean,
) {
  if (lifted) return { left: place.x, right: place.x + card };
  return across(place, card, 0, card, 0, Math.max(1, height - place.y));
}

function arrange(
  { count, height, card, lifted }: FanInput,
  turn: number,
  gap: number,
): Placed[] {
  const tall = card * CARD_RATIO;
  const step = stripWidth(card);
  const places: Placed[] = [];
  for (let i = 0; i < count; i++) {
    const from = i - (count - 1) / 2;
    const before = places[i - 1];
    if (i === lifted) {
      // Straight, at the top, and clear of the strip of the card before it.
      const x = before
        ? across(before, card, 0, step, 0, restDepth(card)).right + gap
        : 0;
      places.push({ x, y: LIFT_TOP, turn: 0 });
      continue;
    }
    const place: Placed = {
      x: 0,
      y: height - tall * SHOWS + from * from * card * ARC,
      turn: from * turn,
    };
    if (!before) place.x = 0;
    else if (i - 1 === lifted) {
      // The card after a lifted one starts clear of it.
      const offset = across(
        { ...place, x: 0 },
        card,
        0,
        step,
        0,
        restDepth(card),
      ).left;
      place.x = before.x + card + gap - offset;
    } else place.x = before.x + step;
    places.push(place);
  }
  return places;
}

/** How far the fan reaches on screen. */
function reach(places: Placed[], { card, height, lifted }: FanInput) {
  let left = Infinity;
  let right = -Infinity;
  places.forEach((place, i) => {
    const part = showing(place, card, height, i === lifted);
    left = Math.min(left, part.left);
    right = Math.max(right, part.right);
  });
  return { left, right };
}

/**
 * The fan: the cards overlap tightly, each showing its corner picture and room
 * to tap, and only their top half shows above the bottom of the screen. A
 * lifted card rises straight above the fan, and the cards beside it slide apart
 * so none is hidden. When space is short the fan turns less, then the lifted
 * card keeps less space around it. No card ever leaves the sides.
 */
export function fanLayout(input: FanInput): Placed[] {
  const { count, width } = input;
  if (count === 0) return [];
  const room = width - 2 * EDGE;
  const turns = [1, 0.75, 0.5, 0.25, 0].map((share) => TURN * share);
  for (const gap of [GAP, 1]) {
    for (const turn of turns) {
      const places = arrange(input, turn, gap);
      const r = reach(places, input);
      if (r.right - r.left <= room) return centre(places, r, width);
    }
  }
  // Narrower than any phone the game is made for: centre it and let it be.
  const places = arrange(input, 0, 1);
  return centre(places, reach(places, input), width);
}

function centre(
  places: Placed[],
  { left, right }: ReturnType<typeof reach>,
  width: number,
): Placed[] {
  const shift = (width - (right - left)) / 2 - left;
  return places.map((place) => ({ ...place, x: place.x + shift }));
}

// --- The line ---------------------------------------------------------------

/** The most cards a hand holds. Whether it is a line is decided for a full hand. */
export const FULL_HAND = 7;
/**
 * A card in a line is never narrower than this, the smallest card the game
 * draws anywhere: when 7 do not fit at that size, it stays a fan.
 */
export const LINE_MIN = 80;
/** Space between cards in a line. */
export const LINE_GAP = 10;
/** How far a selected card rises out of the line. */
export const LINE_LIFT = 14;

/**
 * How wide each card is when a full hand fits side by side at a comfortable
 * size, or null when it does not, and the hand stays a fan. Decided for a full
 * hand, never for the cards left, so a hand does not change shape as cards are
 * sent, and every role's hand takes the same shape.
 */
export function lineCard(width: number, card: number): number | null {
  const fits = (width - 2 * EDGE - (FULL_HAND - 1) * LINE_GAP) / FULL_HAND;
  const size = Math.floor(Math.min(card, fits));
  return size >= LINE_MIN ? size : null;
}

/**
 * Cards side by side, straight, centred, with small gaps. They rest at the
 * bottom of the strip, and a selected card rises a little.
 */
export function lineLayout({
  count,
  width,
  height,
  card,
  lifted,
}: FanInput): Placed[] {
  const tall = card * CARD_RATIO;
  const rest = height - tall;
  const row = count * card + (count - 1) * LINE_GAP;
  const start = (width - row) / 2;
  return Array.from({ length: count }, (_, i) => ({
    x: start + i * (card + LINE_GAP),
    y: i === lifted ? Math.max(0, rest - LINE_LIFT) : rest,
    turn: 0,
  }));
}
