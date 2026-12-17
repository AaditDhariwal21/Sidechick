// The parts of the simulator used to compare lines and explain shortfalls.

import { GAME_CONFIG } from "@sidechick/shared";
import { describe, expect, test } from "vitest";
import type { GameState } from "../engine/state.js";
import { atRound, fixedGame, propose, refusal, run, withPair, withVictims } from "../engine/testing.js";
import { emptyStats, tallyHeartbreakers } from "./heartbreakers.js";
import { withLines } from "./lines.js";
import { simulate } from "./simulate.js";

const lines = () => [GAME_CONFIG.linkLine, GAME_CONFIG.heartbreakLine];
const OLD = { linkLine: 30, heartbreakLine: 60 };

describe("playing with other lines", () => {
  test("applies them to the engine, then restores the shipped ones", () => {
    const state = withPair(atRound(fixedGame(), 4), "ann", "bo", 30);
    expect(refusal(state, propose("ann", "bo"))).toBe("meter_below_link_line");
    withLines(OLD, () => {
      expect(lines()).toEqual([30, 60]);
      expect(run(state, propose("ann", "bo")).cards[3]).toHaveLength(1);
    });
    expect(lines()).toEqual([40, 70]);
  });

  test("restores them after a failure too", () => {
    expect(() =>
      withLines(OLD, () => {
        throw new Error("stop");
      }),
    ).toThrow("stop");
    expect(lines()).toEqual([40, 70]);
  });

  // Plays real games, so it can be slow while the rest of the suite runs.
  test("plays sound games, and does not affect later ones", { timeout: 30_000 }, () => {
    const before = simulate(8, 5, 1);
    const other = withLines(OLD, () => simulate(8, 5, 1));
    expect(other).not.toEqual(before);
    expect(simulate(8, 5, 1)).toEqual(before);
  });
});

describe("why a Heartbreaker fell short", () => {
  const tally = (state: GameState) => {
    const stats = emptyStats();
    tallyHeartbreakers(stats, state);
    return stats;
  };
  /** hal was linked with each of these. `standing` ones still are. */
  const hal = (victims: string[], endedLow: string[], standing: string[]): GameState => {
    let state = withVictims(fixedGame(), "hal", victims);
    for (const id of [...victims, ...endedLow]) state = withPair(state, "hal", id, 40, false, true);
    for (const id of standing) state = withPair(state, "hal", id, 60, true);
    return state;
  };

  test.each([
    ["too few links", hal(["ann"], ["bo"], []), { few_links: 1, low_meter: 0, no_time: 0 }],
    ["meters too low", hal(["ann"], ["bo", "cat"], ["dan"]), { few_links: 0, low_meter: 1, no_time: 0 }],
    ["out of rounds", hal(["ann"], ["bo"], ["cat", "dan"]), { few_links: 0, low_meter: 0, no_time: 1 }],
    ["nothing: they reached the target", hal(["ann", "bo", "cat"], [], []), { few_links: 0, low_meter: 0, no_time: 0 }],
  ])("%s", (_label, state, shortfalls) => {
    expect(tally(state).shortfalls).toEqual(shortfalls);
  });

  test("counts victims, links and how they ended", () => {
    expect(tally(hal(["ann"], ["bo"], ["cat", "dan"]))).toMatchObject({
      players: 1,
      victims: 1,
      byVictims: [undefined, 1],
      links: 4,
      endedLow: 1,
      standing: 2,
    });
  });
});
