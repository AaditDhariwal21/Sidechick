import { ROOM_TIMINGS as T } from "@sidechick/shared";
import { describe, expect, test } from "vitest";
import { at, errorOf, Harness, NAMES, profile } from "./testing.js";

/** A game at the first step of its reveal. */
function revealing(people = 7) {
  const h = new Harness();
  const game = h.game(people);
  const [host, guest, other] = game.ids as [string, string, string];
  h.until(host, "reveal");
  const next = (from: number, id = host) => game.room.revealNext(id, from);
  /** Taps Next until the personal screens show. */
  const finish = () => [1, 2, 3, 4].forEach((step) => expect(next(step)).toBeNull());
  return { h, ...game, host, guest, other, next, finish };
}

const step = (h: Harness, id: string) => h.view(id).game?.reveal?.step;

describe("the reveal", () => {
  test("takes 4 taps, and every phone moves together", () => {
    const { h, ids, next } = revealing();
    for (const from of [1, 2, 3, 4]) {
      expect(ids.map((id) => step(h, id))).toEqual(ids.map(() => from));
      expect(next(from)).toBeNull();
    }
    expect(ids.map((id) => step(h, id))).toEqual(ids.map(() => 5));
    expect(next(5)).toBe("wrong_phase");
  });

  test("does not skip a section on a double tap", () => {
    const { h, host, next } = revealing();
    expect(next(1)).toBeNull();
    expect(next(1)).toBe("stale_step");
    expect(next(3)).toBe("stale_step");
    expect(step(h, host)).toBe(2);
  });

  test("obeys only the host, and only once it has started", () => {
    const { next, guest } = revealing();
    expect(next(1, guest)).toBe("host_only");
    const h = new Harness();
    const { room, ids } = h.game();
    h.until(at(ids, 0), "finale");
    expect(room.revealNext(at(ids, 0), 0)).toBe("wrong_phase");
  });

  test("shows each player their own verdict at the end", () => {
    const { h, ids, finish } = revealing();
    finish();
    for (const id of ids) {
      expect(h.view(id).game?.reveal?.personal?.verdict).toMatchObject({ playerId: id });
    }
  });

  test.each([1, 2, 3, 4, 5])("is complete up to the current step after reconnecting at step %i", (target) => {
    const { h, room, seats, guest, next } = revealing();
    for (let from = 1; from < target; from++) next(from);
    const before = h.view(guest);
    room.disconnect(guest);
    expect(errorOf(room.rejoin(at(seats, 1).token))).toBeNull();
    room.connect(guest);
    expect(h.view(guest)).toEqual(before);
    expect(step(h, guest)).toBe(target);
  });

  test("tells every phone when the current section started, so all play it in sync", () => {
    const { h, ids, room, guest, seats, next } = revealing();
    const startOf = (id: string) => h.view(id).sectionStartedAt;
    const began = h.clock.now();
    expect(ids.map(startOf)).toEqual(ids.map(() => began));
    h.clock.advance(7000);
    expect(startOf(guest)).toBe(began);
    for (const from of [1, 2, 3, 4]) {
      h.clock.advance(1234);
      next(from);
      expect(ids.map(startOf)).toEqual(ids.map(() => h.clock.now()));
    }
    // A phone that returns is told the same time, not when it came back.
    const shown = h.clock.now();
    room.disconnect(guest);
    h.clock.advance(3000);
    room.rejoin(at(seats, 1).token);
    room.connect(guest);
    expect(startOf(guest)).toBe(shown);
  });

  test("tells no time before the reveal, and a refused Next changes nothing", () => {
    const h = new Harness();
    const { ids } = h.game();
    h.until(at(ids, 0), "finale");
    expect(h.view(at(ids, 0)).sectionStartedAt).toBeNull();

    const shown = revealing();
    const began = shown.h.clock.now();
    shown.h.clock.advance(500);
    expect(shown.next(2)).toBe("stale_step");
    expect(shown.next(1, shown.guest)).toBe("host_only");
    expect(shown.h.view(shown.host).sectionStartedAt).toBe(began);
  });

  test("End game starts its roles section at once, for every phone", () => {
    const h = new Harness();
    const { room, ids } = h.game();
    h.until(at(ids, 0), "send");
    h.clock.advance(1000);
    expect(room.endGame(at(ids, 0))).toBeNull();
    for (const id of ids)
      expect(h.view(id)).toMatchObject({ stage: "endedEarly", sectionStartedAt: h.clock.now() });
  });

  test("a phone that drops in the finale comes back to the finale", () => {
    const h = new Harness();
    const { room, ids } = h.game();
    h.until(at(ids, 0), "finale");
    room.disconnect(at(ids, 1));
    room.connect(at(ids, 1));
    expect(h.view(at(ids, 1))).toMatchObject({ stage: "finale", game: { reveal: null, board: null } });
  });

  test("keeps the result of someone disconnected when round 10 ended", () => {
    const h = new Harness();
    const { room, ids } = h.game();
    const [host, dropped] = ids as [string, string];
    h.until(host, "send");
    while (h.view(host).game?.round !== 10) {
      h.until(host, "accept");
      h.until(host, "send");
    }
    room.disconnect(dropped);
    h.until(host, "reveal");
    for (const from of [1, 2, 3, 4]) room.revealNext(host, from);
    room.connect(dropped);
    expect(h.view(dropped).game?.reveal?.personal?.verdict?.playerId).toBe(dropped);
    expect(h.view(dropped).game?.reveal?.leftPlayerIds).toEqual([]);
  });
});

describe("a host who disappears during the results", () => {
  test("is replaced after 20 seconds, not before", () => {
    const { h, room, host, guest } = revealing();
    room.disconnect(host);
    h.clock.advance(T.hostAway - 1);
    expect(h.view(guest).hostId).toBe(host);
    h.clock.advance(1);
    const { hostId } = h.view(guest);
    expect(hostId).not.toBe(host);
    expect(room.revealNext(hostId!, 1)).toBeNull();
  });

  test("stays host on returning in time", () => {
    const { h, room, host, guest } = revealing();
    room.disconnect(host);
    h.clock.advance(T.hostAway - 1);
    room.connect(host);
    h.clock.advance(T.hostAway * 2);
    expect(h.view(guest).hostId).toBe(host);
  });

  test("is also replaced if they dropped before the reveal began", () => {
    const h = new Harness();
    const { room, ids } = h.game();
    const [host, guest] = ids as [string, string];
    h.until(guest, "finale");
    room.disconnect(host);
    h.until(guest, "reveal");
    expect(h.view(guest).hostId).toBe(host);
    h.clock.advance(T.hostAway);
    expect(h.view(guest).hostId).not.toBe(host);
  });

  test("is replaced by whoever returns first if everyone had gone", () => {
    const { h, room, ids, guest } = revealing();
    for (const id of ids) room.disconnect(id);
    h.clock.advance(T.hostAway + 1000);
    room.connect(guest);
    expect(h.view(guest).hostId).toBe(guest);
  });

  test("gets the role back in the next lobby, not during the results", () => {
    const { h, room, host, guest } = revealing();
    room.disconnect(host);
    h.clock.advance(T.hostAway);
    const acting = h.view(guest).hostId!;
    room.connect(host);
    expect(h.view(host).hostId).toBe(acting);
    for (const from of [1, 2, 3, 4]) room.revealNext(acting, from);
    room.playAgain(acting);
    expect(h.view(acting).hostId).toBe(acting);
    room.playAgain(host);
    expect(h.view(acting).hostId).toBe(host);
  });
});

describe("Play again", () => {
  test("before the host waits, then follows the host into the lobby", () => {
    const { h, room, host, guest, other, finish } = revealing();
    finish();
    expect(room.playAgain(guest)).toBeNull();
    expect(h.view(guest)).toMatchObject({ stage: "reveal", waitingForHost: true });
    expect(room.joinError()).toBe("waiting_for_host");

    room.playAgain(host);
    for (const id of [host, guest]) {
      expect(h.view(id)).toMatchObject({ stage: "lobby", waitingForHost: false, game: null });
      expect(h.view(id).players.map((p) => p.id)).toEqual([host, guest]);
    }
    expect(h.view(other)).toMatchObject({ stage: "reveal", game: { reveal: { step: 5 } } });
  });

  test("after the host goes straight in, and new people can join too", () => {
    const { h, room, host, guest, finish } = revealing();
    finish();
    room.playAgain(host);
    room.playAgain(guest);
    expect(h.view(guest).stage).toBe("lobby");
    h.enter(room, "New");
    expect(h.view(host).players.map((p) => p.name)).toEqual(["Ann", "Bo", "New"]);
  });

  test("is refused before the personal screen, and harmless twice", () => {
    const { room, host, guest, finish } = revealing();
    expect(room.playAgain(guest)).toBe("wrong_phase");
    finish();
    room.playAgain(host);
    expect(room.playAgain(host)).toBeNull();
  });

  test("not tapping means sitting the next game out", () => {
    const { h, room, seats, ids, other, finish } = revealing(7);
    finish();
    for (const id of ids) if (id !== other) room.playAgain(id);
    expect(room.start(at(ids, 0))).toBeNull();
    h.until(at(ids, 0), "roleReveal");
    expect(h.closed).toEqual([{ playerId: other, reason: "out_of_game" }]);
    expect(h.view(at(ids, 0)).players).toHaveLength(6);
    expect(errorOf(room.rejoin(at(seats, 2).token))).toBe("out_of_game");
  });

  test("a second game starts fresh", () => {
    const { h, room, ids, host, finish } = revealing();
    finish();
    for (const id of ids) room.playAgain(id);
    expect(room.start(host)).toBeNull();
    expect(h.view(host)).toMatchObject({ stage: "countdown", game: null });
    h.until(host, "send");
    expect(h.view(host).game).toMatchObject({ round: 1, meters: [], history: [], reveal: null });
  });

  test("a full room of 12 plays again with the same code, and is still full", () => {
    const { h, room, ids, host, finish } = revealing(12);
    const { code } = h.view(host);
    finish();
    for (const id of ids) room.playAgain(id);
    expect(h.view(host)).toMatchObject({ stage: "lobby", code });
    expect(h.registry.find(code)).toBe(room);
    expect(h.view(host).players.map((p) => p.id)).toEqual(ids);
    expect(errorOf(room.join(profile("Late")))).toBe("room_full");
    expect(room.start(host)).toBeNull();
    h.until(host, "send");
    expect(h.view(host).game?.players).toHaveLength(12);
  });

  test("works after End game", () => {
    const h = new Harness();
    const { room, ids } = h.game();
    h.until(at(ids, 0), "accept");
    room.endGame(at(ids, 0));
    room.playAgain(at(ids, 1));
    room.playAgain(at(ids, 0));
    expect(h.view(at(ids, 1)).stage).toBe("lobby");
  });

  test("a new host can open the lobby if the old one leaves", () => {
    const { h, room, host, guest, finish } = revealing();
    finish();
    room.leave(host);
    const next = h.view(guest).hostId!;
    expect(next).not.toBe(host);
    room.playAgain(next);
    expect(h.view(next).stage).toBe("lobby");
  });

  test("the lobby opens by itself if the new host was already waiting", () => {
    const { h, room, ids, host, guest, finish } = revealing();
    finish();
    for (const id of ids.slice(1)) room.playAgain(id);
    room.leave(host);
    expect(h.view(guest).stage).toBe("lobby");
    expect(h.view(guest).players).toHaveLength(6);
  });

  test("a waiting phone that has dropped enters the new lobby on reconnecting", () => {
    const { h, room, host, guest, finish } = revealing();
    finish();
    room.playAgain(guest);
    room.disconnect(guest);
    room.playAgain(host);
    expect(h.view(host).players.map((p) => p.id)).toEqual([host]);
    room.connect(guest);
    expect(h.view(guest)).toMatchObject({ stage: "lobby", waitingForHost: false });
    expect(h.view(host).players.map((p) => p.id)).toEqual([host, guest]);
  });

  test("people still at the results keep their place and name", () => {
    const { room, ids, host, finish } = revealing(12);
    finish();
    room.playAgain(host);
    expect(room.joinError()).toBe("room_full");
    room.leave(at(ids, 11));
    expect(errorOf(room.join(profile(at(NAMES, 3))))).toBe("duplicate_name");
    expect(errorOf(room.join(profile("New")))).toBeNull();
  });
});

test("leaving at the results removes the player from the room", () => {
  const { h, room, seats, host, guest, finish } = revealing();
  finish();
  expect(room.leave(guest)).toBeNull();
  expect(h.view(host).players.find((p) => p.id === guest)?.connected).toBe(false);
  expect(errorOf(room.rejoin(at(seats, 1).token))).toBe("out_of_game");
  expect(room.playAgain(guest)).toBe("not_in_room");
});
