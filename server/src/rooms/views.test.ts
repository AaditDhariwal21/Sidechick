// What phones receive and, just as important, when. The harness also audits
// every single message in every room test: see audit.testing.ts.

import type { RoomView } from "@sidechick/shared";
import { describe, expect, test } from "vitest";
import { auditView } from "./audit.testing.js";
import { at, Harness } from "./testing.js";

function started() {
  const h = new Harness();
  const game = h.game();
  const [a, b, c] = game.ids as [string, string, string];
  return { h, ...game, a, b, c };
}

/** Sends the first card in `from`'s hand to `to`. */
function give(h: Harness, room: ReturnType<Harness["game"]>["room"], from: string, to: string) {
  const activity = at(h.view(from).game?.self.hand ?? [], 0);
  expect(room.send(from, to, { kind: "activity", activity })).toBeNull();
}

describe("what a phone is told", () => {
  test("nothing about the game during the countdown, then its own role", () => {
    const { h, ids, a } = started();
    expect(h.view(a).game).toBeNull();
    h.until(a, "roleReveal");
    const roles = ids.map((id) => h.view(id).game?.self.role).sort();
    expect(roles).toEqual(["committed", "committed", "committed", "committed", "heartbreaker", "sidechick"]);
  });

  test("its own cards at once, and nobody else hears that a card was sent", () => {
    const { h, room, ids, a, b } = started();
    h.until(a, "send");
    const before = ids.map((id) => h.count(id));
    give(h, room, a, b);
    expect(ids.map((id) => h.count(id))).toEqual(before.map((n, i) => (i === 0 ? n + 1 : n)));
    expect(h.view(a).game?.history).toHaveLength(1);
  });

  test("cards sent to it only from the accept phase", () => {
    const { h, room, a, b } = started();
    h.until(a, "send");
    give(h, room, a, b);
    expect(h.view(b).game?.inbox).toEqual([]);
    h.until(a, "accept");
    expect(h.view(b).game?.inbox).toHaveLength(1);
  });

  test("nothing when its card is answered, until the round is resolved", () => {
    const { h, room, ids, a, b } = started();
    h.until(a, "send");
    give(h, room, a, b);
    h.until(a, "accept");
    const before = ids.map((id) => h.count(id));
    expect(room.answer(b, a, true)).toBeNull();
    expect(ids.map((id) => h.count(id))).toEqual(before.map((n, i) => (i === 1 ? n + 1 : n)));
    h.until(a, "discussion");
    expect(h.view(a).game?.history.at(-1)?.outcome).toBe("accepted");
  });

  test("round 10's results stay hidden through the finale and into the reveal", () => {
    const { h, room, a, b } = started();
    h.until(a, "send");
    while (h.view(a).game?.round !== 10) {
      h.until(a, "accept");
      h.until(a, "send");
    }
    give(h, room, a, b);
    h.until(a, "accept");
    room.answer(b, a, true);
    const { meters } = h.view(a).game!;
    for (const stage of ["finale", "reveal"] as const) {
      h.until(a, stage);
      expect(h.view(a).game).toMatchObject({ meters, board: null, inbox: [] });
      expect(h.view(a).game?.history.at(-1)?.outcome).toBe("pending");
    }
  });
});

describe("the audit itself", () => {
  const good = (): RoomView => {
    const { h, a } = started();
    h.until(a, "send");
    return structuredClone(h.view(a));
  };

  test("passes a clean message", () => {
    expect(auditView(good())).toEqual([]);
  });

  test.each<[string, (view: RoomView) => void]>([
    ["a token on a player", (v) => Object.assign(at(v.players, 1), { token: "x" })],
    ["a role on a player", (v) => Object.assign(v.game!.players[1]!, { role: "sidechick" })],
    ["an extra room field", (v) => Object.assign(v, { rngState: 5 })],
    ["an incoming card while sending", (v) => v.game!.inbox.push({ from: "id2", card: { kind: "proposal" }, response: null, automatic: false })],
    ["someone else's card", (v) => v.game!.history.push({ round: 1, from: "x", to: "y", card: { kind: "proposal" }, outcome: "pending" })],
    ["an early answer", (v) => v.game!.history.push({ round: 1, from: v.playerId, to: "y", card: { kind: "proposal" }, outcome: "accepted" })],
    ["an early board", (v) => (v.game!.board = [])],
    ["an early game view", (v) => (v.stage = "countdown")],
  ])("catches %s", (_label, spoil) => {
    const view = good();
    spoil(view);
    expect(auditView(view)).not.toEqual([]);
  });
});
