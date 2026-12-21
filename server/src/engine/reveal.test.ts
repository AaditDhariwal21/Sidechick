import type { RevealData } from "@sidechick/shared";
import { describe, expect, test } from "vitest";
import { createGame } from "./setup.js";
import type { GameState } from "./state.js";
import { atRound, breakUp, END_ACCEPT, END_DISCUSSION, END_SEND, fixedGame, leave, playRound, run, withPair, withVictims } from "./testing.js";

/** Plays an empty round 10, so the game ends with the links as they are. */
const finish = (state: GameState): GameState => run(atRound(state, 10), END_SEND, END_ACCEPT);

function reveal(state: GameState): RevealData {
  const ended = finish(state);
  if (!ended.reveal) throw new Error("No reveal");
  return ended.reveal;
}

const verdict = (state: GameState, id: string) => reveal(state).verdicts.find((v) => v.playerId === id);
const linked = (state: GameState, x: string, y: string) => withPair(state, x, y, 60, true);

describe("Committed verdicts", () => {
  test("only_partner wins", () => {
    expect(verdict(linked(fixedGame(), "ann", "bo"), "ann")).toStrictEqual({
      playerId: "ann",
      role: "committed",
      won: true,
      reason: "only_partner",
      partnerId: "bo",
      otherLinks: [],
    });
  });

  test("partner_plus_others loses, but the partner can still win", () => {
    const state = linked(linked(fixedGame(), "ann", "bo"), "ann", "sid");
    expect(verdict(state, "ann")).toMatchObject({
      won: false,
      reason: "partner_plus_others",
      otherLinks: ["sid"],
    });
    expect(verdict(state, "bo")).toMatchObject({ won: true, reason: "only_partner" });
  });

  test.each(["cat", "sid", "hal"])("others_only: linked just to %s", (other) => {
    expect(verdict(linked(fixedGame(), "ann", other), "ann")).toMatchObject({
      won: false,
      reason: "others_only",
      otherLinks: [other],
    });
  });

  test("split_up: linked with the partner once, and no links now", () => {
    const together = linked(atRound(fixedGame(), 4), "ann", "bo");
    const apart = run(playRound(together, [breakUp("ann", "bo")]), END_DISCUSSION);
    expect(verdict(apart, "ann")).toMatchObject({ won: false, reason: "split_up" });
  });

  test("never_linked, however high the meter", () => {
    expect(verdict(withPair(fixedGame(), "ann", "bo", 100), "ann")).toMatchObject({
      won: false,
      reason: "never_linked",
    });
  });

  test("partner_left takes priority over other links", () => {
    const state = run(linked(fixedGame(), "ann", "sid"), leave("bo"));
    expect(verdict(state, "ann")).toMatchObject({
      won: false,
      reason: "partner_left",
      otherLinks: ["sid"],
    });
  });
});

describe("Sidechick verdicts", () => {
  test("hooked: wins and names each Committed player and their partner", () => {
    const state = linked(linked(fixedGame(), "sid", "ann"), "sid", "cat");
    expect(verdict(state, "sid")).toStrictEqual({
      playerId: "sid",
      role: "sidechick",
      won: true,
      reason: "hooked",
      hooked: [
        { playerId: "ann", partnerId: "bo" },
        { playerId: "cat", partnerId: "dan" },
      ],
    });
  });

  test("hooked_nobody: a link to a Heartbreaker does not count", () => {
    expect(verdict(linked(fixedGame(), "sid", "hal"), "sid")).toMatchObject({
      won: false,
      reason: "hooked_nobody",
      hooked: [],
    });
  });

  test("still wins with someone whose partner left", () => {
    const state = run(linked(fixedGame(), "sid", "ann"), leave("bo"));
    expect(verdict(state, "sid")).toMatchObject({ won: true });
  });
});

describe("Heartbreaker verdicts", () => {
  test("reached_target wins", () => {
    expect(verdict(withVictims(fixedGame(), "hal", ["ann", "bo"]), "hal")).toStrictEqual({
      playerId: "hal",
      role: "heartbreaker",
      won: true,
      reason: "reached_target",
      victims: ["ann", "bo"],
      target: 2,
    });
  });

  test("below_target loses, even with links standing", () => {
    const state = linked(withVictims(fixedGame(), "hal", ["ann"]), "hal", "cat");
    expect(verdict(state, "hal")).toMatchObject({ won: false, reason: "below_target" });
  });

  test("still counts a victim who left afterwards", () => {
    const state = run(withVictims(fixedGame(), "hal", ["ann", "cat"]), leave("cat"));
    expect(verdict(state, "hal")).toMatchObject({ won: true });
  });

  test.each([
    [6, 2],
    [9, 2],
    [10, 3],
    [12, 3],
  ])("in a room of %i, needs %i victims and no fewer", (size, target) => {
    const players = Array.from({ length: size }, (_, i) => ({ id: `p${i}`, name: `P${i}` }));
    const created = createGame(players, 1);
    if (!created.ok) throw new Error(created.error);
    const heartbreaker = created.state.players.find((p) => p.role === "heartbreaker")?.id ?? "";
    const victims = players.map((p) => p.id).filter((id) => id !== heartbreaker);

    const short = withVictims(created.state, heartbreaker, victims.slice(0, target - 1));
    const enough = withVictims(created.state, heartbreaker, victims.slice(0, target));
    expect(verdict(short, heartbreaker)).toMatchObject({ won: false, target });
    expect(verdict(enough, heartbreaker)).toMatchObject({ won: true, target });
  });
});

describe("reveal data", () => {
  test("is computed once, when round 10 resolves", () => {
    const beforeEnd = run(atRound(fixedGame(), 9), END_SEND, END_ACCEPT);
    expect(beforeEnd.reveal).toBeNull();
    expect(finish(fixedGame()).reveal).not.toBeNull();
  });

  test("for an even room", () => {
    let state = linked(fixedGame(), "ann", "bo");
    state = withPair(state, "ann", "sid", 70, true);
    state = withPair(state, "cat", "dan", 40, false, true);
    state = withPair(state, "sid", "hal", 80, true);
    state = withVictims(state, "hal", ["cat", "dan", "eve"]);

    expect(reveal(state)).toStrictEqual({
      leftPlayerIds: [],
      roles: {
        truePairs: [["ann", "bo"], ["cat", "dan"], ["eve", "fay"]],
        sidechicks: ["sid"],
        heartbreakers: ["hal"],
      },
      pairChecks: [
        { players: ["ann", "bo"], status: "together" },
        { players: ["cat", "dan"], status: "split_up" },
        { players: ["eve", "fay"], status: "never_linked" },
      ],
      sidechickResults: [{ playerId: "sid", won: true, hooked: [{ playerId: "ann", partnerId: "bo" }] }],
      heartbreakerResults: [
        { playerId: "hal", won: true, victims: ["cat", "dan", "eve"], target: 2, linksStanding: ["sid"] },
      ],
      finalMap: {
        meters: [
          { players: ["ann", "bo"], meter: 60 },
          { players: ["ann", "sid"], meter: 70 },
          { players: ["cat", "dan"], meter: 40 },
          { players: ["sid", "hal"], meter: 80 },
        ],
        links: [["ann", "bo"], ["ann", "sid"], ["sid", "hal"]],
      },
      verdicts: [
        expect.objectContaining({ playerId: "ann", reason: "partner_plus_others" }),
        expect.objectContaining({ playerId: "bo", reason: "only_partner" }),
        expect.objectContaining({ playerId: "cat", reason: "split_up" }),
        expect.objectContaining({ playerId: "dan", reason: "split_up" }),
        expect.objectContaining({ playerId: "eve", reason: "never_linked" }),
        expect.objectContaining({ playerId: "fay", reason: "never_linked" }),
        expect.objectContaining({ playerId: "sid", reason: "hooked" }),
        expect.objectContaining({ playerId: "hal", reason: "reached_target" }),
      ],
    });
  });

  test("for an odd room with leavers", () => {
    let state = linked(fixedGame(9), "eve", "cat");
    state = withVictims(state, "ivy", ["ann", "bo", "cat"]);
    state = run(state, leave("fay"), leave("hal"), leave("sid"));
    const data = reveal(state);

    expect(data.leftPlayerIds).toEqual(["fay", "sid", "hal"]);
    expect(data.roles).toStrictEqual({
      truePairs: [["ann", "bo"], ["cat", "dan"], ["eve", "fay"]],
      sidechicks: ["sid"],
      heartbreakers: ["hal", "ivy"],
    });
    expect(data.pairChecks.map((c) => c.status)).toEqual(["never_linked", "never_linked", "left_game"]);
    expect(data.sidechickResults).toStrictEqual([{ playerId: "sid", won: null, hooked: [] }]);
    expect(data.heartbreakerResults).toStrictEqual([
      { playerId: "hal", won: null, victims: [], target: 2, linksStanding: [] },
      { playerId: "ivy", won: true, victims: ["ann", "bo", "cat"], target: 2, linksStanding: [] },
    ]);
    expect(data.verdicts.map((v) => v.playerId)).toEqual(["ann", "bo", "cat", "dan", "eve", "ivy"]);
    expect(data.verdicts.find((v) => v.playerId === "eve")).toMatchObject({
      reason: "partner_left",
      otherLinks: ["cat"],
    });
  });
});
