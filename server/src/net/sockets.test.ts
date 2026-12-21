import { ROOM_TIMINGS } from "@sidechick/shared";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AVATAR, NAMES, profile } from "../rooms/testing.js";
import { TestServer, type Phone } from "./testing.js";

let server: TestServer;
beforeEach(async () => {
  server = await TestServer.open();
});
afterEach(() => server.close());

async function roomOf(count: number): Promise<Phone[]> {
  const host = await server.phone();
  const { code } = await host.sit("room:create", profile("Ann"));
  const phones = [host];
  for (const name of NAMES.slice(1, count)) {
    const phone = await server.phone();
    await phone.sit("room:join", { ...profile(name), code });
    phones.push(phone);
  }
  // Everyone has heard about everyone before a test starts counting messages.
  for (const phone of phones) await phone.until((v) => v.players.length === count);
  return phones;
}

const refused = (error: string) => ({ ok: false, error });

describe("rooms over a real socket", () => {
  test("can be created, checked and joined", async () => {
    const [host, guest] = (await roomOf(2)) as [Phone, Phone];
    const code = host.seat!.code;
    const stranger = await server.phone();
    expect(await stranger.ask("room:check", { code: code.toLowerCase() })).toEqual({ ok: true, data: null });
    expect(await stranger.ask("room:check", { code: "ZZZZ" })).toEqual(refused("room_not_found"));
    await host.until((v) => v.players.length === 2);
    expect(guest.view.hostId).toBe(host.seat!.playerId);
  });

  test("report full and in-progress rooms before the name screen", async () => {
    await server.close();
    server = await TestServer.open({ timings: { ...ROOM_TIMINGS, countdown: 100 } });
    const phones = await roomOf(12);
    const host = phones[0]!;
    const stranger = await server.phone();
    const { code } = host.seat!;
    expect(await stranger.ask("room:check", { code })).toEqual(refused("room_full"));
    // The server refuses the seat itself, not only the check before it.
    expect(await stranger.ask("room:join", { ...profile("Zed"), code })).toEqual(refused("room_full"));
    expect(await host.ask("lobby:start", {})).toEqual({ ok: true, data: null });
    await host.until((v) => v.stage === "roleReveal");
    expect(await stranger.ask("room:check", { code })).toEqual(refused("game_in_progress"));
    expect(await stranger.ask("room:join", { ...profile("Zed"), code })).toEqual(refused("game_in_progress"));
  });

  test("a join stops the countdown, and the last person leaving closes the room", async () => {
    const phones = await roomOf(6);
    const host = phones[0]!;
    const { code } = host.seat!;
    await host.act("lobby:start", {});
    await host.until((v) => v.stage === "countdown");
    const late = await server.phone();
    await late.sit("room:join", { ...profile("Zed"), code });
    expect(late.view).toMatchObject({ stage: "lobby", countdownStopped: "joined" });
    await host.until((v) => v.countdownStopped === "joined");
    for (const phone of [...phones, late]) await phone.act("room:leave", {});
    expect(await host.ask("room:check", { code })).toEqual(refused("room_not_found"));
    expect([...phones, late].flatMap((phone) => phone.problems)).toEqual([]);
  });

  test("a refused creator leaves no empty room behind", async () => {
    const phone = await server.phone();
    expect(await phone.ask("room:create", { name: " ", avatar: AVATAR })).toEqual(refused("invalid_name"));
    expect(server.sockets.registry.size).toBe(0);
  });

  test("one connection holds one seat at a time", async () => {
    const [host] = (await roomOf(1)) as [Phone];
    expect(await host.ask("room:create", profile("Two"))).toEqual(refused("already_in_room"));
    expect(await host.ask("room:leave", {})).toEqual({ ok: true, data: null });
    expect(await host.ask("room:leave", {})).toEqual(refused("not_in_room"));
    expect((await host.ask("room:create", profile("Two"))).ok).toBe(true);
  });

  test("the newest connection wins, and the old one is told why", async () => {
    const [host, guest] = (await roomOf(2)) as [Phone, Phone];
    const again = await server.phone();
    await again.rejoin(guest.seat!);
    await vi.waitFor(() => expect(guest.closed).toEqual(["replaced"]));
    await vi.waitFor(() => expect(guest.socket.connected).toBe(false));
    expect(again.view.players.map((p) => p.connected)).toEqual([true, true]);
    expect(host.view.players.map((p) => p.connected)).toEqual([true, true]);
  });

  test("a public player ID is no way into a seat", async () => {
    const [host, guest] = (await roomOf(2)) as [Phone, Phone];
    const thief = await server.phone();
    const { code, playerId } = host.seat!;
    expect(guest.view.players[0]?.id).toBe(playerId);
    expect(await thief.ask("room:rejoin", { code, token: playerId })).toEqual(refused("invalid_token"));
    expect(thief.views).toEqual([]);
  });
});

describe("bad messages", () => {
  test.each<[string, string, unknown[]]>([
    ["no payload", "room:create", []],
    ["null", "room:create", [null]],
    ["text", "room:join", ["hello"]],
    ["a missing avatar", "room:create", [{ name: "Ann" }]],
    ["an avatar color that does not exist", "room:create", [{ name: "Ann", avatar: { ...AVATAR, color: 10 } }]],
    ["a hair style that does not exist", "room:create", [{ name: "Ann", avatar: { ...AVATAR, hair: 10 } }]],
    ["a backdrop that does not exist", "room:create", [{ name: "Ann", avatar: { ...AVATAR, backdrop: 8 } }]],
    ["eyes that do not exist", "room:create", [{ name: "Ann", avatar: { ...AVATAR, eyes: 7 } }]],
    ["a mouth that does not exist", "room:create", [{ name: "Ann", avatar: { ...AVATAR, mouth: 7 } }]],
    ["a face detail that does not exist", "room:create", [{ name: "Ann", avatar: { ...AVATAR, details: 9 } }]],
    ["a negative choice", "room:create", [{ name: "Ann", avatar: { ...AVATAR, details: -1 } }]],
    ["the old avatar format", "room:create", [{ name: "Ann", avatar: { color: 0, hair: 0, eyes: 0, mouth: 0, facialHair: 0 } }]],
    ["a fractional choice", "room:create", [{ name: "Ann", avatar: { ...AVATAR, eyes: 1.5 } }]],
    ["a name that is not text", "room:create", [{ name: 7, avatar: AVATAR }]],
    ["an unknown field", "room:create", [{ name: "Ann", avatar: AVATAR, admin: true }]],
    ["an unknown card", "game:send", [{ to: "x", card: { kind: "gift" } }]],
    ["an unknown activity", "game:send", [{ to: "x", card: { kind: "activity", activity: "chess" } }]],
    ["an answer that is not true or false", "game:answer", [{ from: "x", accept: "false" }]],
    ["a ready that is not true or false", "game:ready", [{ ready: 1 }]],
  ])("%s is refused", async (_label, name, args) => {
    const phone = await server.phone();
    expect(await phone.askRaw(name, ...args)).toEqual(refused("invalid_message"));
  });

  test("the last option of every avatar part is accepted", async () => {
    const phone = await server.phone();
    const avatar = { color: 9, backdrop: 7, hair: 9, eyes: 6, mouth: 6, details: 8 };
    const seat = await phone.sit("room:create", { name: "Ann", avatar });
    expect(seat.code).toHaveLength(4);
    expect(phone.view.players[0]?.avatar).toEqual(avatar);
  });

  test("do not disturb the room or the sender's seat", async () => {
    const [host, guest] = (await roomOf(2)) as [Phone, Phone];
    const before = host.views.length;
    for (const junk of [undefined, 0, [], { to: { $ne: 1 } }, "x".repeat(5000)]) {
      await guest.askRaw("game:send", junk);
    }
    // No reply function at all, and a message name that does not exist.
    (guest.socket as never as { emit(...args: unknown[]): void }).emit("game:send", null);
    (guest.socket as never as { emit(...args: unknown[]): void }).emit("admin:everything", {});
    expect(await guest.ask("game:ready", { ready: true })).toEqual(refused("wrong_phase"));
    expect(host.views.length).toBe(before);
    expect(guest.socket.connected).toBe(true);
  });

  test("actions without a seat, or by someone who is not host, are refused", async () => {
    const stranger = await server.phone();
    expect(await stranger.ask("lobby:start", {})).toEqual(refused("not_in_room"));
    const phones = await roomOf(6);
    expect(await phones[3]!.ask("lobby:start", {})).toEqual(refused("host_only"));
  });

  test("an error inside the server is reported, not fatal", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const [host] = (await roomOf(1)) as [Phone];
    vi.spyOn(server.sockets.registry, "find").mockImplementationOnce(() => {
      throw new Error("boom");
    });
    const stranger = await server.phone();
    expect(await stranger.ask("room:check", { code: "AAAA" })).toEqual(refused("server_error"));
    expect((await stranger.ask("room:check", { code: host.seat!.code })).ok).toBe(true);
    quiet.mockRestore();
  });
});
