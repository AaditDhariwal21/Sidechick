import { describe, expect, test } from "vitest";
import type { Action } from "./actions.js";
import { currentCards } from "./lookups.js";
import type { GameState } from "./state.js";
import { accept, activity, atRound, breakUp, END_ACCEPT, END_SEND, fixedGame, propose, refusal, run, withPair } from "./testing.js";

const round4 = () => atRound(fixedGame(), 4);
const sent = (state: GameState) =>
  currentCards(state).map(({ from, to, card, outcome }) => ({ from, to, card, outcome }));

const deactivate = (state: GameState, id: string): GameState => ({
  ...state,
  players: state.players.map((p) => (p.id === id ? { ...p, active: false } : p)),
});

describe("sending an activity card", () => {
  test("records the card as pending", () => {
    const state = run(fixedGame(), activity("ann", "bo", "food"));
    expect(sent(state)).toEqual([
      { from: "ann", to: "bo", card: { kind: "activity", activity: "food" }, outcome: "pending" },
    ]);
  });

  test("works for every card in the hand, each to a different player", () => {
    const state = run(
      fixedGame(),
      activity("ann", "bo", "movies"),
      activity("ann", "cat", "games"),
      activity("ann", "dan", "food"),
    );
    expect(sent(state)).toHaveLength(3);
  });

  test("lets two players use the same card type and send to each other", () => {
    const state = run(fixedGame(), activity("ann", "bo"), activity("bo", "ann"));
    expect(sent(state)).toHaveLength(2);
  });

  test.each([
    ["a card that is not in the hand", activity("ann", "bo", "art"), "card_not_in_hand"],
    ["to yourself", activity("ann", "ann"), "self_target"],
    ["to someone unknown", activity("ann", "zed"), "unknown_player"],
    ["from someone unknown", activity("zed", "ann"), "unknown_player"],
  ])("refuses %s", (_label, action, error) => {
    expect(refusal(fixedGame(), action)).toBe(error);
  });

  test("refuses a card already used this round", () => {
    const state = run(fixedGame(), activity("ann", "bo", "food"));
    expect(refusal(state, activity("ann", "cat", "food"))).toBe("card_already_used");
  });

  test("gives the Sidechick only its 2 cards", () => {
    expect(refusal(fixedGame(), activity("sid", "ann", "food"))).toBe("card_not_in_hand");
  });

  test.each(["ann", "bo"])("refuses when %s has left", (id) => {
    expect(refusal(deactivate(fixedGame(), id), activity("ann", "bo"))).toBe("player_not_active");
  });

  test.each(["accept", "discussion", "ended"] as const)("refuses in the %s phase", (phase) => {
    expect(refusal({ ...fixedGame(), phase }, activity("ann", "bo"))).toBe("wrong_phase");
  });

  test("refuses a card of an unknown kind", () => {
    const forged = { type: "send", from: "ann", to: "bo", card: { kind: "gift" } } as unknown as Action;
    expect(refusal(withPair(round4(), "ann", "bo", 80), forged)).toBe("invalid_action");
  });

  test.each([undefined, null, "food"])("refuses %s in place of a card, without throwing", (card) => {
    const forged = { type: "send", from: "ann", to: "bo", card } as unknown as Action;
    expect(refusal(fixedGame(), forged)).toBe("invalid_action");
  });

  test("stores only the card's known fields", () => {
    const forged = {
      type: "send",
      from: "ann",
      to: "bo",
      card: { kind: "activity", activity: "food", note: "I am Committed" },
    } as unknown as Action;
    expect(sent(run(fixedGame(), forged))[0]?.card).toStrictEqual({ kind: "activity", activity: "food" });
  });
});

describe("one card per target per round", () => {
  const ready = () => withPair(withPair(round4(), "ann", "bo", 40), "ann", "cat", 60, true);

  test.each([
    ["two activity cards", activity("ann", "bo"), activity("ann", "bo", "games")],
    ["a proposal after an activity card", activity("ann", "bo"), propose("ann", "bo")],
    ["an activity card after a proposal", propose("ann", "bo"), activity("ann", "bo")],
    ["a breakup after an activity card", activity("ann", "cat"), breakUp("ann", "cat")],
    ["an activity card after a breakup", breakUp("ann", "cat"), activity("ann", "cat")],
  ])("refuses %s", (_label, first, second) => {
    expect(refusal(run(ready(), first), second)).toBe("target_already_used");
  });

  test("resets in the next round", () => {
    const state = run(fixedGame(), activity("ann", "bo"), END_SEND, accept("bo", "ann"), END_ACCEPT);
    const next = run(state, { type: "endDiscussion" });
    const card = next.players.find((p) => p.id === "ann")?.hand[0];
    expect(card).toBeDefined();
    expect(run(next, activity("ann", "bo", card)).cards[1]).toHaveLength(1);
  });
});

describe('"You and me?"', () => {
  test("can be sent from round 4 at a meter of 40", () => {
    const state = run(withPair(round4(), "ann", "bo", 40), propose("ann", "bo"));
    expect(sent(state)).toEqual([
      { from: "ann", to: "bo", card: { kind: "proposal" }, outcome: "pending" },
    ]);
  });

  test("is locked in round 3", () => {
    const state = withPair(atRound(fixedGame(), 3), "ann", "bo", 40);
    expect(refusal(state, propose("ann", "bo"))).toBe("cards_locked");
  });

  test.each([0, 20, 30])("is refused at a meter of %i", (meter) => {
    expect(refusal(withPair(round4(), "ann", "bo", meter), propose("ann", "bo"))).toBe(
      "meter_below_link_line",
    );
  });

  test("is refused when already linked", () => {
    expect(refusal(withPair(round4(), "ann", "bo", 60, true), propose("ann", "bo"))).toBe(
      "already_linked",
    );
  });

  test("can be sent by someone who is linked with another player", () => {
    const state = withPair(withPair(round4(), "ann", "bo", 60, true), "ann", "cat", 40);
    expect(sent(run(state, propose("ann", "cat")))).toHaveLength(1);
  });

  test("can only be used once a round", () => {
    const state = run(
      withPair(withPair(round4(), "ann", "bo", 40), "ann", "cat", 40),
      propose("ann", "bo"),
    );
    expect(refusal(state, propose("ann", "cat"))).toBe("card_already_used");
  });
});

describe(`"I'm out."`, () => {
  test("can be sent from round 4 to a linked player", () => {
    const state = run(withPair(round4(), "ann", "bo", 60, true), breakUp("ann", "bo"));
    expect(sent(state)).toEqual([
      { from: "ann", to: "bo", card: { kind: "breakup" }, outcome: "pending" },
    ]);
  });

  test("is locked in round 3", () => {
    const state = withPair(atRound(fixedGame(), 3), "ann", "bo", 60, true);
    expect(refusal(state, breakUp("ann", "bo"))).toBe("cards_locked");
  });

  test("is refused when not linked, however high the meter", () => {
    expect(refusal(withPair(round4(), "ann", "bo", 100), breakUp("ann", "bo"))).toBe("not_linked");
  });

  test("can only be used once a round", () => {
    const linked = withPair(withPair(round4(), "ann", "bo", 60, true), "ann", "cat", 60, true);
    expect(refusal(run(linked, breakUp("ann", "bo")), breakUp("ann", "cat"))).toBe(
      "card_already_used",
    );
  });

  test("can be used in the same round as a proposal to someone else", () => {
    const state = withPair(withPair(round4(), "ann", "bo", 60, true), "ann", "cat", 40);
    expect(sent(run(state, breakUp("ann", "bo"), propose("ann", "cat")))).toHaveLength(2);
  });
});
