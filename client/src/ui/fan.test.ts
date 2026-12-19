import { describe, expect, test } from "vitest";
import {
  fanLayout,
  FULL_HAND,
  LINE_GAP,
  LINE_LIFT,
  LINE_MIN,
  lineCard,
  lineLayout,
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

// --- The line on larger screens ------------------------------------------------

/** The hand's width on the game screen: the window less the screen's padding, up to 72rem. */
const handWidth = (w: number) => (w >= 576 ? Math.min(w - 48, 1152) : w);

describe("a line instead of a fan", () => {
  test("phones keep the fan; tablets, laptops and PCs get a line", () => {
    const shape = (w: number, h: number) =>
      lineCard(handWidth(w), cardWidth(w, h)) === null ? "fan" : "line";
    expect(shape(360, 640)).toBe("fan");
    expect(shape(390, 844)).toBe("fan");
    expect(shape(768, 1024)).toBe("line");
    expect(shape(1024, 768)).toBe("line");
    expect(shape(1366, 650)).toBe("line");
    expect(shape(1920, 1080)).toBe("line");
    // The game screen gives the hand less than the whole window's height.
    expect(shape(1366, 600)).toBe("line");
    expect(shape(768, 900)).toBe("line");
  });

  test("is decided for a full hand, so it never changes as cards are sent", () => {
    // Room for 3 cards side by side, but not for 7: still a fan.
    expect(lineCard(390, 87)).toBeNull();
    const width = (FULL_HAND * LINE_MIN + (FULL_HAND - 1) * LINE_GAP + 8);
    expect(lineCard(width, 150)).toBe(LINE_MIN);
    expect(lineCard(width - 1, 150)).toBeNull();
  });

  test("cards are never larger than they would be in the fan", () => {
    expect(lineCard(1872, 150)).toBe(150);
    expect(lineCard(1318, 91)).toBe(91);
  });

  describe.each(SIZES.slice(2))("at %ix%i", (w, h) => {
    const width = handWidth(w);
    const card = lineCard(width, cardWidth(w, h))!;
    const height = handHeight(cardWidth(w, h));

    for (const count of [1, 4, 7]) {
      for (const lifted of [null, 0, count - 1]) {
        test(`${count} cards, ${lifted === null ? "none" : `card ${lifted}`} selected`, () => {
          const places = lineLayout({ count, width, height, card, lifted });
          places.forEach((place, i) => {
            expect(place.turn).toBe(0);
            // On screen, in order, with a small gap and no overlap.
            expect(place.x).toBeGreaterThanOrEqual(0);
            expect(place.x + card).toBeLessThanOrEqual(width);
            const next = places[i + 1];
            if (next) expect(next.x - (place.x + card)).toBeCloseTo(LINE_GAP);
            // In full; the selected one a little higher, still inside the strip.
            expect(place.y + card * CARD_RATIO).toBeLessThanOrEqual(height + 0.01);
            const resting = places.find((_, j) => j !== lifted);
            if (i === lifted) {
              expect(place.y).toBeGreaterThanOrEqual(0);
              // The strip has room for the lift, give or take rounding.
              if (resting) expect(resting.y - place.y).toBeGreaterThan(LINE_LIFT - 1);
            }
          });
          // Centred.
          const left = places[0]!.x;
          const right = places.at(-1)!.x + card;
          expect(Math.abs(left - (width - right))).toBeLessThan(1);
        });
      }
    }
  });
});
