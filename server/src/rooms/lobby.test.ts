import { ROOM_CONFIG, ROOM_TIMINGS } from "@sidechick/shared";
import { describe, expect, test } from "vitest";
import { at, errorOf, Harness, NAMES, profile } from "./testing.js";

const MINUTE = 60_000;

describe("room codes", () => {
  test("are 4 characters, unique, and have no look-alikes", () => {
    const { registry } = new Harness();
    const codes = Array.from({ length: 500 }, () => registry.create().code);
    expect(new Set(codes).size).toBe(500);
    for (const code of codes) expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}$/);
  });

  test("are tried again when already taken", () => {
    let calls = 0;
    // The first two codes are identical: eight draws of 0, then something else.
    const { registry } = new Harness({ random: () => (calls++ < 8 ? 0 : 0.5) });
    expect(registry.create().code).toBe("AAAA");
    expect(registry.create().code).not.toBe("AAAA");
  });

  test("ignore case and surrounding spaces", () => {
    const { registry } = new Harness();
    const room = registry.create();
    expect(registry.find(` ${room.code.toLowerCase()} `)).toBe(room);
    expect(registry.find("????")).toBeUndefined();
  });
});

describe("joining", () => {
  test("shows everyone in the lobby to everyone", () => {
    const h = new Harness();
    const { ids, room } = h.lobby(3);
    for (const id of ids) {
      expect(h.view(id)).toMatchObject({ code: room.code, stage: "lobby", playerId: id, hostId: ids[0] });
      expect(h.view(id).players.map((p) => p.name)).toEqual(["Ann", "Bo", "Cat"]);
    }
  });

  test("trims names", () => {
    const h = new Harness();
    const { room } = h.lobby(1);
    expect(h.view(h.enter(room, "  Zoe  ").playerId).players.at(-1)?.name).toBe("Zoe");
  });

  test.each([
    ["", "invalid_name"],
    ["    ", "invalid_name"],
    ["​", "invalid_name"],
    ["ThirteenChars", "invalid_name"],
    ["Ann", "duplicate_name"],
    [" aNN ", "duplicate_name"],
  ])("refuses the name %j", (name, error) => {
    const { room } = new Harness().lobby(1);
    expect(errorOf(room.join(profile(name)))).toBe(error);
  });

  test("allows exactly 12 characters", () => {
    const { room } = new Harness().lobby(1);
    expect("x".repeat(12)).toHaveLength(ROOM_CONFIG.nameMaxLength);
    expect(errorOf(room.join(profile("x".repeat(12))))).toBeNull();
  });

  test("lets a 12th player in, and refuses a 13th", () => {
    const h = new Harness();
    const { room, ids } = h.lobby(11);
    expect(room.joinError()).toBeNull();
    h.enter(room, "Twelfth");
    expect(room.joinError()).toBe("room_full");
    expect(errorOf(room.join(profile("Late")))).toBe("room_full");
    expect(h.view(at(ids, 0)).players).toHaveLength(12);
  });

  test("works again once someone leaves a full room, for one player only", () => {
    const h = new Harness();
    const { room, ids } = h.lobby(12);
    room.leave(at(ids, 5));
    h.enter(room, "Late");
    expect(h.view(at(ids, 0)).players).toHaveLength(12);
    expect(errorOf(room.join(profile("Later")))).toBe("room_full");
  });

  test("gives a private token that nobody is ever sent", () => {
    const h = new Harness();
    const { seats } = h.lobby(4);
    expect(new Set(seats.map((s) => s.token)).size).toBe(4);
    expect(JSON.stringify([...h.received.values()])).not.toContain("secret-token");
  });
});

describe("taking a seat back", () => {
  test("works with the token, not with the public player ID", () => {
    const { room, seats } = new Harness().lobby(2);
    const { token, playerId } = at(seats, 1);
    expect(room.rejoin(token)).toEqual({ seat: at(seats, 1) });
    expect(errorOf(room.rejoin(playerId))).toBe("invalid_token");
  });

  test("cannot be done by joining a second time", () => {
    const { room, seats } = new Harness().lobby(2);
    expect(errorOf(room.join(profile("Twin"), at(seats, 1).token))).toBe("already_in_room");
  });

  test("a phone that drops is removed at once, and its name and place are free", () => {
    const h = new Harness();
    const { room, ids } = h.lobby(12);
    room.disconnect(at(ids, 2));
    expect(h.view(at(ids, 0)).players.map((p) => p.id)).toEqual(ids.filter((id) => id !== ids[2]));
    h.enter(room, "Cat");
    expect(h.view(at(ids, 0)).players).toHaveLength(12);
  });

  test("after dropping, they can join again as the same person", () => {
    const h = new Harness();
    const { room, seats, ids } = h.lobby(3);
    room.disconnect(at(ids, 2));
    expect(h.view(at(ids, 0)).players).toHaveLength(2);
    expect(errorOf(room.rejoin(at(seats, 2).token))).toBe("seat_expired");
    expect(h.enter(room, "Cat", at(seats, 2).token)).toEqual(at(seats, 2));
  });
});

describe("the host", () => {
  test("is the only one who can start, with at least 6 connected", () => {
    const h = new Harness();
    const { room, ids } = h.lobby(6);
    expect(room.start(at(ids, 1))).toBe("host_only");
    room.disconnect(at(ids, 5));
    expect(room.start(at(ids, 0))).toBe("not_enough_players");
    h.enter(room, "Fay");
    expect(room.start(at(ids, 0))).toBeNull();
  });

  test("is replaced by a random connected person after leaving", () => {
    const chosen = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const h = new Harness({ random: () => i / 30 });
      const { room, ids } = h.lobby(4);
      room.disconnect(at(ids, 1));
      room.leave(at(ids, 0));
      chosen.add(h.view(at(ids, 2)).hostId ?? "none");
      expect(h.view(at(ids, 2)).hostId).not.toBe(ids[1]);
    }
    expect(chosen.size).toBe(2);
  });

  test("gets the role back on returning to the lobby", () => {
    const h = new Harness();
    const { room, seats, ids } = h.lobby(3);
    room.leave(at(ids, 0));
    expect(h.view(at(ids, 1)).hostId).not.toBe(ids[0]);
    h.enter(room, "Ann again", at(seats, 0).token);
    expect(h.view(at(ids, 1)).hostId).toBe(ids[0]);
  });

  test("is whoever comes first when the lobby had emptied", () => {
    const h = new Harness();
    const { room, ids } = h.lobby(1);
    room.disconnect(at(ids, 0));
    const seat = h.enter(room, "New");
    expect(h.view(seat.playerId).hostId).toBe(seat.playerId);
  });
});

describe("empty rooms", () => {
  test("close after 5 minutes with nobody connected", () => {
    const h = new Harness();
    const { room, ids } = h.lobby(2);
    for (const id of ids) room.disconnect(id);
    h.clock.advance(ROOM_TIMINGS.emptyRoom - 1);
    expect(h.registry.find(room.code)).toBe(room);
    h.clock.advance(1);
    expect(h.registry.find(room.code)).toBeUndefined();
    expect(h.clock.waiting).toBe(0);
  });

  test("stay open if someone comes back in time", () => {
    const h = new Harness();
    const { room, ids } = h.lobby(1);
    room.disconnect(at(ids, 0));
    h.clock.advance(4 * MINUTE);
    h.enter(room, at(NAMES, 1));
    h.clock.advance(60 * MINUTE);
    expect(h.registry.find(room.code)).toBe(room);
  });

  test("close at once when the last person leaves", () => {
    const h = new Harness();
    const { room, ids } = h.lobby(2);
    room.leave(at(ids, 0));
    expect(h.registry.find(room.code)).toBe(room);
    room.leave(at(ids, 1));
    expect(h.registry.find(room.code)).toBeUndefined();
    expect(h.clock.waiting).toBe(0);
  });

  test("closing a room stops its timers and tells whoever is there", () => {
    const h = new Harness();
    const { room, ids } = h.lobby(2);
    room.disconnect(at(ids, 0));
    h.registry.closeAll();
    expect(h.clock.waiting).toBe(0);
    expect(h.closed).toEqual([{ playerId: ids[1], reason: "room_closed" }]);
  });
});
