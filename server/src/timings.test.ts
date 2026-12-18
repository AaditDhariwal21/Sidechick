import { ROOM_TIMINGS } from "@sidechick/shared";
import { expect, test } from "vitest";
import { timingsFrom } from "./timings.js";

test("the real timings unless something is given", () => {
  expect(timingsFrom(undefined)).toBe(ROOM_TIMINGS);
  expect(timingsFrom("")).toBe(ROOM_TIMINGS);
});

test("replaces only the timings given", () => {
  expect(timingsFrom('{"send":5000,"accept":4000}')).toEqual({ ...ROOM_TIMINGS, send: 5000, accept: 4000 });
});

test("ignores anything it cannot use", () => {
  expect(timingsFrom("not json")).toEqual(ROOM_TIMINGS);
  expect(timingsFrom("[1,2]")).toEqual(ROOM_TIMINGS);
  expect(timingsFrom('{"send":"fast","accept":-1,"nonsense":3}')).toEqual(ROOM_TIMINGS);
});
