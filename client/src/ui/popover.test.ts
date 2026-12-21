import { expect, test } from "vitest";
import { placePopover } from "./popover";

// A 360x640 phone, with a panel 12 px from its edges.
const screen = { width: 360, height: 640 };
const panel = { left: 12, top: 12, right: 348, bottom: 628 };
const size = { width: 190, height: 240 };
const pill = (top: number, right = 328) => ({ left: right - 110, right, top, bottom: top + 36 });

test("under the button, right edges in line", () => {
  expect(placePopover(pill(100), size, panel, screen)).toEqual({ left: 138, top: 142 });
});

test("above the button near the bottom of the panel", () => {
  expect(placePopover(pill(500), size, panel, screen)).toEqual({ left: 138, top: 254 });
  // Even when the screen below the panel would have had room.
  const short = { ...panel, bottom: 400 };
  expect(placePopover(pill(350), size, short, screen).top).toBe(104);
});

test("never off the screen, whatever the panel", () => {
  // A panel with no room either way.
  const tiny = { left: 12, top: 200, right: 348, bottom: 420 };
  for (const top of [210, 300, 380]) {
    const at = placePopover(pill(top), size, tiny, screen);
    expect(at.top).toBeGreaterThanOrEqual(8);
    expect(at.top + size.height).toBeLessThanOrEqual(632);
  }
  // A button at the left: the popover starts inside the panel.
  expect(placePopover(pill(100, 140), size, panel, screen).left).toBe(20);
});
