// The 5 seconds after Start. It is still the lobby: anyone coming or going
// stops it, and the game exists only once it has run out.

import { ROOM_TIMINGS as T, type CountdownStopped, type PlayerId } from "@sidechick/shared";
import { describe, expect, test } from "vitest";
import type { Room } from "./room.js";
import { at, errorOf, Harness, profile } from "./testing.js";

function counting(people = 7) {
  const h = new Harness({ botsEnabled: true });
  const game = h.game(people);
  h.clock.advance(T.countdown - 1);
  return { h, ...game, host: at(game.ids, 0), guest: at(game.ids, 1), other: at(game.ids, 2) };
}

interface Change {
  h: Harness;
  room: Room;
  host: PlayerId;
  guest: PlayerId;
}

describe("the countdown", () => {
  test.each<[string, CountdownStopped, (change: Change) => void]>([
    ["someone joining", "joined", ({ h, room }) => void h.enter(room, "New")],
    ["a bot being added", "joined", ({ room, host }) => void room.addBots(host, 1)],
    ["someone leaving", "left", ({ room, guest }) => void room.leave(guest)],
    ["someone disconnecting", "left", ({ room, guest }) => room.disconnect(guest)],
  ])("is stopped by %s, and works again after a new Start", (_label, reason, change) => {
    const { h, room, host, guest, other } = counting();
    change({ h, room, host, guest });
    const back = { stage: "lobby", timing: null, game: null, countdownStopped: reason };
    expect(h.view(host)).toMatchObject(back);
    expect(h.view(other)).toMatchObject(back);
    expect(h.clock.waiting).toBe(0);
    h.clock.advance(T.countdown * 10);
    expect(h.view(host).stage).toBe("lobby");

    expect(room.start(host)).toBeNull();
    expect(h.view(host)).toMatchObject({ stage: "countdown", countdownStopped: null });
    h.clock.advance(T.countdown - 1);
    expect(h.view(host).stage).toBe("countdown");
    h.clock.advance(1);
    expect(h.view(host)).toMatchObject({ stage: "roleReveal", countdownStopped: null });
  });

  test("tells someone who joins why it stopped", () => {
    const { h, room } = counting();
    const { playerId } = h.enter(room, "New");
    expect(h.view(playerId)).toMatchObject({ stage: "lobby", countdownStopped: "joined" });
  });

  test("is not stopped by a refused join or by starting twice", () => {
    const { h, room, host } = counting();
    expect(errorOf(room.join(profile("Ann")))).toBe("duplicate_name");
    expect(room.start(host)).toBe("wrong_phase");
    expect(h.view(host).stage).toBe("countdown");
    h.clock.advance(1);
    expect(h.view(host).stage).toBe("roleReveal");
  });

  test("hands over the host when the host drops, and gives it back on rejoining", () => {
    const { h, room, seats, host, guest } = counting();
    room.disconnect(host);
    const { hostId } = h.view(guest);
    expect(h.view(guest)).toMatchObject({ stage: "lobby", countdownStopped: "left" });
    expect(h.view(guest).players.map((p) => p.id)).toContain(hostId);
    expect(hostId).not.toBe(host);

    expect(room.start(hostId!)).toBeNull();
    h.enter(room, "Ann", at(seats, 0).token);
    expect(h.view(guest)).toMatchObject({ stage: "lobby", hostId: host });
  });

  test("leaves too few players to start again when one of 6 goes", () => {
    const { room, host, guest } = counting(6);
    room.leave(guest);
    expect(room.start(host)).toBe("not_enough_players");
  });

  test("closes the room only when it ends", () => {
    const { h, room } = counting();
    expect(room.joinError()).toBeNull();
    h.clock.advance(1);
    expect(room.joinError()).toBe("game_in_progress");
    expect(errorOf(room.join(profile("Late")))).toBe("game_in_progress");
  });

  test("in a full room: a refused join leaves it running, and someone leaving stops it and frees a place", () => {
    const { h, room, host, guest } = counting(12);
    expect(errorOf(room.join(profile("Late")))).toBe("room_full");
    expect(h.view(host).stage).toBe("countdown");

    room.leave(guest);
    expect(h.view(host)).toMatchObject({ stage: "lobby", timing: null, countdownStopped: "left" });
    expect(room.start(host)).toBeNull();
    h.enter(room, "Late");
    expect(h.view(host)).toMatchObject({ stage: "lobby", countdownStopped: "joined" });
    expect(errorOf(room.join(profile("Later")))).toBe("room_full");

    expect(room.start(host)).toBeNull();
    h.until(host, "roleReveal");
    expect(h.view(host).game?.players).toHaveLength(12);
  });

  test("has no game behind it yet, so there is none to end", () => {
    const { h, room, host } = counting();
    expect(room.endGame(host)).toBe("wrong_phase");
    expect(h.view(host)).toMatchObject({ stage: "countdown", game: null });
  });
});

describe("who is in the game", () => {
  test("not a player who dropped in the lobby", () => {
    const h = new Harness();
    const { room, seats, ids } = h.lobby(7);
    const dropped = at(ids, 6);
    room.disconnect(dropped);
    room.start(at(ids, 0));
    h.until(at(ids, 0), "roleReveal");
    expect(h.view(at(ids, 0)).game?.players.map((p) => p.id)).toEqual(ids.slice(0, 6));
    expect(errorOf(room.rejoin(at(seats, 6).token))).toBe("out_of_game");
  });

  test("everyone there at the end, who can then drop and return in the role reveal", () => {
    const { h, room, seats, guest, other } = counting();
    h.clock.advance(1);
    room.disconnect(guest);
    expect(h.view(other)).toMatchObject({ stage: "roleReveal" });
    expect(errorOf(room.rejoin(at(seats, 1).token))).toBeNull();
    room.connect(guest);
    expect(h.view(guest).game?.self.role).toBeDefined();
  });
});

describe("the next lobby", () => {
  /** A finished game whose host has reopened the lobby with everyone but `late`. */
  function reopened() {
    const h = new Harness();
    const game = h.game(8);
    const [host, , leaver] = game.ids as [string, string, string];
    const late = at(game.ids, 7);
    h.until(host, "send");
    game.room.endGame(host);
    game.room.leave(leaver);
    expect(game.room.joinError()).toBe("waiting_for_host");
    for (const id of game.ids) if (id !== late) game.room.playAgain(id);
    return { h, ...game, host, leaver, late };
  }

  test("has the same code, and someone who left can join again with it", () => {
    const { h, room, seats, host } = reopened();
    expect(h.view(host)).toMatchObject({ stage: "lobby", code: at(seats, 0).code });
    expect(h.registry.find(at(seats, 0).code)).toBe(room);
    h.enter(room, "Cat", at(seats, 2).token);
    expect(h.view(host).players.map((p) => p.name)).toContain("Cat");
  });

  test("restarts its countdown when someone taps Play again", () => {
    const { h, room, host, late } = reopened();
    room.start(host);
    room.playAgain(late);
    expect(h.view(late)).toMatchObject({ stage: "lobby", countdownStopped: "joined" });
    expect(h.view(host)).toMatchObject({ stage: "lobby", countdownStopped: "joined" });
  });

  test("does not mind someone leaving from the results screen", () => {
    const { h, room, host, late } = reopened();
    room.start(host);
    expect(h.view(late)).toMatchObject({ stage: "endedEarly", countdownStopped: null });
    room.leave(late);
    expect(h.view(host).stage).toBe("countdown");
  });

  test.each(["reveal", "endedEarly"] as const)("is what a new player is told to wait for during %s", (stage) => {
    const h = new Harness();
    const { room, ids } = h.game();
    h.until(at(ids, 0), stage === "reveal" ? "finale" : "send");
    expect(room.joinError()).toBe("game_in_progress");
    if (stage === "reveal") h.until(at(ids, 0), "reveal");
    else room.endGame(at(ids, 0));
    expect(room.joinError()).toBe("waiting_for_host");
    expect(errorOf(room.join(profile("New")))).toBe("waiting_for_host");
  });

  test("never comes if the last person leaves the results: the room closes", () => {
    const h = new Harness();
    const { room, ids } = h.game();
    h.until(at(ids, 0), "send");
    room.endGame(at(ids, 0));
    for (const id of ids) room.leave(id);
    expect(h.registry.size).toBe(0);
    expect(h.clock.waiting).toBe(0);
  });
});
