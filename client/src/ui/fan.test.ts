import { describe, expect, test } from "vitest";
import {
  fanLayout,
  onScreen,
  SHOWS,
  showing,
  stripWidth,
  type Placed,
} from "./fan";
import { CARD_RATIO, cardWidth, handHeight } from "./layout";

// Window sizes, and the hand's width in each: phones use the full width, and
// larger screens cap the hand.
const SIZES = [
  [360, 640],
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1366, 650],
  [1920, 1080],
] as const;

/** The left and right of a resting card's tap strip and corner picture, on screen. */
function strip(place: Placed, card: number) {
  const tall = card * CARD_RATIO;
  const xs = [0, stripWidth(card)].flatMap((u) =>
    [0, tall * SHOWS].map((v) => onScreen(place, card, u, v).x),
  );
  return { left: Math.min(...xs), right: Math.max(...xs) };
}

/** How wide a resting hand is on screen. */
function span(w: number, h: number, count: number) {
  const card = cardWidth(w, h);
  const width = Math.min(w, 768);
  const height = handHeight(card);
  const places = fanLayout({ count, width, height, card, lifted: null });
  const parts = places.map((p) => showing(p, card, height, false));
  return {
    width,
    places,
    used:
      Math.max(...parts.map((p) => p.right)) -
      Math.min(...parts.map((p) => p.left)),
  };
}

describe.each(SIZES)("at %ix%i", (w, h) => {
  const card = cardWidth(w, h);
  const width = Math.min(w, 768);
  const height = handHeight(card);

  for (let count = 1; count <= 7; count++) {
    for (const lifted of [
      null,
      ...Array.from({ length: count }, (_, i) => i),
    ]) {
      test(`${count} cards, ${lifted === null ? "none" : `card ${lifted}`} lifted`, () => {
        const places = fanLayout({ count, width, height, card, lifted });
        expect(places).toHaveLength(count);
        places.forEach((place, i) => {
          // No card goes off either side.
          const shows = showing(place, card, height, i === lifted);
          expect(shows.left).toBeGreaterThanOrEqual(0);
          expect(shows.right).toBeLessThanOrEqual(width);
          if (i === lifted) {
            // Straight, and fully on screen.
            expect(place.turn).toBe(0);
            expect(place.y).toBeGreaterThanOrEqual(0);
            return;
          }
          // About the top half of a resting card shows.
          expect(height - place.y).toBeGreaterThan(card * CARD_RATIO * 0.4);
          expect(height - place.y).toBeLessThanOrEqual(
            card * CARD_RATIO * SHOWS + 0.01,
          );
          // Every other card keeps its corner picture and room to tap on
          // screen, not covered by the next card...
          const { left, right } = strip(place, card);
          const next = places[i + 1];
          if (next && i + 1 !== lifted) {
            expect(next.x - place.x).toBeGreaterThanOrEqual(
              stripWidth(card) - 0.01,
            );
            expect(next.turn).toBeGreaterThanOrEqual(place.turn);
          }
          // ...nor by the lifted card.
          const up = lifted === null ? undefined : places[lifted];
          if (up) expect(right <= up.x || left >= up.x + card).toBe(true);
        });
      });
    }
  }

  test("fewer cards keep the same tight overlap", () => {
    for (const count of [2, 4, 7]) {
      const { places } = span(w, h, count);
      for (let i = 1; i < places.length; i++)
        expect(places[i]!.x - places[i - 1]!.x).toBeCloseTo(stripWidth(card));
    }
  });
});

test("the tap strip is never under 36 px, and always holds the corner picture", () => {
  for (const card of [80, 95, 120, 150]) {
    expect(stripWidth(card)).toBeGreaterThanOrEqual(36);
    expect(stripWidth(card)).toBeGreaterThan(card * 0.305);
  }
});

test("7 cards on a 360 px phone take about 85% of the width", () => {
  const { used, width } = span(360, 640, 7);
  expect(used / width).toBeGreaterThan(0.8);
  expect(used / width).toBeLessThan(0.9);
});

test("on larger screens the hand stays compact in the middle", () => {
  for (const [w, h] of SIZES.slice(2)) {
    const { used, width, places } = span(w, h, 7);
    expect(used).toBeLessThan(width * 0.65);
    const card = cardWidth(w, h);
    const parts = places.map((p) => showing(p, card, handHeight(card), false));
    const left = Math.min(...parts.map((p) => p.left));
    const right = Math.max(...parts.map((p) => p.right));
    expect(Math.abs(left - (width - right))).toBeLessThan(1);
  }
});
