import { ROOM_TIMINGS } from "@sidechick/shared";
import { describe, expect, test } from "vitest";
import { at, Harness } from "./testing.js";

function withBots(people: number, bots: number) {
  const h = new Harness({ botsEnabled: true });
  const lobby = h.lobby(people);
  expect(lobby.room.addBots(at(lobby.ids, 0), bots)).toBeNull();
  return { h, ...lobby, host: at(lobby.ids, 0) };
}

describe("adding bots", () => {
  test("is impossible unless they are switched on", () => {
    const h = new Harness();
    const { room, ids } = h.lobby(1);
    expect(room.addBots(at(ids, 0), 5)).toBe("bots_disabled");
    expect(h.view(at(ids, 0))).toMatchObject({ botsAllowed: false, players: [{ isBot: false }] });
  });

  test("is for the host, in the lobby, up to 15 players", () => {
    const { h, room, ids, host } = withBots(2, 5);
    expect(room.addBots(at(ids, 1), 1)).toBe("host_only");
    expect(room.addBots(host, 9)).toBe("room_full");
    expect(room.addBots(host, 8)).toBeNull();
    expect(h.view(host).players).toHaveLength(15);
    expect(new Set(h.view(host).players.map((p) => p.name)).size).toBe(15);
    expect(room.start(host)).toBeNull();
    h.until(host, "roleReveal");
    expect(room.addBots(host, 1)).toBe("wrong_phase");
  });
});

describe("bots in a game", () => {
  test.each([6, 9, 15])("play a whole game of %i with one person", (size) => {
    const { h, room, host } = withBots(1, size - 1);
    expect(room.start(host)).toBeNull();
    h.until(host, "reveal");
    for (const from of [1, 2, 3, 4]) room.revealNext(host, from);
    const map = h.view(host).game?.reveal?.personal?.finalMap;
    expect(map?.meters.length).toBeGreaterThan(3);
    expect(map?.links.length).toBeGreaterThan(0);
    expect(h.clock.waiting).toBe(0);
  });

  test("act at varied moments, not all at once", () => {
    const { h, room, host } = withBots(1, 9);
    room.start(host);
    h.until(host, "send");
    const start = h.clock.now();
    const moments = new Set<number>();
    while (h.view(host).stage === "send") {
      h.clock.runNext();
      if (h.view(host).stage === "send") moments.add(h.clock.now() - start);
    }
    expect(moments.size).toBeGreaterThan(20);
    expect(Math.min(...moments)).toBeGreaterThanOrEqual(1_500);
    expect(Math.max(...moments)).toBeLessThanOrEqual(27_000);
  });

  test("are always ready to end the discussion", () => {
    const { h, room, host } = withBots(1, 5);
    room.start(host);
    h.until(host, "discussion");
    expect(h.view(host).ready).toEqual({ ready: 5, needed: 6, you: false });
    room.setReady(host, true);
    expect(h.view(host).stage).toBe("intro");
  });

  test("never become host", () => {
    const { h, room, ids, host } = withBots(2, 6);
    room.leave(host);
    expect(h.view(at(ids, 1)).hostId).toBe(ids[1]);
    room.disconnect(at(ids, 1));
    const { playerId } = h.enter(room, "New");
    expect(h.view(playerId).hostId).toBe(playerId);
  });

  test("do not keep a game or a room going without people", () => {
    const { h, room, ids, host } = withBots(2, 6);
    room.start(host);
    h.until(host, "send");
    for (const id of ids) room.leave(id);
    expect(h.registry.size).toBe(0);
    expect(h.clock.waiting).toBe(0);
  });

  test("do not keep a lobby open after everyone has dropped", () => {
    const { h, room, host } = withBots(1, 6);
    room.disconnect(host);
    expect(h.registry.size).toBe(1);
    h.clock.advance(ROOM_TIMINGS.emptyRoom);
    expect(h.registry.size).toBe(0);
    expect(h.closed).toEqual([]);
  });

  test("follow the host into the next lobby", () => {
    const { h, room, host } = withBots(1, 5);
    room.start(host);
    h.until(host, "roleReveal");
    room.endGame(host);
    room.playAgain(host);
    expect(h.view(host).players).toHaveLength(6);
    expect(room.start(host)).toBeNull();
  });
});
