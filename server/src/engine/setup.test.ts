import { ACTIVITIES, type Role } from "@sidechick/shared";
import { describe, expect, test } from "vitest";
import { compositionFor, createGame, handSizeFor, victimTargetFor, type GameState, type NewPlayer } from "./index.js";

const people = (count: number): NewPlayer[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}` }));

function newGame(count: number, seed: number): GameState {
  const result = createGame(people(count), seed);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}

const byRole = (state: GameState, role: Role) => state.players.filter((p) => p.role === role);

// From brief sections 2 and 4: players, committed, sidechicks, heartbreakers, hand, target.
const TABLE = [
  [6, 4, 1, 1, 3, 3],
  [7, 4, 1, 2, 3, 3],
  [8, 6, 1, 1, 3, 3],
  [9, 6, 1, 2, 3, 3],
  [10, 8, 1, 1, 4, 4],
  [11, 8, 1, 2, 5, 4],
  [12, 10, 1, 1, 5, 4],
  [13, 10, 1, 2, 5, 4],
  [14, 12, 1, 1, 5, 4],
  [15, 12, 1, 2, 5, 4],
] as const;

describe.each(TABLE)("a %i player game", (count, committed, sidechick, heartbreaker, hand, target) => {
  const games = Array.from({ length: 50 }, (_, seed) => newGame(count, seed));

  test("has the role distribution from the brief", () => {
    expect(compositionFor(count)).toEqual({ committed, sidechick, heartbreaker });
    for (const state of games) {
      expect(byRole(state, "committed")).toHaveLength(committed);
      expect(byRole(state, "sidechick")).toHaveLength(sidechick);
      expect(byRole(state, "heartbreaker")).toHaveLength(heartbreaker);
    }
  });

  test("deals the right hand sizes with no duplicate types", () => {
    expect(handSizeFor(count, "committed")).toBe(hand);
    expect(handSizeFor(count, "heartbreaker")).toBe(hand);
    expect(handSizeFor(count, "sidechick")).toBe(2);
    expect(victimTargetFor(count)).toBe(target);
    for (const state of games) {
      for (const player of state.players) {
        expect(player.hand).toHaveLength(player.role === "sidechick" ? 2 : hand);
        expect(new Set(player.hand).size).toBe(player.hand.length);
        for (const card of player.hand) expect(ACTIVITIES).toContain(card);
      }
    }
  });

  test("pairs the Committed mutually, with complementary favorites", () => {
    for (const state of games) {
      const find = (id: string | null) => state.players.find((p) => p.id === id);
      const combos = new Set<string>();

      for (const player of byRole(state, "committed")) {
        const partner = find(player.partnerId);
        expect(partner?.role).toBe("committed");
        expect(partner?.partnerId).toBe(player.id);
        expect(partner?.id).not.toBe(player.id);
        expect(player.favorite).not.toBeNull();
        expect(player.favorite).not.toBe(partner?.favorite);
        combos.add([player.favorite, partner?.favorite].sort().join("+"));
      }
      // One unordered favorite pair per couple, none shared between couples.
      expect(combos.size).toBe(committed / 2);
    }
  });

  test("gives hostile roles no partner and no favorite", () => {
    for (const state of games) {
      for (const player of state.players.filter((p) => p.role !== "committed")) {
        expect(player.partnerId).toBeNull();
        expect(player.favorite).toBeNull();
      }
    }
  });

  test("starts at round 1, in the send phase, with everyone active and nothing shared", () => {
    const state = games[0] as GameState;
    expect(state.round).toBe(1);
    expect(state.phase).toBe("send");
    expect(state.cards).toEqual([[]]);
    expect(state.relationships).toEqual({});
    expect(state.players.map((p) => p.id)).toEqual(people(count).map((p) => p.id));
    expect(state.players.every((p) => p.active && p.victims.length === 0)).toBe(true);
  });
});

describe("randomness", () => {
  test("the same seed gives the same game", () => {
    expect(newGame(9, 1234)).toEqual(newGame(9, 1234));
  });

  test("different seeds give different games", () => {
    expect(newGame(9, 1)).not.toEqual(newGame(9, 2));
  });

  test("every seat can get every role", () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 300; seed++) {
      for (const player of newGame(8, seed).players) seen.add(`${player.id}:${player.role}`);
    }
    expect(seen.size).toBe(8 * 3);
  });

  test("the state is plain data that survives JSON", () => {
    const state = newGame(12, 7);
    expect(JSON.parse(JSON.stringify(state))).toStrictEqual(state);
  });

  test("the input list is not changed", () => {
    const players = people(8);
    createGame(players, 5);
    expect(players).toEqual(people(8));
  });
});

describe("refused setups", () => {
  test.each([0, 1, 5, 16, 30])("%i players", (count) => {
    expect(createGame(people(count), 1)).toEqual({ ok: false, error: "invalid_player_count" });
  });

  const replaceLast = (change: Partial<NewPlayer>): NewPlayer[] =>
    people(6).map((p, i) => (i === 5 ? { ...p, ...change } : p));

  test.each([
    ["a duplicate ID", { id: "p1" }, "duplicate_player_id"],
    ["a duplicate name", { name: "Player 1" }, "duplicate_name"],
    ["a name differing only in case and spaces", { name: " PLAYER 1 " }, "duplicate_name"],
    ["an empty ID", { id: "" }, "invalid_player_id"],
    ["a blank name", { name: "   " }, "invalid_name"],
  ])("%s", (_label, change, error) => {
    expect(createGame(replaceLast(change), 1)).toEqual({ ok: false, error });
  });
});
