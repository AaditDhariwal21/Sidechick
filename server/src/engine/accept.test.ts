import { describe, expect, test } from "vitest";
import type { Action } from "./actions.js";
import { currentCards } from "./lookups.js";
import type { GameState } from "./state.js";
import { accept, activity, atRound, breakUp, END_ACCEPT, END_DISCUSSION, END_SEND, fixedGame, propose, refusal, reject, run, withPair } from "./testing.js";

const outcomes = (state: GameState, round = state.round) =>
  (state.cards[round - 1] ?? []).map(({ from, to, outcome }) => `${from}>${to} ${outcome}`);

/** ann has sent bo a card and it is now the accept phase. */
const waiting = () => run(fixedGame(), activity("ann", "bo"), END_SEND);

describe("answering a card", () => {
  test("can accept", () => {
    expect(outcomes(run(waiting(), accept("bo", "ann")))).toEqual(["ann>bo accepted"]);
  });

  test("can reject", () => {
    expect(outcomes(run(waiting(), reject("bo", "ann")))).toEqual(["ann>bo rejected"]);
  });

  test.each([
    ["a third player", accept("cat", "ann")],
    ["the sender", accept("ann", "bo")],
  ])("is refused for %s", (_label, action) => {
    expect(refusal(waiting(), action)).toBe("no_such_card");
  });

  test("is refused for an unknown player", () => {
    expect(refusal(waiting(), accept("zed", "ann"))).toBe("unknown_player");
  });

  test.each([
    ["accept then accept", accept("bo", "ann"), accept("bo", "ann")],
    ["accept then reject", accept("bo", "ann"), reject("bo", "ann")],
    ["reject then accept", reject("bo", "ann"), accept("bo", "ann")],
  ])("is final on the first tap: %s", (_label, first, second) => {
    expect(refusal(run(waiting(), first), second)).toBe("already_answered");
  });

  test.each(["false", 1, undefined])("is refused when the answer is %s, not true or false", (value) => {
    const forged = { type: "answer", playerId: "bo", from: "ann", accept: value } as unknown as Action;
    expect(refusal(waiting(), forged)).toBe("invalid_action");
  });

  test("is refused in the send phase", () => {
    const state = run(fixedGame(), activity("ann", "bo"));
    expect(refusal(state, accept("bo", "ann"))).toBe("wrong_phase");
  });

  test("is refused after the accept phase", () => {
    expect(refusal(run(waiting(), END_ACCEPT), accept("bo", "ann"))).toBe("wrong_phase");
  });

  test("counts an unanswered card as rejected", () => {
    expect(outcomes(run(waiting(), END_ACCEPT))).toEqual(["ann>bo rejected"]);
  });
});

describe("breakups", () => {
  const brokenUp = () =>
    run(withPair(atRound(fixedGame(), 4), "ann", "bo", 60, true), breakUp("ann", "bo"), END_SEND);

  test("cannot be answered, and look like no card at all", () => {
    expect(refusal(brokenUp(), accept("bo", "ann"))).toBe("no_such_card");
    expect(refusal(brokenUp(), reject("bo", "ann"))).toBe("no_such_card");
  });

  test("apply without an answer", () => {
    expect(outcomes(run(brokenUp(), END_ACCEPT))).toEqual(["ann>bo applied"]);
  });
});

describe('two "You and me?" cards crossing', () => {
  const crossed = () =>
    run(
      withPair(atRound(fixedGame(), 4), "ann", "bo", 40),
      propose("ann", "bo"),
      propose("bo", "ann"),
      END_SEND,
    );

  test("are both accepted automatically", () => {
    expect(currentCards(crossed()).map((c) => [c.outcome, c.automatic])).toEqual([
      ["accepted", true],
      ["accepted", true],
    ]);
  });

  test.each([accept("bo", "ann"), reject("ann", "bo")])("cannot be answered: %o", (action) => {
    expect(refusal(crossed(), action)).toBe("automatic_card");
  });

  test("do not make a one-way proposal automatic", () => {
    const state = run(
      withPair(atRound(fixedGame(), 4), "ann", "bo", 40),
      propose("ann", "bo"),
      activity("bo", "ann"),
      END_SEND,
    );
    expect(outcomes(state)).toEqual(["ann>bo pending", "bo>ann pending"]);
  });
});

describe("phases", () => {
  test("go send, accept, discussion, then the next round", () => {
    const accepting = run(fixedGame(), END_SEND);
    expect([accepting.round, accepting.phase]).toEqual([1, "accept"]);
    const talking = run(accepting, END_ACCEPT);
    expect([talking.round, talking.phase]).toEqual([1, "discussion"]);
    const next = run(talking, END_DISCUSSION);
    expect([next.round, next.phase]).toEqual([2, "send"]);
    expect(next.cards).toEqual([[], []]);
  });

  test("end after round 10 without a discussion", () => {
    const state = run(atRound(fixedGame(), 10), END_SEND, END_ACCEPT);
    expect([state.round, state.phase]).toEqual([10, "ended"]);
  });

  test("still have a discussion after round 9", () => {
    expect(run(atRound(fixedGame(), 9), END_SEND, END_ACCEPT).phase).toBe("discussion");
  });

  test.each([
    ["send", [END_ACCEPT, END_DISCUSSION]],
    ["accept", [END_SEND, END_DISCUSSION]],
    ["discussion", [END_SEND, END_ACCEPT]],
    ["ended", [END_SEND, END_ACCEPT, END_DISCUSSION]],
  ] as const)("refuse the wrong phase change during %s", (phase, actions) => {
    for (const action of actions) {
      expect(refusal({ ...fixedGame(), phase }, action)).toBe("wrong_phase");
    }
  });

  test("deal a fresh hand each round, with no duplicates", () => {
    let state = fixedGame();
    const hands = new Set<string>();
    for (let round = 1; round <= 6; round++) {
      state = run(state, END_SEND, END_ACCEPT, END_DISCUSSION);
      for (const player of state.players) {
        expect(player.hand).toHaveLength(player.role === "sidechick" ? 2 : 3);
        expect(new Set(player.hand).size).toBe(player.hand.length);
      }
      hands.add(state.players[0]?.hand.join() ?? "");
    }
    expect(hands.size).toBeGreaterThan(1);
  });
});
