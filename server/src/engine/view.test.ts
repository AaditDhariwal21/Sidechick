// Leak tests. Each expected view is written out in full, so an extra field fails.

import type { PlayerView, RevealStep } from "@sidechick/shared";
import { describe, expect, test } from "vitest";
import type { GameState } from "./state.js";
import { accept, activity, atRound, breakUp, END_ACCEPT, END_DISCUSSION, END_SEND, fixedGame, leave, propose, reject, run, withPair, withVictims } from "./testing.js";
import { hideAndSeek } from "./view-scramble.js";
import { getPlayerView } from "./view.js";

/** Round 4, with something secret going on between most players. */
function sendPhase(): GameState {
  let state = atRound(fixedGame(), 4);
  state = withPair(state, "ann", "bo", 40);
  state = withPair(state, "ann", "sid", 60, true);
  state = withPair(state, "cat", "dan", 40);
  state = withPair(state, "cat", "hal", 70, true);
  state = withVictims(state, "hal", ["eve"]);
  return run(
    state,
    propose("ann", "bo"),
    activity("ann", "cat", "food"),
    activity("bo", "ann", "food"),
    breakUp("sid", "ann"),
    propose("cat", "dan"),
    propose("dan", "cat"),
    breakUp("hal", "cat"),
    activity("fay", "eve", "games"),
  );
}

const acceptPhase = () =>
  run(sendPhase(), END_SEND, accept("bo", "ann"), reject("ann", "bo"), accept("eve", "fay"));
const discussion = () => run(acceptPhase(), END_ACCEPT);
const ended = () =>
  run(atRound(run(discussion(), END_DISCUSSION), 10), END_SEND, END_ACCEPT);

function view(state: GameState, id: string, step: RevealStep | 0 = 0): PlayerView {
  const result = getPlayerView(state, id, step);
  if (!result) throw new Error(`No view for ${id}`);
  return result;
}

const players = [
  { id: "ann", name: "Ann", active: true },
  { id: "bo", name: "Bo", active: true },
  { id: "cat", name: "Cat", active: true },
  { id: "dan", name: "Dan", active: true },
  { id: "eve", name: "Eve", active: true },
  { id: "fay", name: "Fay", active: true },
  { id: "sid", name: "Sid", active: true },
  { id: "hal", name: "Hal", active: true },
];

const composition = { committed: 6, sidechick: 1, heartbreaker: 1 };

const metersBefore = [
  { players: ["ann", "bo"], meter: 40 },
  { players: ["ann", "sid"], meter: 60 },
  { players: ["cat", "dan"], meter: 40 },
  { players: ["cat", "hal"], meter: 70 },
];

const metersAfter = [
  { players: ["ann", "bo"], meter: 60 },
  { players: ["ann", "sid"], meter: 40 },
  { players: ["cat", "dan"], meter: 60 },
  { players: ["cat", "hal"], meter: 50 },
  { players: ["eve", "fay"], meter: 10 },
];

const annSelf = {
  role: "committed",
  favorites: { own: "movies", partner: "food" },
  partnerLeft: false,
  victimProgress: null,
  links: ["sid"],
  hand: ["movies", "games", "food"],
  used: { activities: ["food"], targets: ["bo", "cat"], proposal: true, breakup: false },
};

const proposalToBo = { round: 4, from: "ann", to: "bo", card: { kind: "proposal" } };
const foodToCat = { round: 4, from: "ann", to: "cat", card: { kind: "activity", activity: "food" } };
const foodFromBo = { round: 4, from: "bo", to: "ann", card: { kind: "activity", activity: "food" } };
const breakupFromSid = { round: 4, from: "sid", to: "ann", card: { kind: "breakup" } };

describe("the complete view of a Committed player", () => {
  test("in the send phase: nothing incoming at all", () => {
    expect(view(sendPhase(), "ann")).toStrictEqual({
      playerId: "ann",
      round: 4,
      phase: "send",
      composition,
      players,
      meters: metersBefore,
      board: null,
      self: annSelf,
      inbox: [],
      history: [
        { ...proposalToBo, outcome: "pending" },
        { ...foodToCat, outcome: "pending" },
      ],
      reveal: null,
    });
  });

  test("in the accept phase: incoming cards, the breakup included, no results", () => {
    expect(view(acceptPhase(), "ann")).toStrictEqual({
      playerId: "ann",
      round: 4,
      phase: "accept",
      composition,
      players,
      meters: metersBefore,
      board: null,
      self: annSelf,
      inbox: [
        { from: "bo", card: foodFromBo.card, response: "rejected", automatic: false },
        { from: "sid", card: breakupFromSid.card, response: null, automatic: false },
      ],
      history: [
        { ...proposalToBo, outcome: "pending" },
        { ...foodToCat, outcome: "pending" },
      ],
      reveal: null,
    });
  });

  test("in the discussion: results, the breakup and the board", () => {
    expect(view(discussion(), "ann")).toStrictEqual({
      playerId: "ann",
      round: 4,
      phase: "discussion",
      composition,
      players,
      meters: metersAfter,
      board: [
        { playerId: "ann", changes: [{ playerId: "bo", change: 20, meter: 60 }, { playerId: "sid", change: -20, meter: 40 }] },
        { playerId: "bo", changes: [{ playerId: "ann", change: 20, meter: 60 }] },
        { playerId: "cat", changes: [{ playerId: "dan", change: 20, meter: 60 }, { playerId: "hal", change: -20, meter: 50 }] },
        { playerId: "dan", changes: [{ playerId: "cat", change: 20, meter: 60 }] },
        { playerId: "eve", changes: [{ playerId: "fay", change: 10, meter: 10 }] },
        { playerId: "fay", changes: [{ playerId: "eve", change: 10, meter: 10 }] },
        { playerId: "hal", changes: [{ playerId: "cat", change: -20, meter: 50 }] },
        { playerId: "sid", changes: [{ playerId: "ann", change: -20, meter: 40 }] },
      ],
      self: { ...annSelf, links: ["bo"] },
      inbox: [],
      history: [
        { ...proposalToBo, outcome: "accepted" },
        { ...foodToCat, outcome: "rejected" },
        { ...foodFromBo, outcome: "rejected" },
        { ...breakupFromSid, outcome: "applied" },
      ],
      reveal: null,
    });
  });

  test("once ended: the same private data, plus the reveal", () => {
    const state = ended();
    const result = view(state, "ann", 5);
    const all = state.reveal!;
    expect(result).toStrictEqual({
      playerId: "ann",
      round: 10,
      phase: "ended",
      composition,
      players,
      meters: metersAfter,
      board: players.map((p) => ({ playerId: p.id, changes: [] })).sort((x, y) => x.playerId.localeCompare(y.playerId)),
      self: {
        ...annSelf,
        links: ["bo"],
        hand: state.players[0]?.hand,
        used: { activities: [], targets: [], proposal: false, breakup: false },
      },
      inbox: [],
      history: [
        { ...proposalToBo, outcome: "accepted" },
        { ...foodToCat, outcome: "rejected" },
        { ...foodFromBo, outcome: "rejected" },
        { ...breakupFromSid, outcome: "applied" },
      ],
      reveal: {
        step: 5,
        leftPlayerIds: [],
        roles: all.roles,
        pairChecks: all.pairChecks,
        sidechickResults: all.sidechickResults,
        heartbreakerResults: all.heartbreakerResults,
        personal: {
          verdict: all.verdicts.find((v) => v.playerId === "ann"),
          finalMap: all.finalMap,
        },
      },
    });
  });
});

describe("a game that ends with something happening in round 10", () => {
  const ROUND_10 = atRound(sendPhase(), 10);
  // Moves round 4's cards into round 10.
  const lastSends: GameState = {
    ...ROUND_10,
    cards: ROUND_10.cards.map((_, i) =>
      i === 9 ? (sendPhase().cards[3] ?? []).map((c) => ({ ...c, round: 10 })) : [],
    ),
  };
  const answering = run(lastSends, END_SEND, accept("bo", "ann"), accept("eve", "fay"));
  const over = run(answering, END_ACCEPT);
  const everyone = players.map((p) => p.id);

  test("has results worth hiding", () => {
    expect(view(over, "ann", 5).self.links).toEqual(["bo"]);
    expect(view(over, "ann", 5).meters).not.toEqual(view(answering, "ann").meters);
    expect(view(over, "hal", 5).self.victimProgress?.victims).toEqual(["eve", "cat"]);
  });

  test.each([0, 1, 2, 3, 4] as const)("hides those results at step %i", (step) => {
    for (const id of everyone) {
      const { reveal, ...rest } = view(over, id, step);
      const { reveal: _none, ...before } = view(answering, id);
      expect(rest).toStrictEqual({ ...before, phase: "ended", inbox: [] });
      expect(reveal?.step ?? 0).toBe(step);
    }
  });

  test("hides everything unless a step is asked for", () => {
    expect(view(over, "ann").reveal).toBeNull();
    expect(view(over, "ann")).toStrictEqual(view(over, "ann", 0));
  });

  test("adds one part of the reveal per step", () => {
    const filled = ([1, 2, 3, 4, 5] as const).map((step) => {
      const { pairChecks, sidechickResults, heartbreakerResults, personal } = view(over, "bo", step).reveal!;
      return [pairChecks, sidechickResults, heartbreakerResults, personal].map((part) => part !== null);
    });
    expect(filled).toEqual([
      [false, false, false, false],
      [true, false, false, false],
      [true, true, false, false],
      [true, true, true, false],
      [true, true, true, true],
    ]);
  });

  test("gives each player only their own verdict", () => {
    for (const id of everyone) {
      expect(view(over, id, 5).reveal?.personal?.verdict?.playerId).toBe(id);
      expect(JSON.stringify(view(over, id, 5))).not.toContain('"verdicts"');
    }
  });

  test.each([0, 1, 4, 5] as const)("leaks nothing else at step %i", (step) => {
    for (const id of everyone) {
      const scrambled: GameState = {
        ...hideAndSeek(over, id),
        beforeResults: hideAndSeek(answering, id),
      };
      expect(view(scrambled, id, step)).toStrictEqual(view(over, id, step));
    }
  });
});

describe("other roles", () => {
  test("a Heartbreaker sees their own victims and target", () => {
    expect(view(sendPhase(), "hal").self).toStrictEqual({
      role: "heartbreaker",
      favorites: null,
      partnerLeft: false,
      victimProgress: { victims: ["eve"], target: 3 },
      links: ["cat"],
      hand: ["movies", "games", "food"],
      used: { activities: [], targets: ["cat"], proposal: false, breakup: true },
    });
    expect(view(discussion(), "hal").self.victimProgress?.victims).toEqual(["eve", "cat"]);
  });

  test("a Sidechick gets no favorites and no victim data", () => {
    const self = view(sendPhase(), "sid").self;
    expect([self.favorites, self.victimProgress, self.hand]).toEqual([null, null, ["movies", "games"]]);
  });

  test("a mutual proposal shows as already accepted", () => {
    expect(view(acceptPhase(), "cat").inbox).toEqual([
      { from: "ann", card: foodToCat.card, response: null, automatic: false },
      { from: "dan", card: { kind: "proposal" }, response: "accepted", automatic: true },
      { from: "hal", card: { kind: "breakup" }, response: null, automatic: false },
    ]);
    // Their own card still shows no result.
    expect(view(acceptPhase(), "cat").history.map((c) => c.outcome)).toEqual(["pending"]);
  });

  test("there is no view for someone who is not in the game", () => {
    expect(getPlayerView(fixedGame(), "zed")).toBeNull();
  });

  test("a view is a copy: changing it does not change the game", () => {
    const state = discussion();
    const before = JSON.stringify(state);
    const copy = view(state, "hal");
    copy.self.hand.pop();
    copy.self.victimProgress?.victims.push("ann");
    copy.players.pop();
    copy.history.forEach((c) => (c.card = { kind: "proposal" }));
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("nothing hidden reaches any view", () => {
  const stages: [string, () => GameState][] = [
    ["send", sendPhase],
    ["accept", acceptPhase],
    ["discussion", discussion],
    ["next round", () => run(discussion(), END_DISCUSSION)],
    ["ended", ended],
    ["after a leave", () => run(acceptPhase(), leave("bo"))],
  ];

  // Rewrite everything a player must not know. Their view must not move at all.
  test.each(stages)("%s", (_label, build) => {
    const state = build();
    for (const { id } of state.players) {
      const scrambled = hideAndSeek(state, id);
      expect(scrambled).not.toEqual(state);
      expect(view(scrambled, id)).toStrictEqual(view(state, id));
    }
  });

  test.each(stages)("no generator state in any %s view", (_label, build) => {
    const state = build();
    for (const { id } of state.players) {
      expect(JSON.stringify(view(state, id))).not.toContain("rng");
    }
  });
});
