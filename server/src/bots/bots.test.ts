import type { PlayerView } from "@sidechick/shared";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import type { GameState } from "../engine/state.js";
import { atRound, END_SEND, fixedGame, propose, run, withPair, withVictims } from "../engine/testing.js";
import { getPlayerView } from "../engine/view.js";
import { botTurn, type BotMove } from "./index.js";

function view(state: GameState, id: string): PlayerView {
  const result = getPlayerView(state, id);
  if (!result) throw new Error(`No view for ${id}`);
  return result;
}

const moves = (state: GameState, id: string, seed = 1) => botTurn(view(state, id), seed).moves;

const sendsOf = (list: BotMove[], kind: "activity" | "proposal" | "breakup") =>
  list.flatMap((m) => (m.type === "send" && m.card.kind === kind ? [m.to] : []));

/** Adds resolved cards to round 1, which the bot then sees in its history. */
function withHistory(
  state: GameState,
  cards: [from: string, to: string, activity: "movies" | "food", accepted: boolean][],
): GameState {
  const records = cards.map(([from, to, activity, accepted]) => ({
    round: 1,
    from,
    to,
    card: { kind: "activity" as const, activity },
    outcome: accepted ? ("accepted" as const) : ("rejected" as const),
    automatic: false,
  }));
  return { ...state, cards: state.cards.map((c, i) => (i === 0 ? records : c)) };
}

const seeds = Array.from({ length: 30 }, (_, i) => i);

describe("Sidechick bot", () => {
  test("sends every card to a different player", () => {
    for (const seed of seeds) {
      const targets = sendsOf(moves(fixedGame(), "sid", seed), "activity");
      expect(new Set(targets).size).toBe(2);
    }
  });

  test("proposes whenever it can", () => {
    const state = withPair(atRound(fixedGame(), 4), "sid", "cat", 40);
    expect(sendsOf(moves(state, "sid"), "proposal")).toEqual(["cat"]);
  });

  test("never breaks up", () => {
    const state = withPair(atRound(fixedGame(), 9), "sid", "cat", 100, true);
    for (const seed of seeds) expect(sendsOf(moves(state, "sid", seed), "breakup")).toEqual([]);
  });
});

describe("Heartbreaker bot", () => {
  const linkedAt = (meter: number) => withPair(atRound(fixedGame(), 5), "hal", "cat", meter, true);

  test("breaks up at the heartbreak line", () => {
    expect(sendsOf(moves(linkedAt(70), "hal"), "breakup")).toEqual(["cat"]);
  });

  test("waits below the line, and keeps building", () => {
    const result = moves(linkedAt(60), "hal");
    expect(sendsOf(result, "breakup")).toEqual([]);
    expect(sendsOf(result, "activity")).toContain("cat");
  });

  test("moves on from a victim", () => {
    const state = withVictims(linkedAt(90), "hal", ["cat"]);
    for (const seed of seeds) {
      const result = moves(state, "hal", seed);
      expect(result.flatMap((m) => (m.type === "send" ? [m.to] : []))).not.toContain("cat");
    }
  });

  test("keeps its cards to a few targets", () => {
    const state = withPair(withPair(fixedGame(), "hal", "ann", 20), "hal", "eve", 30);
    for (const seed of seeds) {
      const targets = sendsOf(moves(state, "hal", seed), "activity");
      expect(targets).toHaveLength(3);
      expect(targets).toEqual(expect.arrayContaining(["ann", "eve"]));
    }
  });
});

describe("Heartbreaker bot choosing targets", () => {
  const ALL = ["movies", "games", "food", "travel", "fitness", "shopping", "clubbing", "art"] as const;
  const withCards = (state: GameState, count: number): GameState => ({
    ...state,
    players: state.players.map((p) => (p.id === "hal" ? { ...p, hand: ALL.slice(0, count) } : p)),
  });
  const given = (state: GameState, seed: number) => sendsOf(moves(state, "hal", seed), "activity");

  /** hal's cards to `to`, one per round from round 1, all turned down. */
  const refused = (state: GameState, to: string, kinds: ("activity" | "proposal")[]): GameState => ({
    ...state,
    cards: state.cards.map((cards, i) => {
      const kind = kinds[i];
      if (!kind) return cards;
      const card = kind === "activity" ? { kind, activity: "food" as const } : { kind };
      return [...cards, { round: i + 1, from: "hal", to, card, outcome: "rejected" as const, automatic: false }];
    }),
  });

  test("courts the victim target + 2 players, even with cards to spare", () => {
    for (const seed of seeds) expect(given(withCards(fixedGame(), 8), seed)).toHaveLength(5);
  });

  test("puts a single card where a victim is closest", () => {
    let state = withCards(atRound(fixedGame(), 5), 1);
    state = withPair(withPair(state, "hal", "ann", 10), "hal", "bo", 30);
    state = withPair(state, "hal", "cat", 50, true);
    for (const seed of seeds) expect(given(state, seed)).toEqual(["cat"]);
  });

  test("replaces someone who refused two cards in a row, but not one", () => {
    const start = withPair(withCards(atRound(fixedGame(), 3), 5), "hal", "ann", 10);
    for (const seed of seeds) {
      expect(given(refused(start, "ann", ["activity", "activity"]), seed)).not.toContain("ann");
      expect(given(refused(start, "ann", ["activity"]), seed)).toContain("ann");
    }
  });

  test("asks someone else after a refused proposal", () => {
    let state = withPair(atRound(fixedGame(), 5), "hal", "ann", 60);
    state = refused(withPair(state, "hal", "bo", 40), "ann", ["activity", "activity", "activity", "proposal"]);
    expect(sendsOf(moves(state, "hal"), "proposal")).toEqual(["bo"]);
  });

  test("replaces someone who left", () => {
    const state = run(withPair(withCards(fixedGame(), 8), "hal", "ann", 30), { type: "leave", playerId: "ann" });
    for (const seed of seeds) {
      expect(given(state, seed)).toHaveLength(5);
      expect(given(state, seed)).not.toContain("ann");
    }
  });

  test("breaks the link that counts now, and gives a waiting one no card", () => {
    let state = withPair(atRound(fixedGame(), 6), "hal", "ann", 60, true);
    state = withPair(state, "hal", "bo", 70, true);
    for (const seed of seeds) expect(sendsOf(moves(state, "hal", seed), "breakup")).toEqual(["bo"]);

    const result = moves(withPair(state, "hal", "cat", 80, true), "hal");
    expect(sendsOf(result, "breakup")).toEqual(["cat"]);
    expect(sendsOf(result, "activity")).not.toContain("bo");
  });

  test("starts nobody new without enough rounds left", () => {
    // From 0: four cards, a proposal, one more card, then the breakup.
    for (const seed of seeds) {
      expect(given(withCards(atRound(fixedGame(), 4), 8), seed)).toHaveLength(5);
      expect(given(withCards(atRound(fixedGame(), 5), 8), seed)).toEqual([]);
    }
  });

  test("gambles on a breakup one card short only in the last round", () => {
    const linked = (round: number, meter: number) =>
      sendsOf(moves(withPair(atRound(fixedGame(), round), "hal", "cat", meter, true), "hal"), "breakup");
    expect(linked(10, 60)).toEqual(["cat"]);
    expect(linked(10, 50)).toEqual([]);
    expect(linked(9, 60)).toEqual([]);
  });
});

describe("Committed bot", () => {
  // ann likes movies and knows the partner likes food. bo accepted food from
  // ann and sent ann movies: 3 points of evidence, a strong suspect.
  const suspectsBo = (round: number) =>
    withHistory(atRound(fixedGame(), round), [
      ["ann", "bo", "food", true],
      ["bo", "ann", "movies", true],
    ]);

  test("sends the partner's favorite to a strong suspect", () => {
    for (const seed of seeds) {
      const probe = moves(suspectsBo(2), "ann", seed).find(
        (m) => m.type === "send" && m.card.kind === "activity" && m.card.activity === "food",
      );
      expect(probe).toMatchObject({ to: "bo" });
    }
  });

  test("tries new people while it has no lead", () => {
    const state = withHistory(atRound(fixedGame(), 2), [["ann", "cat", "food", false]]);
    for (const seed of seeds) {
      const probe = moves(state, "ann", seed).find(
        (m) => m.type === "send" && m.card.kind === "activity" && m.card.activity === "food",
      );
      expect(probe).not.toMatchObject({ to: "cat" });
    }
  });

  test("links with a strong suspect from round 4", () => {
    expect(sendsOf(moves(withPair(suspectsBo(4), "ann", "bo", 40), "ann"), "proposal")).toEqual(["bo"]);
    expect(sendsOf(moves(withPair(suspectsBo(3), "ann", "bo", 40), "ann"), "proposal")).toEqual([]);
  });

  test("breaks the weakest extra link before the end", () => {
    const linked = (round: number) =>
      withPair(withPair(suspectsBo(round), "ann", "bo", 60, true), "ann", "sid", 80, true);
    expect(sendsOf(moves(linked(7), "ann"), "breakup")).toEqual(["sid"]);
    expect(sendsOf(moves(linked(6), "ann"), "breakup")).toEqual([]);
  });

  test("accepts a proposal from a strong suspect, not from a stranger", () => {
    const state = run(
      withPair(withPair(suspectsBo(4), "ann", "bo", 40), "ann", "cat", 40),
      propose("bo", "ann"),
      propose("cat", "ann"),
      END_SEND,
    );
    expect(moves(state, "ann")).toEqual([
      { type: "answer", from: "bo", accept: true },
      { type: "answer", from: "cat", accept: false },
    ]);
  });
});

describe("every bot", () => {
  test("is repeatable: same view and seed, same moves", () => {
    for (const id of ["ann", "sid", "hal"]) {
      expect(botTurn(view(fixedGame(), id), 99)).toEqual(botTurn(view(fixedGame(), id), 99));
    }
  });

  test("does nothing during the discussion", () => {
    expect(moves({ ...fixedGame(), phase: "discussion" }, "ann")).toEqual([]);
  });

  test("cannot reach the game state: it imports only shared and the generator", () => {
    const folder = fileURLToPath(new URL(".", import.meta.url));
    const sources = readdirSync(folder).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
    expect(sources.length).toBeGreaterThan(4);
    for (const file of sources) {
      const code = readFileSync(folder + file, "utf8");
      for (const [, path] of code.matchAll(/from "([^"]+)"/g)) {
        expect(path).toMatch(/^(@sidechick\/shared|\.\.\/engine\/rng\.js|\.\/.+)$/);
      }
      expect(code).not.toMatch(/Math\.random|Date\.now/);
    }
  });
});
