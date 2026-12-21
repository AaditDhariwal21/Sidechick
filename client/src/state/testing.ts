// Stand-ins for tests: a connection that answers what it is told to, and
// sample views. Not used by the app.

import type {
  PlayerView,
  RequestName,
  Role,
  RoomView,
} from "@sidechick/shared";
import type { Answer, Wire, WireEvents } from "../net/connection";
import { createMemory, type KeyValue } from "../net/storage";

export interface FakeWire extends Wire {
  /** Every request made, in order. */
  asked: { name: RequestName; payload: unknown }[];
  /** The next answer to each request. Unset requests get ok with null. */
  answers: Partial<Record<RequestName, Answer<RequestName>>>;
  events: WireEvents | null;
  reconnects: number;
}

export function fakeWire(): FakeWire {
  const wire: FakeWire = {
    asked: [],
    answers: {},
    events: null,
    reconnects: 0,
    ask(name, payload) {
      wire.asked.push({ name, payload });
      const answer = wire.answers[name] ?? { ok: true, data: null };
      return Promise.resolve(answer as never);
    },
    listen(events) {
      wire.events = events;
    },
    reconnect() {
      wire.reconnects++;
    },
  };
  return wire;
}

export function fakeStorage(start: Record<string, string> = {}) {
  const data = new Map(Object.entries(start));
  const store: KeyValue & { data: Map<string, string> } = {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
  return store;
}

export const fakeMemory = (start?: Record<string, string>) =>
  createMemory(fakeStorage(start), "", fakeStorage());

export const AVATAR = { color: 1, backdrop: 1, hair: 2, eyes: 3, mouth: 4, details: 0 };

export function sampleGame(role: Role, round = 0): PlayerView {
  return {
    playerId: "p1",
    round,
    phase: "send",
    composition: { committed: 4, sidechick: 1, heartbreaker: 1 },
    players: ["Ana", "Ben", "Cy", "Di", "Ed", "Flo"].map((name, i) => ({
      id: `p${i + 1}`,
      name,
      active: true,
    })),
    meters: [],
    board: null,
    self: {
      role,
      favorites:
        role === "committed" ? { own: "food", partner: "travel" } : null,
      partnerLeft: false,
      victimProgress:
        role === "heartbreaker" ? { victims: ["p3"], target: 2 } : null,
      links: [],
      hand: [],
      used: { activities: [], targets: [], proposal: false, breakup: false },
    },
    inbox: [],
    history: [],
    reveal: null,
  };
}

export function sampleView(over: Partial<RoomView> = {}): RoomView {
  return {
    code: "ABCD",
    stage: "lobby",
    playerId: "p1",
    hostId: "p1",
    players: ["Ana", "Ben"].map((name, i) => ({
      id: `p${i + 1}`,
      name,
      avatar: AVATAR,
      connected: true,
      isBot: false,
    })),
    serverNow: 1_000_000,
    timing: null,
    sectionStartedAt: null,
    countdownStopped: null,
    ready: null,
    game: null,
    endedEarly: null,
    waitingForHost: false,
    botsAllowed: false,
    ...over,
  };
}
