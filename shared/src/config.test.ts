import { expect, test } from "vitest";
import { ACTIVITIES, GAME_CONFIG, HEARTBREAK_LINE, LINK_LINE } from "./index.js";

test("the link line is 40 and the heartbreak line is 70", () => {
  expect(LINK_LINE).toBe(40);
  expect(HEARTBREAK_LINE).toBe(70);
});

test("the config uses those lines", () => {
  expect(GAME_CONFIG.linkLine).toBe(LINK_LINE);
  expect(GAME_CONFIG.heartbreakLine).toBe(HEARTBREAK_LINE);
});

test("there are 8 activities, each with the brief's card line", () => {
  expect(ACTIVITIES.map((id) => GAME_CONFIG.activities[id])).toEqual([
    { name: "Movies", line: "Movie night?" },
    { name: "Games", line: "Gaming session?" },
    { name: "Food", line: "Dinner out?" },
    { name: "Travel", line: "Weekend trip?" },
    { name: "Fitness", line: "Gym today?" },
    { name: "Shopping", line: "Shopping spree?" },
    { name: "Clubbing", line: "Wanna go clubbing?" },
    { name: "Art", line: "Paint night?" },
  ]);
  expect(GAME_CONFIG.specialCards.proposal.line).toBe("You and me?");
  expect(GAME_CONFIG.specialCards.breakup.line).toBe("I'm out.");
});

test("game length, timings and points match the brief", () => {
  expect(GAME_CONFIG).toMatchObject({
    minPlayers: 6,
    maxPlayers: 12,
    rounds: 10,
    unlockRound: 4,
    phaseSeconds: { send: 30, accept: 30, discussion: 150 },
    meter: { min: 0, max: 100 },
    points: { activity: 10, proposal: 20, breakup: -20 },
    specialCardsPerRound: { proposal: 1, breakup: 1 },
    sidechickHandSize: 2,
  });
});

test("the bands by player count reach the largest room and stop there", () => {
  expect(GAME_CONFIG.victimTargets).toEqual([
    { upTo: 9, target: 2 },
    { upTo: 12, target: 3 },
  ]);
  expect(GAME_CONFIG.handSizes).toEqual([
    { upTo: 9, size: 3 },
    { upTo: 10, size: 4 },
    { upTo: 12, size: 5 },
  ]);
  for (const bands of [GAME_CONFIG.victimTargets, GAME_CONFIG.handSizes])
    expect(bands.at(-1)!.upTo).toBe(GAME_CONFIG.maxPlayers);
});
