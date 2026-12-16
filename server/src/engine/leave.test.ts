import { describe, expect, test } from "vitest";
import { getBoardRow } from "./board.js";
import { areLinked, currentCards, meterBetween } from "./lookups.js";
import type { GameState } from "./state.js";
import { accept, activity, atRound, breakUp, END_ACCEPT, END_DISCUSSION, END_SEND, fixedGame, leave, playRound, propose, refusal, run, withPair, withVictims } from "./testing.js";
import { getPlayerView } from "./view.js";

const round4 = () => atRound(fixedGame(), 4);
const player = (state: GameState, id: string) => state.players.find((p) => p.id === id);
const outcomes = (state: GameState) =>
  currentCards(state).map(({ from, to, outcome }) => `${from}>${to} ${outcome}`);

describe("leaving", () => {
  test.each(["send", "accept", "discussion", "ended"] as const)("is allowed in the %s phase", (phase) => {
    expect(() => run({ ...fixedGame(), phase }, leave("ann"))).not.toThrow();
  });

  test("makes the player inactive, with no hand", () => {
    const state = run(fixedGame(), leave("ann"));
    expect(player(state, "ann")).toMatchObject({ active: false, hand: [], role: "committed" });
  });

  test("removes their meters and links, and nobody else's", () => {
    const before = withPair(withPair(round4(), "ann", "bo", 60, true), "cat", "dan", 50);
    const state = run(before, leave("ann"));
    expect(meterBetween(state, "ann", "bo")).toBe(0);
    expect(areLinked(state, "ann", "bo")).toBe(false);
    expect(meterBetween(state, "cat", "dan")).toBe(50);
  });

  test("never gives a victim, even at the heartbreak line", () => {
    const state = run(withPair(round4(), "hal", "cat", 100, true), leave("cat"));
    expect(player(state, "hal")?.victims).toEqual([]);
  });

  test("keeps victims already earned, even if that victim leaves", () => {
    const state = run(withVictims(round4(), "hal", ["cat"]), leave("cat"));
    expect(player(state, "hal")?.victims).toEqual(["cat"]);
  });

  test("is refused twice, or for someone unknown", () => {
    expect(refusal(run(fixedGame(), leave("ann")), leave("ann"))).toBe("player_not_active");
    expect(refusal(fixedGame(), leave("zed"))).toBe("unknown_player");
  });

  test("changes nothing once the game has ended", () => {
    const ended = run(atRound(withPair(fixedGame(), "ann", "bo", 60, true), 10), END_SEND, END_ACCEPT);
    expect(run(ended, leave("bo"))).toStrictEqual(ended);
  });

  test("removes the player from later rounds", () => {
    const state = run(fixedGame(), leave("ann"), END_SEND, END_ACCEPT, END_DISCUSSION);
    expect(player(state, "ann")?.hand).toEqual([]);
    expect(refusal(state, activity("bo", "ann", player(state, "bo")?.hand[0]))).toBe("player_not_active");
  });
});

describe("leaving in the send phase", () => {
  const sent = () => run(fixedGame(), activity("ann", "cat"), activity("bo", "ann", "food"), activity("cat", "dan"));

  test("voids their cards in both directions", () => {
    expect(outcomes(run(sent(), leave("ann")))).toEqual([
      "ann>cat void",
      "bo>ann void",
      "cat>dan pending",
    ]);
  });

  test("leaves a card sent to them spent", () => {
    const state = run(sent(), leave("ann"));
    expect(refusal(state, activity("bo", "cat", "food"))).toBe("card_already_used");
  });

  test('leaves a "You and me?" sent to them spent', () => {
    const before = withPair(withPair(round4(), "ann", "bo", 40), "bo", "cat", 40);
    const state = run(before, propose("bo", "ann"), leave("ann"));
    expect(refusal(state, propose("bo", "cat"))).toBe("card_already_used");
  });
});

describe("leaving in the accept phase", () => {
  test("voids answered cards, which then change nothing", () => {
    const state = run(
      fixedGame(),
      activity("ann", "bo"),
      END_SEND,
      accept("bo", "ann"),
      leave("ann"),
      END_ACCEPT,
    );
    expect(outcomes(state)).toEqual(["ann>bo void"]);
    expect(state.relationships).toEqual({});
  });

  test("means their card can no longer be answered", () => {
    const state = run(fixedGame(), activity("ann", "bo"), END_SEND, leave("ann"));
    expect(refusal(state, accept("bo", "ann"))).toBe("no_such_card");
  });

  test("voids a mutual proposal", () => {
    const state = run(
      withPair(round4(), "ann", "bo", 40),
      propose("ann", "bo"),
      propose("bo", "ann"),
      END_SEND,
      leave("ann"),
      END_ACCEPT,
    );
    expect(areLinked(state, "ann", "bo")).toBe(false);
  });

  test("voids a breakup, so no victim is claimed", () => {
    const state = run(
      withPair(round4(), "hal", "cat", 90, true),
      breakUp("hal", "cat"),
      END_SEND,
      leave("cat"),
      END_ACCEPT,
    );
    expect(player(state, "hal")?.victims).toEqual([]);
  });
});

describe("leaving during the discussion", () => {
  const talking = () => playRound(fixedGame(), [activity("ann", "bo")], [accept("bo", "ann")]);

  test("keeps the resolved cards but drops the meter and the board line", () => {
    const state = run(talking(), leave("ann"));
    expect(outcomes(state)).toEqual(["ann>bo accepted"]);
    expect(meterBetween(state, "ann", "bo")).toBe(0);
    expect(getBoardRow(state, "bo")).toEqual([]);
  });
});

describe("a stranded partner", () => {
  const state = () => run(fixedGame(), leave("bo"));

  test("is told their partner left, and keeps the same objective", () => {
    const view = getPlayerView(state(), "ann");
    expect(view?.self).toMatchObject({
      role: "committed",
      partnerLeft: true,
      favorites: { own: "movies", partner: "food" },
    });
  });

  test("is the only one told", () => {
    for (const id of ["cat", "sid", "hal"]) {
      expect(getPlayerView(state(), id)?.self.partnerLeft).toBe(false);
    }
  });

  test("does not learn anyone else's role", () => {
    const view = getPlayerView(state(), "cat");
    expect(view?.players.find((p) => p.id === "bo")).toStrictEqual({ id: "bo", name: "Bo", active: false });
  });
});
