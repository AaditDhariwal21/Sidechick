import { GAME_CONFIG, type Card } from "@sidechick/shared";
import { expect, test } from "vitest";
import { canReceive } from "./targets";

const food: Card = { kind: "activity", activity: "food" };
const proposal: Card = { kind: "proposal" };
const breakup: Card = { kind: "breakup" };
const { linkLine } = GAME_CONFIG;

test("an activity card can go to anyone not yet sent a card", () => {
  expect(canReceive(food, { meter: 0, linked: false, used: false })).toBe(true);
  expect(canReceive(food, { meter: 90, linked: true, used: false })).toBe(true);
});

test("'You and me?' goes only to an unlinked player at or over the link line", () => {
  expect(
    canReceive(proposal, { meter: linkLine, linked: false, used: false }),
  ).toBe(true);
  expect(
    canReceive(proposal, { meter: linkLine - 1, linked: false, used: false }),
  ).toBe(false);
  expect(canReceive(proposal, { meter: 90, linked: true, used: false })).toBe(
    false,
  );
});

test("'I'm out.' goes only to a linked player", () => {
  expect(canReceive(breakup, { meter: 90, linked: true, used: false })).toBe(
    true,
  );
  expect(canReceive(breakup, { meter: 90, linked: false, used: false })).toBe(
    false,
  );
});

test("a player already sent a card this round gets no other", () => {
  for (const card of [food, proposal, breakup, null]) {
    expect(canReceive(card, { meter: 90, linked: true, used: true })).toBe(
      false,
    );
    expect(canReceive(card, { meter: 90, linked: false, used: true })).toBe(
      false,
    );
  }
});
