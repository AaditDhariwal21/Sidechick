import { expect, test } from "vitest";
import { createMemory, type Memory } from "../net/storage";
import { errorMessage, SEAT_CLOSED } from "./messages";
import { cleanCode, createSession } from "./session";
import { createGameStore } from "./store";
import {
  AVATAR,
  fakeStorage,
  fakeWire,
  sampleView,
  type FakeWire,
} from "./testing";

const PROFILE = { name: "Ana", avatar: AVATAR };
const SEAT = { code: "ABCD", token: "tok-1", playerId: "p1" };

function setup(prepare?: (memory: Memory) => void, now = () => 50_000) {
  const wire = fakeWire();
  const store = createGameStore();
  const memory = createMemory(fakeStorage());
  prepare?.(memory);
  const session = createSession(wire, store, memory, now);
  session.start();
  return { wire, store, memory, session };
}

/** Lets the session's promise chains finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function connect(wire: FakeWire) {
  wire.events!.connect();
  return settle();
}

test("the store starts at home, connecting", () => {
  const state = createGameStore().getState();
  expect(state).toMatchObject({
    link: "connecting",
    view: null,
    offset: 0,
    local: { screen: "home" },
    notice: null,
  });
});

test("cleanCode accepts any case and spaces, and only room-code letters", () => {
  expect(cleanCode("abcd")).toBe("ABCD");
  expect(cleanCode(" ab cd ")).toBe("ABCD");
  expect(cleanCode("abc")).toBeNull();
  expect(cleanCode("abcde")).toBeNull();
  // O, I, 0 and 1 are never in a room code.
  expect(cleanCode("ABC0")).toBeNull();
  expect(cleanCode("ABCO")).toBeNull();
  expect(cleanCode("AB-D")).toBeNull();
});

test("a server view sets the screen and the clock correction", () => {
  const { wire, store } = setup(undefined, () => 40_000);
  wire.events!.state(sampleView({ serverNow: 100_000 }));
  expect(store.getState().view?.code).toBe("ABCD");
  expect(store.getState().offset).toBe(60_000);
});

test("the link follows the connection", async () => {
  const { wire, store } = setup();
  await connect(wire);
  expect(store.getState().link).toBe("online");
  wire.events!.disconnect();
  expect(store.getState().link).toBe("offline");
});

test("checking a code: bad codes never reach the server", async () => {
  const { wire, store, session } = setup();
  expect(await session.checkCode("ab")).toBe("bad_code");
  expect(wire.asked).toEqual([]);

  wire.answers["room:check"] = { ok: false, error: "room_not_found" };
  expect(await session.checkCode("wxyz")).toBe("room_not_found");
  expect(store.getState().local.screen).toBe("home");

  wire.answers["room:check"] = { ok: true, data: null };
  expect(await session.checkCode("wxyz")).toBeNull();
  expect(wire.asked.at(-1)).toEqual({
    name: "room:check",
    payload: { code: "WXYZ" },
  });
  expect(store.getState().local).toEqual({ screen: "profile", code: "WXYZ" });
});

test("creating a room saves the profile and seat", async () => {
  const { wire, memory, session } = setup();
  wire.answers["room:create"] = { ok: true, data: SEAT };
  expect(await session.createRoom(PROFILE)).toBeNull();
  expect(memory.profile()).toEqual(PROFILE);
  expect(memory.seat()).toEqual({ code: "ABCD", token: "tok-1", active: true });
});

test("joining sends the old token only for the same room", async () => {
  const { wire, session } = setup((memory) =>
    memory.saveSeat({ code: "ABCD", token: "old", active: false }),
  );
  wire.answers["room:join"] = { ok: true, data: SEAT };
  await session.joinRoom("ABCD", PROFILE);
  expect(wire.asked.at(-1)!.payload).toMatchObject({ token: "old" });
  await session.joinRoom("WXYZ", PROFILE);
  expect(wire.asked.at(-1)!.payload).toMatchObject({ token: undefined });
});

test("a failed join reports the error and saves nothing", async () => {
  const { wire, memory, session } = setup();
  wire.answers["room:join"] = { ok: false, error: "duplicate_name" };
  expect(await session.joinRoom("ABCD", PROFILE)).toBe("duplicate_name");
  expect(memory.seat()).toBeNull();
});

test("an active seat is rejoined on every connection", async () => {
  const { wire, store } = setup((memory) =>
    memory.saveSeat({ code: "ABCD", token: "tok-1", active: true }),
  );
  expect(store.getState().local.screen).toBe("returning");
  wire.answers["room:rejoin"] = { ok: true, data: SEAT };
  await connect(wire);
  expect(wire.asked).toEqual([
    { name: "room:rejoin", payload: { code: "ABCD", token: "tok-1" } },
  ]);
  wire.events!.disconnect();
  await connect(wire);
  expect(wire.asked).toHaveLength(2);
});

test("an inactive seat is not rejoined", async () => {
  const { wire, store } = setup((memory) =>
    memory.saveSeat({ code: "ABCD", token: "tok-1", active: false }),
  );
  expect(store.getState().local.screen).toBe("home");
  await connect(wire);
  expect(wire.asked).toEqual([]);
});

test.each([
  ["seat_expired", { screen: "dropped", code: "ABCD" }, null, true],
  ["room_not_found", { screen: "home" }, SEAT_CLOSED.room_closed, false],
  // Away past the end of a round: out of this game, welcome in the next.
  ["out_of_game", { screen: "home" }, errorMessage("out_of_game"), false],
  ["invalid_token", { screen: "home" }, null, false],
] as const)(
  "rejoining fails with %s",
  async (error, local, notice, stillActive) => {
    const { wire, store, memory } = setup((memory) =>
      memory.saveSeat({ code: "ABCD", token: "tok-1", active: true }),
    );
    wire.answers["room:rejoin"] = { ok: false, error };
    await connect(wire);
    expect(store.getState().local).toEqual(local);
    expect(store.getState().notice).toBe(notice);
    expect(memory.seat()?.active).toBe(stillActive);
    // The token is always kept.
    expect(memory.seat()?.token).toBe("tok-1");
  },
);

test("rejoining without a connection waits for the next one", async () => {
  const { wire, store, memory } = setup((memory) =>
    memory.saveSeat({ code: "ABCD", token: "tok-1", active: true }),
  );
  wire.answers["room:rejoin"] = { ok: false, error: "no_connection" };
  await connect(wire);
  expect(store.getState().local.screen).toBe("returning");
  expect(memory.seat()?.active).toBe(true);
});

test("dropped from the lobby: one tap joins again with the saved profile", async () => {
  const { wire, store, session } = setup((memory) => {
    memory.saveProfile(PROFILE);
    memory.saveSeat({ code: "ABCD", token: "tok-1", active: true });
  });
  wire.answers["room:rejoin"] = { ok: false, error: "seat_expired" };
  await connect(wire);
  // Never automatically.
  expect(wire.asked.map((a) => a.name)).toEqual(["room:rejoin"]);

  wire.answers["room:join"] = { ok: true, data: SEAT };
  expect(await session.rejoinLobby()).toBeNull();
  expect(wire.asked.at(-1)).toEqual({
    name: "room:join",
    payload: { code: "ABCD", token: "tok-1", ...PROFILE },
  });
  expect(store.getState().notice).toBeNull();
});

test("dropped, and the name was taken meanwhile: choose another", async () => {
  const { wire, store, session } = setup((memory) => {
    memory.saveProfile(PROFILE);
    memory.saveSeat({ code: "ABCD", token: "tok-1", active: false });
  });
  store.setState({ local: { screen: "dropped", code: "ABCD" } });
  wire.answers["room:join"] = { ok: false, error: "duplicate_name" };
  await session.rejoinLobby();
  expect(store.getState().local).toEqual({
    screen: "profile",
    code: "ABCD",
    error: errorMessage("duplicate_name", { name: "Ana" }),
  });
});

test("dropped, and the game started meanwhile: back home with the reason", async () => {
  const { wire, store, session } = setup((memory) => {
    memory.saveProfile(PROFILE);
    memory.saveSeat({ code: "ABCD", token: "tok-1", active: true });
  });
  store.setState({ local: { screen: "dropped", code: "ABCD" } });
  wire.answers["room:join"] = { ok: false, error: "game_in_progress" };
  await session.rejoinLobby();
  expect(store.getState().local.screen).toBe("home");
  expect(store.getState().notice).toBe(errorMessage("game_in_progress"));
});

test("opened in another tab: this tab stops, and can take the seat back", async () => {
  const { wire, store, session, memory } = setup((memory) =>
    memory.saveSeat({ code: "ABCD", token: "tok-1", active: true }),
  );
  wire.events!.state(sampleView());
  wire.events!.seatClosed("replaced");
  expect(store.getState().view).toBeNull();
  expect(store.getState().local.screen).toBe("elsewhere");
  // Its own reconnection must not take the seat back by itself.
  await connect(wire);
  expect(wire.asked).toEqual([]);
  expect(memory.seat()?.active).toBe(true);

  session.playHere();
  expect(wire.reconnects).toBe(1);
  expect(store.getState().local.screen).toBe("returning");
});

test.each(["out_of_game", "room_closed"] as const)(
  "losing the seat (%s) goes home and says why",
  (reason) => {
    const { wire, store, memory } = setup((memory) =>
      memory.saveSeat({ code: "ABCD", token: "tok-1", active: true }),
    );
    wire.events!.state(sampleView());
    wire.events!.seatClosed(reason);
    expect(store.getState().view).toBeNull();
    expect(store.getState().local.screen).toBe("home");
    expect(store.getState().notice).toBe(SEAT_CLOSED[reason]);
    expect(memory.seat()?.active).toBe(false);
  },
);

test("leaving goes home at once and keeps the token", async () => {
  const { wire, store, memory, session } = setup((memory) =>
    memory.saveSeat({ code: "ABCD", token: "tok-1", active: true }),
  );
  wire.events!.state(sampleView());
  await session.leave();
  expect(store.getState().view).toBeNull();
  expect(store.getState().local.screen).toBe("home");
  expect(wire.asked.at(-1)!.name).toBe("room:leave");
  expect(memory.seat()).toEqual({
    code: "ABCD",
    token: "tok-1",
    active: false,
  });
});

test("the host's buttons send their requests", async () => {
  const { wire, session } = setup();
  wire.answers["lobby:start"] = { ok: false, error: "not_enough_players" };
  expect(await session.startGame()).toBe("not_enough_players");
  expect(await session.addBot()).toBeNull();
  expect(wire.asked.at(-1)).toEqual({
    name: "lobby:addBots",
    payload: { count: 1 },
  });
});
