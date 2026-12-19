import { ROOM_TIMINGS as T } from "@sidechick/shared";
import { describe, expect, test } from "vitest";
import { at, errorOf, Harness, profile } from "./testing.js";

const OPEN_CARD = { kind: "activity", activity: "food" } as const;

describe("the order and length of stages", () => {
  test("is countdown, role reveal, then 10 rounds and the finale, on time", () => {
    // Each round starts with its intro, which takes nothing from the send phase.
    const h = new Harness();
    const { ids } = h.game();
    const start = h.clock.now();
    h.until(at(ids, 0), "reveal");

    const seen = (h.received.get(at(ids, 0)) ?? []).filter((v) => v.stage !== "lobby");
    const round = [["intro", 2_500], ["send", 30_000], ["accept", 30_000], ["discussion", 156_000]];
    expect(seen.map((v) => [v.stage, v.timing && v.timing.endsAt - v.timing.startedAt])).toEqual([
      ["countdown", 5_000],
      ["roleReveal", 15_000],
      ...Array.from({ length: 9 }, () => round).flat(),
      ["intro", 2_500],
      ["send", 30_000],
      ["accept", 30_000],
      ["finale", 3_000],
      ["reveal", null],
    ]);
    // 29 phases with deadlines each close half a second late. Intros do not.
    expect(h.clock.now() - start).toBe(
      20_000 + 10 * 2_500 + 9 * 216_000 + 60_000 + 3_000 + 29 * T.grace,
    );
    expect(h.clock.waiting).toBe(0);
  });

  test("every message carries the server's time and the deadline", () => {
    const h = new Harness();
    const { ids } = h.game();
    expect(h.view(at(ids, 3))).toMatchObject({
      stage: "countdown",
      serverNow: h.clock.now(),
      timing: { startedAt: h.clock.now(), endsAt: h.clock.now() + T.countdown, flipEndsAt: null },
    });
  });

  test("the results screen takes the first 6 seconds of the discussion", () => {
    const h = new Harness();
    const { ids } = h.game();
    h.until(at(ids, 0), "discussion");
    const { timing } = h.view(at(ids, 0));
    expect(timing && [timing.flipEndsAt! - timing.startedAt, timing.endsAt - timing.startedAt]).toEqual([
      6_000, 156_000,
    ]);
  });

  test("nobody can join or start again once a game runs", () => {
    const h = new Harness();
    const { room, ids } = h.game();
    h.until(at(ids, 0), "roleReveal");
    expect(room.joinError()).toBe("game_in_progress");
    expect(errorOf(room.join(profile("Late")))).toBe("game_in_progress");
    expect(room.start(at(ids, 0))).toBe("wrong_phase");
  });
});

describe("deadlines", () => {
  const sending = () => {
    const h = new Harness();
    const { room, ids } = h.game();
    h.until(at(ids, 0), "send");
    return { h, room, a: at(ids, 0), b: at(ids, 1) };
  };
  // An unknown target is refused by the engine, which proves the message got there.
  const reaches = "unknown_player";

  test("messages still count up to 500 ms after the displayed end", () => {
    const { h, room, a } = sending();
    h.clock.advance(T.send + T.grace - 1);
    expect(room.send(a, "nobody", OPEN_CARD)).toBe(reaches);
    h.clock.advance(1);
    expect(h.view(a).stage).toBe("accept");
    expect(room.send(a, "nobody", OPEN_CARD)).toBe("wrong_phase");
  });

  test("messages in the wrong phase are refused", () => {
    const { h, room, a, b } = sending();
    expect(room.answer(a, b, true)).toBe("wrong_phase");
    expect(room.setReady(a, true)).toBe("wrong_phase");
    h.until(a, "accept");
    expect(room.setReady(a, true)).toBe("wrong_phase");
    h.until(a, "discussion");
    expect(room.send(a, b, OPEN_CARD)).toBe("wrong_phase");
    expect(room.answer(a, b, true)).toBe("wrong_phase");
  });

  test("cards cannot be sent before round 1 starts", () => {
    const h = new Harness();
    const { room, ids } = h.game();
    expect(room.send(at(ids, 0), at(ids, 1), OPEN_CARD)).toBe("wrong_phase");
    h.until(at(ids, 0), "roleReveal");
    expect(room.send(at(ids, 0), at(ids, 1), OPEN_CARD)).toBe("wrong_phase");
  });

  test("everyone being ready never shortens send or accept", () => {
    const { h, room, a } = sending();
    room.setReady(a, true);
    h.clock.advance(T.send - 1);
    expect(h.view(a).stage).toBe("send");
  });
});

describe('"End discussion"', () => {
  const talking = () => {
    const h = new Harness();
    const game = h.game();
    h.until(at(game.ids, 0), "discussion");
    return { h, ...game, first: at(game.ids, 0), others: game.ids.slice(1) };
  };

  test("counts taps without saying whose", () => {
    const { h, room, first, others } = talking();
    room.setReady(first, true);
    expect(h.view(first).ready).toEqual({ ready: 1, needed: 6, you: true });
    expect(h.view(at(others, 0)).ready).toEqual({ ready: 1, needed: 6, you: false });
  });

  test("ends it once everyone has tapped, and leaves no old timer behind", () => {
    const { h, room, first, ids } = talking();
    for (const id of ids) room.setReady(id, true);
    expect(h.view(first).stage).toBe("intro");
    expect(h.clock.waiting).toBe(1);
    h.clock.advance(T.intro);
    expect(h.view(first).stage).toBe("send");
    expect(h.clock.waiting).toBe(1);
    h.clock.advance(T.send - 1);
    expect(h.view(first).stage).toBe("send");
  });

  test("can be taken back until then", () => {
    const { h, room, first, others } = talking();
    for (const id of others) room.setReady(id, true);
    room.setReady(at(others, 0), false);
    room.setReady(first, true);
    expect(h.view(first)).toMatchObject({ stage: "discussion", ready: { ready: 5, needed: 6 } });
  });

  test("starts again at zero next round", () => {
    const { h, room, first } = talking();
    room.setReady(first, true);
    h.until(first, "send");
    h.until(first, "discussion");
    expect(h.view(first).ready).toEqual({ ready: 0, needed: 6, you: false });
  });

  test("ignores dropped phones, so the last unready one dropping ends it", () => {
    const { h, room, first, others } = talking();
    const last = at(others, 4);
    for (const id of [first, ...others.slice(0, 4)]) room.setReady(id, true);
    expect(h.view(first).stage).toBe("discussion");
    room.disconnect(last);
    expect(h.view(first).stage).toBe("intro");
  });

  test("a phone that returns counts again", () => {
    const { h, room, first, others } = talking();
    room.disconnect(at(others, 0));
    expect(h.view(first).ready?.needed).toBe(5);
    room.connect(at(others, 0));
    expect(h.view(first).ready?.needed).toBe(6);
  });

  test("does not end it when everyone has dropped", () => {
    const { h, room, ids, first } = talking();
    for (const id of ids) room.disconnect(id);
    room.connect(first);
    expect(h.view(first).stage).toBe("discussion");
  });
});

test("closing the room during a game stops its timers", () => {
  const h = new Harness();
  h.game();
  h.registry.closeAll();
  expect(h.clock.waiting).toBe(0);
});

describe("the round intro", () => {
  test("comes before every send phase, round 1 included, and takes no input", () => {
    const h = new Harness();
    const { room, ids } = h.game();
    const [first, second] = ids as [string, string];
    h.until(first, "roleReveal");
    h.until(first, "intro");
    expect(h.view(first)).toMatchObject({ stage: "intro", game: { round: 1 } });
    expect(h.view(first).timing).toMatchObject({ endsAt: h.clock.now() + T.intro });
    expect(room.send(first, second, { kind: "activity", activity: h.view(first).game!.self.hand[0]! })).toBe("wrong_phase");
    expect(room.setReady(first, true)).toBe("wrong_phase");

    // The send phase still gets its full time after it.
    h.clock.advance(T.intro);
    expect(h.view(first)).toMatchObject({ stage: "send", game: { round: 1 } });
    expect(h.view(first).timing).toMatchObject({ endsAt: h.clock.now() + T.send });

    h.until(first, "discussion");
    h.until(first, "intro");
    expect(h.view(first).game?.round).toBe(2);
  });

  test("a phone that returns during it lands in it", () => {
    const h = new Harness();
    const { room, ids, seats } = h.game();
    const [first, second] = ids as [string, string];
    h.until(first, "send");
    h.until(first, "intro");
    room.disconnect(second);
    expect(errorOf(room.rejoin(at(seats, 1).token))).toBeNull();
    room.connect(second);
    expect(h.view(second)).toMatchObject({ stage: "intro", game: { round: 2 } });
  });
});

describe("the results screen", () => {
  test("a phone that returns during it gets the same results window", () => {
    const h = new Harness();
    const { room, ids, seats } = h.game();
    const [first, second] = ids as [string, string];
    h.until(first, "discussion");
    const before = h.view(first).timing!;
    h.clock.advance(T.flip / 2);
    room.disconnect(second);
    expect(errorOf(room.rejoin(at(seats, 1).token))).toBeNull();
    room.connect(second);
    const after = h.view(second);
    expect(after.stage).toBe("discussion");
    expect(after.timing).toEqual(before);
    expect(after.timing!.flipEndsAt).toBeGreaterThan(h.clock.now());
  });
});
