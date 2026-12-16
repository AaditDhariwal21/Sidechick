// A small, fast version of `npm run simulate`.

import { describe, expect, test } from "vitest";
import type { GameState } from "../engine/state.js";
import { activity, fixedGame, run, withPair } from "../engine/testing.js";
import { hideAndSeek } from "../engine/view-scramble.js";
import { getPlayerView } from "../engine/view.js";
import { findViolations } from "./invariants.js";
import { runGame } from "./runGame.js";
import { simulate } from "./simulate.js";

const sizes = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15];

describe("bot games", () => {
  test.each(sizes)("finish cleanly with %i players", (size) => {
    const { roles } = simulate(size, 5, 1);
    const judged = roles.committed.players + roles.sidechick.players + roles.heartbreaker.players;
    expect(judged).toBe(5 * size);
  });

  test.each(sizes)("stay sound when players leave, with %i players", (size) => {
    let left = 0;
    for (let seed = 0; seed < 5; seed++) {
      const state = runGame(size, seed, { leaveChance: 0.02 });
      left += state.players.filter((p) => !p.active).length;
    }
    expect(left).toBeGreaterThan(0);
  });

  test("leave a finished state that survives JSON unchanged", () => {
    const state = runGame(11, 3, { leaveChance: 0.02 });
    expect(JSON.parse(JSON.stringify(state))).toStrictEqual(state);
  });

  test("replay exactly from a seed", () => {
    expect(runGame(9, 42)).toStrictEqual(runGame(9, 42));
  });

  test("actually use links, breakups and victims", () => {
    const games = Array.from({ length: 20 }, (_, seed) => runGame(8, seed));
    const cards = games.flatMap((g) => g.cards.flat());
    expect(cards.some((c) => c.card.kind === "proposal" && c.outcome === "accepted")).toBe(true);
    expect(cards.some((c) => c.card.kind === "breakup" && c.outcome === "applied")).toBe(true);
    expect(games.some((g) => g.players.some((p) => p.victims.length > 0))).toBe(true);
  });

  test("never leak anything into a view", () => {
    let checked = 0;
    let seen = "";
    for (const seed of [1, 2, 3]) {
      runGame(9, seed, {
        leaveChance: 0.02,
        onState(state) {
          // Once per phase change is plenty: check all views then.
          const moment = `${seed}:${state.round}:${state.phase}`;
          if (moment === seen) return;
          seen = moment;
          const midway: GameState = state;
          for (const { id } of midway.players) {
            expect(getPlayerView(hideAndSeek(midway, id), id)).toStrictEqual(
              getPlayerView(midway, id),
            );
            checked += 1;
          }
        },
      });
    }
    expect(checked).toBeGreaterThan(500);
  });
});

describe("the invariant checker", () => {
  const sound = () => fixedGame();
  const change = (id: string, patch: object): GameState => ({
    ...sound(),
    players: sound().players.map((p) => (p.id === id ? { ...p, ...patch } : p)),
  });

  test("passes a sound state", () => {
    expect(findViolations(sound())).toEqual([]);
  });

  test.each([
    ["a meter above 100", withPair(sound(), "ann", "bo", 110), /meter/],
    ["a meter below 0", withPair(sound(), "ann", "bo", -10), /meter/],
    ["a link before round 4", withPair(sound(), "ann", "bo", 60, true), /before round 4/],
    ["a link with someone who left", { ...change("ann", { active: false, hand: [] }), relationships: withPair(sound(), "ann", "bo", 10).relationships }, /after one left/],
    ["a short hand", change("ann", { hand: ["movies"] }), /holds 1 cards/],
    ["a duplicate type", change("ann", { hand: ["art", "art", "food"] }), /duplicate type/],
    ["a repeated victim", change("hal", { victims: ["ann", "ann"] }), /repeated victim/],
    ["a Heartbreaker as their own victim", change("hal", { victims: ["hal"] }), /own victim/],
    ["an early end", { ...sound(), phase: "ended" as const }, /ended in round 1/],
  ])("reports %s", (_label, state, message) => {
    expect(findViolations(state).join("; ")).toMatch(message);
  });

  test("reports two cards to one target", () => {
    const state = run(sound(), activity("ann", "bo"));
    const [first] = state.cards[0] ?? [];
    const doubled = { ...state, cards: [[first!, first!]] };
    expect(findViolations(doubled).join()).toMatch(/two cards/);
  });

  test("reports a missing verdict", () => {
    const ended = runGame(6, 1);
    const reveal = ended.reveal!;
    const short = { ...ended, reveal: { ...reveal, verdicts: reveal.verdicts.slice(1) } };
    expect(findViolations(short).join()).toMatch(/verdict/);
  });
});
