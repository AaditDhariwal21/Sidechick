import { ROOM_TIMINGS as T, type GameStage } from "@sidechick/shared";
import { describe, expect, test } from "vitest";
import { at, errorOf, Harness, profile } from "./testing.js";

function started(people = 7) {
  const h = new Harness();
  const game = h.game(people);
  return { h, ...game, host: at(game.ids, 0), dropper: at(game.ids, 1), other: at(game.ids, 2) };
}

const activeIds = (h: Harness, watcher: string) =>
  h.view(watcher).game?.players.filter((p) => p.active).map((p) => p.id);

describe("a phone that drops during the game", () => {
  test.each<GameStage>(["roleReveal", "send", "accept", "discussion"])(
    "gets its complete view back in %s",
    (stage) => {
      const { h, room, seats, dropper, other } = started();
      h.until(other, stage);
      const before = h.view(dropper);
      room.disconnect(dropper);
      expect(h.view(other).players.find((p) => p.id === dropper)?.connected).toBe(false);

      expect(room.rejoin(at(seats, 1).token)).toEqual({ seat: at(seats, 1) });
      const count = h.count(dropper);
      room.connect(dropper);
      expect(h.count(dropper)).toBe(count + 1);
      expect(h.view(dropper)).toEqual(before);
    },
  );

  test("keeps its seat through send and accept, until the discussion ends", () => {
    const { h, room, seats, dropper, other } = started();
    h.until(other, "send");
    room.disconnect(dropper);
    h.until(other, "discussion");
    expect(activeIds(h, other)).toContain(dropper);
    expect(errorOf(room.rejoin(at(seats, 1).token))).toBeNull();

    h.until(other, "send");
    expect(activeIds(h, other)).not.toContain(dropper);
    expect(errorOf(room.rejoin(at(seats, 1).token))).toBe("out_of_game");
    expect(errorOf(room.join(profile("Bo"), at(seats, 1).token))).toBe("game_in_progress");
  });

  test("is out at once when its drop completes the ready count", () => {
    const { h, room, seats, ids, dropper, other } = started();
    h.until(other, "discussion");
    for (const id of ids) if (id !== dropper) room.setReady(id, true);
    room.disconnect(dropper);
    expect(h.view(other).stage).toBe("intro");
    expect(errorOf(room.rejoin(at(seats, 1).token))).toBe("out_of_game");
  });
});

describe("leaving on purpose", () => {
  test("takes effect immediately, and the game goes on below 6", () => {
    const { h, room, ids, host } = started(6);
    h.until(host, "send");
    for (const id of ids.slice(1, 5)) {
      room.leave(id);
      expect(activeIds(h, host)).not.toContain(id);
    }
    expect(h.view(host).players).toHaveLength(6);
    h.until(host, "finale");
    expect(h.view(host).game?.round).toBe(10);
  });

  test("tells a true partner, and only them", () => {
    const { h, room, ids, host } = started();
    h.until(host, "send");
    const favorites = (id: string) => h.view(id).game?.self.favorites;
    const couple = ids.filter((id) => favorites(id));
    const leaver = at(couple, 0);
    const partner = couple.find(
      (id) => id !== leaver && favorites(id)?.own === favorites(leaver)?.partner && favorites(id)?.partner === favorites(leaver)?.own,
    );
    room.leave(leaver);
    const told = ids.filter((id) => id !== leaver && h.view(id).game?.self.partnerLeft);
    expect(told).toEqual([partner]);
  });

  test("during the countdown returns everyone to the lobby", () => {
    const { h, room, host, other } = started();
    room.leave(other);
    expect(h.view(host).stage).toBe("lobby");
    expect(h.view(host).players.map((p) => p.id)).not.toContain(other);
  });

  test("by the last unready player ends the discussion", () => {
    const { h, room, ids, host, other } = started();
    h.until(host, "discussion");
    for (const id of ids) if (id !== other) room.setReady(id, true);
    room.leave(other);
    expect(h.view(host).stage).toBe("intro");
  });
});

describe("a game nobody is left in", () => {
  test("closes at once when the last player leaves, and the room with it", () => {
    const { h, room, ids } = started(6);
    h.until(at(ids, 0), "accept");
    for (const id of ids) room.leave(id);
    expect(h.registry.find(room.code)).toBeUndefined();
    expect(h.clock.waiting).toBe(0);
  });

  test("stays while someone who dropped can still come back", () => {
    const { h, room, seats, ids, dropper } = started(6);
    h.until(dropper, "send");
    room.disconnect(dropper);
    for (const id of ids) if (id !== dropper) room.leave(id);
    expect(errorOf(room.rejoin(at(seats, 1).token))).toBeNull();
    room.connect(dropper);
    expect(h.view(dropper)).toMatchObject({ stage: "send", hostId: dropper });
  });

  test("closes at the end of the round when everyone has dropped", () => {
    const { h, room, ids } = started(6);
    h.until(at(ids, 0), "send");
    for (const id of ids) room.disconnect(id);
    h.clock.advance(T.send + T.accept + T.flip + T.discussion + 3 * T.grace);
    expect(room.joinError()).toBeNull();
    h.clock.advance(T.emptyRoom);
    expect(h.registry.size).toBe(0);
    expect(h.clock.waiting).toBe(0);
  });
});

describe("the host during a game", () => {
  test("is replaced at once after leaving", () => {
    const { h, room, host, other, ids } = started();
    h.until(other, "send");
    room.leave(host);
    const { hostId } = h.view(other);
    expect(ids.slice(1)).toContain(hostId);
  });

  test("is replaced only at the end of the round after dropping", () => {
    const { h, room, host, other } = started();
    h.until(other, "send");
    room.disconnect(host);
    h.until(other, "discussion");
    expect(h.view(other).hostId).toBe(host);
    h.until(other, "send");
    expect(h.view(other).hostId).not.toBe(host);
    expect(h.view(other).hostId).not.toBeNull();
  });
});

describe("End game", () => {
  test.each<GameStage>(["roleReveal", "send", "accept", "discussion"])(
    "shows everyone the roles and nothing more, from %s",
    (stage) => {
      const { h, room, ids, host, other } = started();
      h.until(host, stage);
      room.leave(other);
      expect(room.endGame(at(ids, 3))).toBe("host_only");
      expect(room.endGame(host)).toBeNull();

      for (const id of ids.filter((i) => i !== other)) {
        const view = h.view(id);
        expect(view).toMatchObject({ stage: "endedEarly", game: null, timing: null });
        expect(view.endedEarly?.leftPlayerIds).toEqual([other]);
        const { truePairs, sidechicks, heartbreakers } = view.endedEarly!.roles;
        expect([...truePairs.flat(), ...sidechicks, ...heartbreakers].sort()).toEqual([...ids].sort());
        expect(JSON.stringify(view)).not.toMatch(/"won"|verdict|victims|meter/);
      }
      expect(h.clock.waiting).toBe(0);
    },
  );

  test("is refused in the lobby, twice, and once round 10 is over", () => {
    const lobby = new Harness().lobby(6);
    expect(lobby.room.endGame(at(lobby.ids, 0))).toBe("wrong_phase");
    const { h, room, host } = started();
    h.until(host, "finale");
    expect(room.endGame(host)).toBe("wrong_phase");
    h.until(host, "reveal");
    expect(room.endGame(host)).toBe("wrong_phase");
  });
});
