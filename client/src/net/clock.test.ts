import { expect, test } from "vitest";
import { clockOffset, progress, secondsLeft, serverTime } from "./clock";

test("the offset is how far the server's clock is ahead", () => {
  expect(clockOffset(10_000, 7_000)).toBe(3_000);
  expect(clockOffset(5_000, 9_000)).toBe(-4_000);
});

test("server time adds the offset to this phone's time", () => {
  expect(serverTime(3_000, 7_500)).toBe(10_500);
});

test("a phone with a wrong clock still counts down with the server", () => {
  // The phone is 2 minutes behind the server.
  const offset = clockOffset(200_000, 80_000);
  const endsAt = 205_000;
  expect(secondsLeft(endsAt, offset, 80_000)).toBe(5);
  expect(secondsLeft(endsAt, offset, 80_001)).toBe(5);
  expect(secondsLeft(endsAt, offset, 81_000)).toBe(4);
  expect(secondsLeft(endsAt, offset, 84_999)).toBe(1);
  expect(secondsLeft(endsAt, offset, 85_000)).toBe(0);
  expect(secondsLeft(endsAt, offset, 99_000)).toBe(0);
});

test("progress runs from 0 to 1 through the timed stage", () => {
  const timing = { startedAt: 1_000, endsAt: 11_000 };
  expect(progress(timing, 0, 0)).toBe(0);
  expect(progress(timing, 0, 1_000)).toBe(0);
  expect(progress(timing, 0, 6_000)).toBe(0.5);
  expect(progress(timing, 500, 6_000)).toBe(0.55);
  expect(progress(timing, 0, 20_000)).toBe(1);
  expect(progress({ startedAt: 5, endsAt: 5 }, 0, 0)).toBe(1);
});
