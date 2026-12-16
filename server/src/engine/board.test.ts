import { describe, expect, test } from "vitest";
import { getBoardRow } from "./board.js";
import { pairKey } from "./lookups.js";
import type { GameState } from "./state.js";
import { accept, activity, END_DISCUSSION, fixedGame, playRound, run, withPair } from "./testing.js";
import { getPlayerView } from "./view.js";

/** `ann` shares a meter with `other`, which changed by `net` this round. */
function changed(state: GameState, other: string, meter: number, net: number): GameState {
  const next = withPair(state, "ann", other, meter);
  const key = pairKey("ann", other);
  const shared = next.relationships[key];
  if (!shared) throw new Error("withPair did not add the pair");
  return { ...next, relationships: { ...next.relationships, [key]: { ...shared, net } } };
}

const order = (state: GameState) => getBoardRow(state, "ann").map((line) => line.playerId);

describe("a board row", () => {
  test("lists the largest absolute change first, then the higher meter", () => {
    let state = changed(fixedGame(), "bo", 90, 10);
    state = changed(state, "cat", 20, -20);
    state = changed(state, "dan", 60, 20);
    state = changed(state, "eve", 50, -10);
    state = changed(state, "fay", 30, 30);

    expect(getBoardRow(state, "ann")).toEqual([
      { playerId: "fay", change: 30, meter: 30 },
      { playerId: "dan", change: 20, meter: 60 },
      { playerId: "cat", change: -20, meter: 20 },
      { playerId: "bo", change: 10, meter: 90 },
      { playerId: "eve", change: -10, meter: 50 },
    ]);
  });

  test("breaks a full tie by the other player's name, not ID", () => {
    let state = changed(fixedGame(), "bo", 40, 10);
    state = changed(state, "cat", 40, -10);
    state = changed(state, "dan", 40, 10);
    state = {
      ...state,
      players: state.players.map((p) => (p.id === "bo" ? { ...p, name: "zed" } : p)),
    };
    expect(order(state)).toEqual(["cat", "dan", "bo"]);
  });

  test("leaves out pairs that did not change", () => {
    const state = changed(changed(fixedGame(), "bo", 50, 0), "cat", 10, 10);
    expect(order(state)).toEqual(["cat"]);
  });

  test("shows the same change on both players' rows", () => {
    const state = playRound(fixedGame(), [activity("ann", "bo")], [accept("bo", "ann")]);
    expect(getBoardRow(state, "ann")).toEqual([{ playerId: "bo", change: 10, meter: 10 }]);
    expect(getBoardRow(state, "bo")).toEqual([{ playerId: "ann", change: 10, meter: 10 }]);
    expect(getBoardRow(state, "cat")).toEqual([]);
  });

  test("only covers the current round", () => {
    const state = playRound(fixedGame(), [activity("ann", "bo")], [accept("bo", "ann")]);
    expect(getBoardRow(run(state, END_DISCUSSION), "ann")).toEqual([]);
  });

  test("drops last round's change for a pair that exchanges no cards this round", () => {
    const first = playRound(fixedGame(), [activity("ann", "bo")], [accept("bo", "ann")]);
    expect(getBoardRow(first, "ann")).toEqual([{ playerId: "bo", change: 10, meter: 10 }]);

    // In round 2 only cat and dan exchange a card.
    const dealt = run(first, END_DISCUSSION);
    const card = dealt.players.find((p) => p.id === "cat")?.hand[0];
    const second = playRound(dealt, [activity("cat", "dan", card)], [accept("dan", "cat")]);
    expect([second.round, second.phase]).toEqual([2, "discussion"]);

    expect(getBoardRow(second, "ann")).toEqual([]);
    expect(getBoardRow(second, "bo")).toEqual([]);

    for (const { id } of second.players) {
      const view = getPlayerView(second, id);
      // The meter itself stays. The only changes on anyone's board are cat and dan's.
      expect(view?.meters).toContainEqual({ players: ["ann", "bo"], meter: 10 });
      expect(view?.board?.filter((row) => row.changes.length > 0)).toEqual([
        { playerId: "cat", changes: [{ playerId: "dan", change: 10, meter: 10 }] },
        { playerId: "dan", changes: [{ playerId: "cat", change: 10, meter: 10 }] },
      ]);
    }
  });
});
