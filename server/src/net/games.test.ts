// Whole games over real sockets. Every message each phone receives is audited.

import type { Stage } from "@sidechick/shared";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { NAMES, profile } from "../rooms/testing.js";
import { autoplay } from "./script.testing.js";
import { QUICK, TestServer, type Phone } from "./testing.js";

let server: TestServer;
beforeEach(async () => {
  server = await TestServer.open({ timings: QUICK });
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
  return phones;
}

/** Plays from the lobby to everyone's personal screen. */
async function play(phones: Phone[], seed: number): Promise<void> {
  phones.forEach((phone, i) => autoplay(phone, seed + i));
  await phones[0]!.act("lobby:start", {});
  for (const phone of phones) {
    await phone.until((v) => v.game?.reveal?.step === 5, 20_000);
  }
}

function expectClean(phones: Phone[]): void {
  for (const phone of phones) {
    expect(phone.problems).toEqual([]);
    const everything = phone.raw.join("\n");
    for (const { seat } of phones) expect(everything).not.toContain(seat!.token);
    expect(everything).not.toMatch(/rng|beforeResults|"token"/);
  }
}

test("6 phones play all 10 rounds, the reveal, and start again", { timeout: 30_000 }, async () => {
  const phones = await roomOf(6);
  await play(phones, 1);
  expectClean(phones);

  for (const phone of phones) {
    const rounds = new Set(phone.views.flatMap((v) => (v.stage === "send" ? [v.game!.round] : [])));
    expect([...rounds]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const steps = phone.views.flatMap((v) => v.game?.reveal?.step ?? []);
    expect([...new Set(steps)]).toEqual([1, 2, 3, 4, 5]);
    // Everyone ends with the same map, and a verdict of their own.
    expect(phone.view.game?.reveal?.personal?.finalMap).toEqual(
      phones[0]!.view.game?.reveal?.personal?.finalMap,
    );
    expect(phone.view.game?.reveal?.personal?.verdict?.playerId).toBe(phone.seat!.playerId);
  }
  expect(phones[0]!.view.game!.meters.length).toBeGreaterThan(3);

  const [host, guest] = phones as [Phone, Phone];
  await guest.act("room:playAgain", {});
  await guest.until((v) => v.waitingForHost);
  await host.act("room:playAgain", {});
  await guest.until((v) => v.stage === "lobby");
  await phones[2]!.act("room:playAgain", {});
  await host.until((v) => v.stage === "lobby" && v.players.length === 3);
});

test("two rooms play at once without touching each other", { timeout: 30_000 }, async () => {
  const [one, two] = await Promise.all([roomOf(6), roomOf(7)]);
  await Promise.all([play(one, 10), play(two, 20)]);
  expectClean(one);
  expectClean(two);

  const idsOf = (phones: Phone[]) => phones.map((p) => p.seat!.playerId);
  const heard = (phones: Phone[]) => phones.flatMap((p) => p.raw).join("\n");
  for (const id of idsOf(two)) expect(heard(one)).not.toContain(id);
  for (const id of idsOf(one)) expect(heard(two)).not.toContain(id);
  expect(one[0]!.view.players).toHaveLength(6);
  expect(two[0]!.view.players).toHaveLength(7);

  await one[0]!.act("room:leave", {});
  const before = two[1]!.views.length;
  await one[1]!.until((v) => v.hostId !== one[0]!.seat!.playerId);
  expect(two[1]!.views.length).toBe(before);
});

test("a phone can reconnect in every stage and every reveal step", { timeout: 60_000 }, async () => {
  await server.close();
  server = await TestServer.open({
    timings: { ...QUICK, countdown: 400, roleReveal: 400, send: 400, accept: 400, finale: 400 },
  });
  const phones = await roomOf(6);
  const host = phones[0]!;
  let guest = phones[1]!;
  const seat = guest.seat!;

  const reconnect = async (stage: Stage, step = 0) => {
    const here = (v: Phone["view"]) => v.stage === stage && (v.game?.reveal?.step ?? 0) === step;
    await host.until(here, 20_000);
    guest.socket.disconnect();
    await host.until((v) => v.players.some((p) => p.id === seat.playerId && !p.connected));
    guest = await server.phone();
    await guest.rejoin(seat);
    // The very first message is already complete.
    expect(guest.views[0]).toMatchObject({ stage, playerId: seat.playerId });
    expect(guest.views[0]!.game?.reveal?.step ?? 0).toBe(step);
    expect(guest.problems).toEqual([]);
    phones[1] = guest;
  };

  await host.act("lobby:start", {});
  await reconnect("roleReveal");
  for (const stage of ["send", "accept", "discussion"] as const) await reconnect(stage);

  for (const phone of phones) if (phone !== guest) autoplay(phone, 5);
  host.onView = null; // the host is driven by hand from here
  for (let round = 1; round <= 9; round++) {
    await host.until((v) => v.stage === "discussion" && v.game?.round === round, 20_000);
    await Promise.all(phones.map((phone) => phone.ask("game:ready", { ready: true })));
  }
  await reconnect("finale");
  for (const step of [1, 2, 3, 4, 5]) {
    await reconnect("reveal", step);
    if (step < 5) await host.act("reveal:next", { step });
  }
  expect(guest.view.game?.reveal?.personal?.verdict?.playerId).toBe(seat.playerId);
});

test("a game survives its host vanishing, and End game works for the next one", { timeout: 30_000 }, async () => {
  const phones = await roomOf(7);
  const [host, guest] = phones as [Phone, Phone];
  await host.act("lobby:start", {});
  await guest.until((v) => v.stage === "send");
  host.socket.disconnect();
  await guest.until((v) => v.stage === "discussion");
  for (const phone of phones.slice(1)) await phone.act("game:ready", { ready: true });

  const { hostId } = await guest.until((v) => v.hostId !== host.seat!.playerId);
  const next = phones.find((p) => p.seat!.playerId === hostId)!;
  const back = await server.phone();
  const { code, token } = host.seat!;
  expect(await back.ask("room:rejoin", { code, token })).toEqual({ ok: false, error: "out_of_game" });

  await next.act("game:end", {});
  await guest.until((v) => v.stage === "endedEarly");
  expect(guest.view.endedEarly?.leftPlayerIds).toEqual([host.seat!.playerId]);

  await next.act("room:playAgain", {});
  await back.sit("room:join", { ...profile("Ann"), code, token });
  expect(back.view).toMatchObject({ stage: "lobby", hostId: host.seat!.playerId });
  expectClean([...phones, back]);
});

test("bots cannot be added on a normal server", async () => {
  const [host] = (await roomOf(1)) as [Phone];
  expect(host.view.botsAllowed).toBe(false);
  expect(await host.ask("lobby:addBots", { count: 5 })).toEqual({ ok: false, error: "bots_disabled" });
});

test("closing the server leaves nothing connected", async () => {
  const phones = await roomOf(3);
  await server.sockets.close();
  await vi.waitFor(() => expect(phones.map((p) => p.socket.connected)).toEqual([false, false, false]));
  expect(phones.map((p) => p.closed)).toEqual([["room_closed"], ["room_closed"], ["room_closed"]]);
  server = await TestServer.open();
});
