// Every open room, by code.

import { ROOM_CONFIG } from "@sidechick/shared";
import { Room, type RoomDeps } from "./room.js";

export class RoomRegistry {
  #rooms = new Map<string, Room>();

  constructor(private readonly deps: Omit<RoomDeps, "onClosed">) {}

  get size(): number {
    return this.#rooms.size;
  }

  create(): Room {
    let code = this.#randomCode();
    while (this.#rooms.has(code)) code = this.#randomCode();
    const room = new Room(code, { ...this.deps, onClosed: () => this.#rooms.delete(code) });
    this.#rooms.set(code, room);
    return room;
  }

  /** Codes are case-insensitive. */
  find(code: string): Room | undefined {
    return this.#rooms.get(code.trim().toUpperCase());
  }

  /** Closes one room now, for a creator who could not take their seat. */
  discard(room: Room): void {
    room.close();
    this.#rooms.delete(room.code);
  }

  closeAll(): void {
    for (const room of this.#rooms.values()) room.close();
    this.#rooms.clear();
  }

  #randomCode(): string {
    const { alphabet, length } = ROOM_CONFIG.code;
    return Array.from(
      { length },
      () => alphabet[Math.floor(this.deps.random() * alphabet.length)],
    ).join("");
  }
}
