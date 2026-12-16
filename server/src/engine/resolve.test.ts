import { describe, expect, test } from "vitest";
import { pairKey } from "./lookups.js";
import type { GameState } from "./state.js";
import { accept, activity, atRound, breakUp, END_DISCUSSION, fixedGame, playRound, propose, reject, run, withPair } from "./testing.js";

const round4 = () => atRound(fixedGame(), 4);
const between = (state: GameState, x: string, y: string) => state.relationships[pairKey(x, y)];
const victims = (state: GameState, id: string) => state.players.find((p) => p.id === id)?.victims;

describe("activity cards", () => {
  test("add 10 when one is accepted", () => {
    const state = playRound(fixedGame(), [activity("ann", "bo")], [accept("bo", "ann")]);
    expect(between(state, "ann", "bo")).toMatchObject({ meter: 10, net: 10, linked: false });
  });

  test("add 20 when both are accepted", () => {
    const state = playRound(
      fixedGame(),
      [activity("ann", "bo"), activity("bo", "ann")],
      [accept("bo", "ann"), accept("ann", "bo")],
    );
    expect(between(state, "ann", "bo")).toMatchObject({ meter: 20, net: 20 });
  });

  test.each([
    ["rejected", [reject("bo", "ann")]],
    ["unanswered", []],
  ])("do nothing when %s", (_label, answers) => {
    const state = playRound(fixedGame(), [activity("ann", "bo")], answers);
    expect(between(state, "ann", "bo")).toBeUndefined();
    expect(state.cards[0]?.[0]?.outcome).toBe("rejected");
  });

  test("only change the meters of the two players involved", () => {
    const before = withPair(fixedGame(), "cat", "dan", 50);
    const state = playRound(before, [activity("ann", "bo")], [accept("bo", "ann")]);
    expect(between(state, "cat", "dan")).toMatchObject({ meter: 50, net: 0 });
    expect(Object.keys(state.relationships)).toHaveLength(2);
  });
});

describe('"You and me?"', () => {
  const ready = () => withPair(round4(), "ann", "bo", 40);

  test("adds 20 and links when accepted", () => {
    const state = playRound(ready(), [propose("ann", "bo")], [accept("bo", "ann")]);
    expect(between(state, "ann", "bo")).toMatchObject({
      meter: 60,
      net: 20,
      linked: true,
      everLinked: true,
    });
  });

  test("does nothing when rejected", () => {
    const state = playRound(ready(), [propose("ann", "bo")], [reject("bo", "ann")]);
    expect(between(state, "ann", "bo")).toMatchObject({
      meter: 40,
      net: 0,
      linked: false,
      everLinked: false,
    });
  });

  test("adds 20 once and links when both send it", () => {
    const state = playRound(ready(), [propose("ann", "bo"), propose("bo", "ann")]);
    expect(between(state, "ann", "bo")).toMatchObject({ meter: 60, net: 20, linked: true });
  });

  test("combines with an accepted activity card sent the other way", () => {
    const state = playRound(
      ready(),
      [propose("ann", "bo"), activity("bo", "ann")],
      [accept("bo", "ann"), accept("ann", "bo")],
    );
    expect(between(state, "ann", "bo")).toMatchObject({ meter: 70, net: 30, linked: true });
  });

  test("being rejected does not stop the other card", () => {
    const state = playRound(
      ready(),
      [propose("ann", "bo"), activity("bo", "ann")],
      [reject("bo", "ann"), accept("ann", "bo")],
    );
    expect(between(state, "ann", "bo")).toMatchObject({ meter: 50, net: 10, linked: false });
  });
});

describe("breakups and the heartbreak line", () => {
  const halAndCat = (meter: number) => withPair(round4(), "hal", "cat", meter, true);

  test("below the line: -20, no link, no victim", () => {
    const state = playRound(halAndCat(60), [breakUp("hal", "cat")]);
    expect(between(state, "hal", "cat")).toMatchObject({
      meter: 40,
      net: -20,
      linked: false,
      everLinked: true,
    });
    expect(victims(state, "hal")).toEqual([]);
  });

  test("an accepted +10 in the same round lifts it to the line: victim, net -10", () => {
    const state = playRound(
      halAndCat(60),
      [breakUp("hal", "cat"), activity("cat", "hal")],
      [accept("hal", "cat")],
    );
    expect(victims(state, "hal")).toEqual(["cat"]);
    expect(between(state, "hal", "cat")).toMatchObject({ meter: 50, net: -10, linked: false });
  });

  test("a rejected card does not lift it", () => {
    const state = playRound(
      halAndCat(60),
      [breakUp("hal", "cat"), activity("cat", "hal")],
      [reject("hal", "cat")],
    );
    expect(victims(state, "hal")).toEqual([]);
  });

  test("at the line: victim", () => {
    const state = playRound(halAndCat(70), [breakUp("hal", "cat")]);
    expect(victims(state, "hal")).toEqual(["cat"]);
    expect(between(state, "hal", "cat")).toMatchObject({ meter: 50, net: -20 });
  });

  test("counts when the victim is the one who breaks up", () => {
    const state = playRound(halAndCat(70), [breakUp("cat", "hal")]);
    expect(victims(state, "hal")).toEqual(["cat"]);
  });

  test("counts once when both break up", () => {
    const state = playRound(halAndCat(90), [breakUp("hal", "cat"), breakUp("cat", "hal")]);
    expect(between(state, "hal", "cat")).toMatchObject({ meter: 70, net: -20 });
    expect(victims(state, "hal")).toEqual(["cat"]);
  });

  test("counts a repeated victim once", () => {
    const first = playRound(halAndCat(70), [breakUp("hal", "cat")]);
    const again = withPair(run(first, END_DISCUSSION), "hal", "cat", 80, true);
    const second = playRound(again, [breakUp("hal", "cat")]);
    expect(victims(second, "hal")).toEqual(["cat"]);
  });

  test("keeps different victims in the order they were earned", () => {
    const first = playRound(halAndCat(70), [breakUp("hal", "cat")]);
    const next = withPair(run(first, END_DISCUSSION), "hal", "ann", 70, true);
    expect(victims(playRound(next, [breakUp("ann", "hal")]), "hal")).toEqual(["cat", "ann"]);
  });

  test("gives no victim when no Heartbreaker is involved", () => {
    const state = playRound(withPair(round4(), "ann", "bo", 90, true), [breakUp("ann", "bo")]);
    expect(state.players.every((p) => p.victims.length === 0)).toBe(true);
  });

  const heartbreakers = (meter: number) =>
    withPair(atRound(fixedGame(9), 4), "hal", "ivy", meter, true);

  test("gives both of two linked Heartbreakers a victim", () => {
    const state = playRound(heartbreakers(70), [breakUp("hal", "ivy")]);
    expect(victims(state, "hal")).toEqual(["ivy"]);
    expect(victims(state, "ivy")).toEqual(["hal"]);
  });

  test("gives two linked Heartbreakers nothing below the line", () => {
    const state = playRound(heartbreakers(60), [breakUp("ivy", "hal")]);
    expect(victims(state, "hal")).toEqual([]);
    expect(victims(state, "ivy")).toEqual([]);
  });

  test("still counts in round 10", () => {
    const state = playRound(withPair(atRound(fixedGame(), 10), "hal", "cat", 70, true), [
      breakUp("hal", "cat"),
    ]);
    expect(state.phase).toBe("ended");
    expect(victims(state, "hal")).toEqual(["cat"]);
    expect(between(state, "hal", "cat")).toMatchObject({ meter: 50, linked: false });
  });
});

describe("clamping to 0-100", () => {
  test("applies after each step: 100, accepted +10, breakup ends at 80, shown as -20", () => {
    const state = playRound(
      withPair(round4(), "hal", "cat", 100, true),
      [breakUp("hal", "cat"), activity("cat", "hal")],
      [accept("hal", "cat")],
    );
    expect(between(state, "hal", "cat")).toMatchObject({ meter: 80, net: -20 });
    expect(victims(state, "hal")).toEqual(["cat"]);
  });

  test.each([
    [90, 10],
    [100, 0],
  ])("records the real change from %i when two cards would overshoot", (start, net) => {
    const state = playRound(
      withPair(fixedGame(), "ann", "bo", start),
      [activity("ann", "bo"), activity("bo", "ann")],
      [accept("bo", "ann"), accept("ann", "bo")],
    );
    expect(between(state, "ann", "bo")).toMatchObject({ meter: 100, net });
  });

  test("never goes below 0", () => {
    const state = playRound(withPair(round4(), "ann", "bo", 10, true), [breakUp("ann", "bo")]);
    expect(between(state, "ann", "bo")).toMatchObject({ meter: 0, net: -10 });
  });
});

describe("the record", () => {
  test("keeps every card with its round and outcome", () => {
    const first = playRound(
      fixedGame(),
      [activity("ann", "bo"), activity("cat", "dan", "food")],
      [accept("bo", "ann")],
    );
    const second = playRound(run(first, END_DISCUSSION), []);
    expect(second.cards[0]?.map(({ round, from, to, outcome }) => [round, from, to, outcome])).toEqual([
      [1, "ann", "bo", "accepted"],
      [1, "cat", "dan", "rejected"],
    ]);
    expect(second.cards[1]).toEqual([]);
  });

  test("clears the net changes when the next round starts", () => {
    const first = playRound(fixedGame(), [activity("ann", "bo")], [accept("bo", "ann")]);
    expect(between(run(first, END_DISCUSSION), "ann", "bo")).toMatchObject({ meter: 10, net: 0 });
  });
});
