// Test helpers only. Excluded from the build.

import { ROOM_TIMINGS, type Avatar, type PlayerId, type Profile, type RoomView, type Seat, type SeatClosedReason, type Stage } from "@sidechick/shared";
import { createRng } from "../engine/rng.js";
import { auditView } from "./audit.testing.js";
import { RoomRegistry } from "./registry.js";
import type { Room, RoomDeps } from "./room.js";
import { TestClock } from "./testClock.js";

export const AVATAR: Avatar = { color: 0, backdrop: 5, hair: 1, eyes: 2, mouth: 3, details: 4 };
export const profile = (name: string): Profile => ({ name, avatar: AVATAR });
export const NAMES = ["Ann", "Bo", "Cat", "Dan", "Eve", "Fay", "Gus", "Hal", "Ivy", "Jon", "Kim", "Leo", "Mia", "Ned", "Oz"];

/** Rooms with no network: time is manual and every emitted message is kept. */
export class Harness {
  clock = new TestClock();
  received = new Map<PlayerId, RoomView[]>();
  closed: { playerId: PlayerId; reason: SeatClosedReason }[] = [];
  registry: RoomRegistry;
  /** Game log lines, kept instead of printed. */
  logged: string[] = [];

  constructor(options: Partial<RoomDeps> = {}) {
    const rng = createRng(7);
    let next = 1;
    this.registry = new RoomRegistry({
      clock: this.clock,
      timings: ROOM_TIMINGS,
      random: rng.next,
      newId: () => `id${next++}`,
      newToken: () => `secret-token-${next++}`,
      botsEnabled: false,
      log: (line) => void this.logged.push(line),
      emit: {
        state: (playerId, view) => {
          // Every message in every room test is checked for leaks.
          const problems = auditView(view);
          if (view.playerId !== playerId) problems.push("sent to the wrong player");
          if (JSON.stringify(view).includes("secret-token")) problems.push("contains a token");
          if (problems.length > 0) throw new Error(`Leak: ${problems.join("; ")}`);
          this.received.set(playerId, [...(this.received.get(playerId) ?? []), view]);
        },
        seatClosed: (playerId, reason) => void this.closed.push({ playerId, reason }),
      },
      ...options,
    });
  }

  /** The newest message this player received. */
  view(playerId: PlayerId): RoomView {
    const view = this.received.get(playerId)?.at(-1);
    if (!view) throw new Error(`${playerId} has received nothing`);
    return view;
  }

  count(playerId: PlayerId): number {
    return this.received.get(playerId)?.length ?? 0;
  }

  /** A room with this many connected people. The first one is the host. */
  lobby(people: number): { room: Room; seats: Seat[]; ids: PlayerId[] } {
    const room = this.registry.create();
    const seats = NAMES.slice(0, people).map((name) => this.enter(room, name));
    return { room, seats, ids: seats.map((seat) => seat.playerId) };
  }

  /** A countdown to a game with this many connected people. */
  game(people = 6): { room: Room; seats: Seat[]; ids: PlayerId[] } {
    const lobby = this.lobby(people);
    const error = lobby.room.start(at(lobby.ids, 0));
    if (error) throw new Error(`Could not start: ${error}`);
    return lobby;
  }

  /** Lets time run until `watcher` is told that this stage has started. */
  until(watcher: PlayerId, stage: Stage): void {
    while (this.view(watcher).stage !== stage) this.clock.runNext();
  }

  enter(room: Room, name: string, token?: string): Seat {
    const result = room.join(profile(name), token);
    if ("error" in result) throw new Error(`${name} could not join: ${result.error}`);
    room.connect(result.seat.playerId);
    return result.seat;
  }
}

/** The error from join or rejoin, or null if it worked. */
export const errorOf = (result: { seat: Seat } | { error: string }): string | null =>
  "error" in result ? result.error : null;

export function at<T>(items: readonly T[], index: number): T {
  const item = items.at(index);
  if (item === undefined) throw new Error(`Nothing at ${index}`);
  return item;
}
