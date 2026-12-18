// The one line each finished game leaves in the server log, for playtests.

import { ROOM_TIMINGS as T } from "@sidechick/shared";
import { expect, test, vi } from "vitest";
import type { GameLog } from "./gameLog.js";
import { at, Harness, NAMES } from "./testing.js";

const logOf = (h: Harness): GameLog => {
  expect(h.logged).toHaveLength(1);
  return JSON.parse(h.logged[0]!) as GameLog;
};

test("a normal end: one line with how the game went", () => {
  const h = new Harness();
  const { ids } = h.game(7);
  h.until(at(ids, 0), "finale");
  expect(h.logged).toEqual([]);
  h.until(at(ids, 0), "reveal");

  const log = logOf(h);
  expect(log).toMatchObject({ type: "sidechick_game", ending: "normal", players: 7, bots: 0, roundsPlayed: 10 });
  // Nobody tapped End discussion, so each of the 9 ran its full length.
  expect(log.discussionSeconds).toEqual(Array(9).fill(T.discussion / 1000));
  expect(log.results).toHaveLength(7);
  expect(log.results.every(({ result }) => result === "win" || result === "lose")).toBe(true);
  const roles = log.results.map(({ role }) => role);
  expect(roles.filter((role) => role === "heartbreaker")).toHaveLength(log.heartbreakers.length);
  expect(roles.filter((role) => role === "committed").length % 2).toBe(0);
  for (const heartbreaker of log.heartbreakers)
    expect(heartbreaker).toEqual({ victims: expect.any(Number), target: expect.any(Number) });
});

test("names nobody: no names, player IDs, tokens or room code", () => {
  const h = new Harness();
  const { room, ids, seats } = h.game(8);
  h.until(at(ids, 0), "send");
  room.leave(at(ids, 3));
  h.until(at(ids, 0), "reveal");
  const line = h.logged[0]!;
  for (const secret of [...NAMES.slice(0, 8), ...ids, ...seats.map((seat) => seat.token), room.code])
    expect(line).not.toContain(secret);
  // Only these keys, all counts or roles.
  expect(Object.keys(JSON.parse(line)).sort()).toEqual(
    ["bots", "discussionSeconds", "ending", "heartbreakers", "players", "results", "roundsPlayed", "type"],
  );
});

test("someone who left is counted as left", () => {
  const h = new Harness();
  const { room, ids } = h.game(7);
  h.until(at(ids, 0), "send");
  room.leave(at(ids, 2));
  h.until(at(ids, 0), "reveal");
  expect(logOf(h).results.filter(({ result }) => result === "left")).toHaveLength(1);
});

test("a discussion ended by everyone tapping is logged at its real length", () => {
  const h = new Harness();
  const { room, ids } = h.game(6);
  h.until(at(ids, 0), "discussion");
  h.clock.advance(T.flip + 20_000);
  for (const id of ids) room.setReady(id, true);
  h.until(at(ids, 0), "send");
  room.endGame(at(ids, 0));
  expect(logOf(h).discussionSeconds).toEqual([20]);
});

test("End game: how far it got, and no winners", () => {
  const h = new Harness();
  const { room, ids } = h.game(6);
  for (let round = 1; round < 3; round++) h.until(at(ids, 0), "discussion"), h.until(at(ids, 0), "send");
  expect(h.view(at(ids, 0)).game?.round).toBe(3);
  expect(room.endGame(at(ids, 0))).toBeNull();

  const log = logOf(h);
  expect(log).toMatchObject({ ending: "endedByHost", players: 6, roundsPlayed: 2 });
  expect(log.discussionSeconds).toHaveLength(2);
  expect(log.results.every(({ result }) => result === null)).toBe(true);
});

test("ended in a discussion: that round counts as played", () => {
  const h = new Harness();
  const { room, ids } = h.game(6);
  h.until(at(ids, 0), "discussion");
  room.endGame(at(ids, 0));
  expect(logOf(h)).toMatchObject({ roundsPlayed: 1, discussionSeconds: [] });
});

test("a log that fails never stops the game", () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const h = new Harness({
    log: () => {
      throw new Error("disk full");
    },
  });
  const { room, ids } = h.game(6);
  h.until(at(ids, 0), "reveal");
  expect(room.revealNext(at(ids, 0), 1)).toBeNull();
  expect(error).toHaveBeenCalledWith("Writing the game log failed:", expect.any(Error));
  error.mockRestore();
});
