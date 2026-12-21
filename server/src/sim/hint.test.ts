// EXPERIMENT, simulator only: the "not your partner" hint and how Committed
// bots use it. None of this reaches the live game.

import type { PlayerView } from "@sidechick/shared";
import { describe, expect, test } from "vitest";
import { botTurn, type BotMove, type BotNotes } from "../bots/index.js";
import { createGame } from "../engine/setup.js";
import type { GameState } from "../engine/state.js";
import { atRound, END_SEND, fixedGame, propose, run, withPair } from "../engine/testing.js";
import { getPlayerView } from "../engine/view.js";
import { chooseHints, HINT, isHintMoment } from "./hint.js";
import { measureGame } from "./hintExperiment.js";
import { runGame } from "./runGame.js";

function view(state: GameState, id: string): PlayerView {
  const result = getPlayerView(state, id);
  if (!result) throw new Error(`No view for ${id}`);
  return result;
}
const moves = (state: GameState, id: string, notes: BotNotes, seed = 1) =>
  botTurn(view(state, id), seed, notes).moves;
const sendsOf = (list: BotMove[], kind: "activity" | "proposal" | "breakup") =>
  list.flatMap((m) => (m.type === "send" && m.card.kind === kind ? [m.to] : []));
const seeds = Array.from({ length: 30 }, (_, i) => i);

/** A real game of `size`, at the start of the hint round. */
function atHint(size: number, seed = 7): GameState {
  const players = Array.from({ length: size }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}` }));
  const created = createGame(players, seed);
  if (!created.ok) throw new Error(created.error);
  return atRound(created.state, HINT.round);
}

describe("choosing the hints", () => {
  test("none below 12 players", () => {
    expect(chooseHints(atHint(11)).size).toBe(0);
  });

  test("every active Committed player gets one, never themselves or their partner", () => {
    for (const seed of seeds) {
      const state = atHint(12, seed);
      const hints = chooseHints(state);
      const committed = state.players.filter((p) => p.role === "committed");
      expect([...hints.keys()].sort()).toEqual(committed.map((p) => p.id).sort());
      for (const [id, named] of hints) {
        const player = committed.find((p) => p.id === id)!;
        expect(named).not.toBe(id);
        expect(named).not.toBe(player.partnerId);
        expect(state.players.find((p) => p.id === named)).toBeDefined();
      }
    }
  });

  test("can name any role, but never someone who left; a player whose partner left still gets one", () => {
    const named = new Set<string>();
    for (const seed of seeds) {
      let state = atHint(12, seed);
      const [first] = state.players.filter((p) => p.role === "committed");
      const gone = new Set([first!.partnerId, state.players.find((p) => p.role === "sidechick")!.id]);
      state = { ...state, players: state.players.map((p) => (gone.has(p.id) ? { ...p, active: false } : p)) };
      const hints = chooseHints(state);
      expect(hints.has(first!.id)).toBe(true);
      for (const id of gone) expect(hints.has(id!)).toBe(false);
      for (const target of hints.values()) {
        expect(gone.has(target)).toBe(false);
        named.add(state.players.find((p) => p.id === target)!.role);
      }
    }
    expect(named).toEqual(new Set(["committed", "heartbreaker"]));
  });

  test("comes from the game's seed, and leaves the game's own randomness alone", () => {
    const state = atHint(12);
    expect(chooseHints(state)).toEqual(chooseHints(state));
    expect(chooseHints(state)).not.toEqual(chooseHints({ ...state, rngState: state.rngState + 1 }));
    const before = state.rngState;
    chooseHints(state);
    expect(state.rngState).toBe(before);
  });

  test("is given once, at the start of the hint round", () => {
    expect(isHintMoment(atHint(12))).toBe(true);
    expect(isHintMoment(atRound(fixedGame(), HINT.round - 1))).toBe(false);
    expect(isHintMoment({ ...atHint(12), phase: "accept" })).toBe(false);
  });
});

describe("the simulator option", () => {
  // Plays real games, so it can be slow while the rest of the suite runs.
  test("is off by default, changes nothing below 12 players, and plays sound games", { timeout: 60_000 }, () => {
    expect(runGame(12, 3)).toEqual(runGame(12, 3, { hint: false }));
    expect(runGame(11, 3, { hint: true })).toEqual(runGame(11, 3));
    const changed = seeds.slice(0, 10).some(
      (seed) => JSON.stringify(runGame(12, seed, { hint: true })) !== JSON.stringify(runGame(12, seed)),
    );
    expect(changed).toBe(true);
  });

  test("measures the same start in A and B, and B drops links with the named player", { timeout: 60_000 }, () => {
    for (const seed of seeds.slice(0, 5)) {
      const a = measureGame(12, seed, false);
      const b = measureGame(12, seed, true);
      expect(b.topSuspect).toEqual(a.topSuspect);
      expect(b.linkedAtHint).toEqual(a.linkedAtHint);
      expect(b.linkedAtEnd.sum).toBe(0);
    }
  });
});

describe("a Committed bot told someone is not its partner", () => {
  // ann's partner is bo; bo looks like a strong suspect from round 1.
  const suspectsBo = (round: number): GameState => {
    const state = atRound(fixedGame(), round);
    const sent: [from: string, to: string, activity: "food" | "movies"][] = [
      ["ann", "bo", "food"],
      ["bo", "ann", "movies"],
    ];
    const records = sent.map(([from, to, activity]) => ({
      round: 1,
      from,
      to,
      card: { kind: "activity" as const, activity },
      outcome: "accepted" as const,
      automatic: false,
    }));
    return { ...state, cards: state.cards.map((c, i) => (i === 0 ? records : c)) };
  };

  test("without a note, plays exactly as before", () => {
    for (const seed of seeds) {
      const state = withPair(suspectsBo(5), "ann", "bo", 40);
      expect(botTurn(view(state, "ann"), seed, {})).toEqual(botTurn(view(state, "ann"), seed));
    }
  });

  test("no longer proposes to them or probes them", () => {
    const state = withPair(suspectsBo(5), "ann", "bo", 40);
    for (const seed of seeds) {
      const result = moves(state, "ann", { notPartner: "bo" }, seed);
      expect(sendsOf(result, "proposal")).not.toContain("bo");
      const probe = result.find(
        (m) => m.type === "send" && m.card.kind === "activity" && m.card.activity === "food",
      );
      expect(probe).not.toMatchObject({ to: "bo" });
    }
  });

  test("breaks a link with them at once, before the usual tidying round", () => {
    const state = withPair(suspectsBo(5), "ann", "sid", 80, true);
    for (const seed of seeds) {
      expect(sendsOf(moves(state, "ann", { notPartner: "sid" }, seed), "breakup")).toEqual(["sid"]);
      expect(sendsOf(moves(state, "ann", {}, seed), "breakup")).toEqual([]);
    }
  });

  test("turns down their proposal, even when they looked like the partner", () => {
    const state = run(withPair(suspectsBo(5), "ann", "bo", 40), propose("bo", "ann"), END_SEND);
    expect(moves(state, "ann", { notPartner: "bo" })).toEqual([{ type: "answer", from: "bo", accept: false }]);
    expect(moves(state, "ann", {})).toEqual([{ type: "answer", from: "bo", accept: true }]);
  });
});
