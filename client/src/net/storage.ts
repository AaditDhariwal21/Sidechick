// What this phone remembers between visits: the player's name and avatar, and
// the private token of their seat. The token is never shown or logged.
//
// Storage can be missing (private browsing, blocked cookies) or hold anything
// at all, so every read is checked and every failure falls back to memory.

import {
  AVATAR_OPTIONS,
  ROOM_CONFIG,
  type Avatar,
  type Profile,
} from "@sidechick/shared";

/** The seat in a room. `active`: try to get back to it when the page opens. */
export interface SavedSeat {
  code: string;
  token: string;
  active: boolean;
}

/** The parts of localStorage this file uses, so tests can pass their own. */
export type KeyValue = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function memory(): KeyValue {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

/** localStorage if it works, or a stand-in that forgets on reload. */
function deviceStorage(): KeyValue {
  try {
    const store = window.localStorage;
    const probe = "sidechick:probe";
    store.setItem(probe, probe);
    store.removeItem(probe);
    return store;
  } catch {
    return memory();
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Facial hair, from before face details (none, moustache, full beard, goatee,
 * stubble), as the matching face detail. A goatee has no match: it goes.
 */
const FROM_FACIAL_HAIR = [0, 3, 2, 0, 1] as const;

/**
 * A saved avatar, always as one that can be drawn. Each part that is missing
 * or not a valid choice becomes the first option. One saved before backdrops
 * were chosen gets a random backdrop, and its facial hair becomes the matching
 * face detail. Extra parts are dropped.
 */
export function readAvatar(value: unknown, random = Math.random): Avatar {
  const saved = isRecord(value) ? value : {};
  const valid = (part: keyof Avatar, choice: unknown): choice is number =>
    Number.isInteger(choice) &&
    (choice as number) >= 0 &&
    (choice as number) < AVATAR_OPTIONS[part];
  const read = (part: keyof Avatar) => {
    const choice = saved[part];
    return valid(part, choice) ? choice : 0;
  };
  const old = saved.facialHair;
  const details = valid("details", saved.details)
    ? saved.details
    : Number.isInteger(old)
      ? (FROM_FACIAL_HAIR[old as number] ?? 0)
      : 0;
  return {
    color: read("color"),
    backdrop:
      "backdrop" in saved
        ? read("backdrop")
        : Math.floor(random() * AVATAR_OPTIONS.backdrop),
    hair: read("hair"),
    eyes: read("eyes"),
    mouth: read("mouth"),
    details,
  };
}

function readProfile(value: unknown): Profile | null {
  if (!isRecord(value) || typeof value.name !== "string") return null;
  const name = value.name.slice(0, ROOM_CONFIG.nameMaxLength * 2);
  return { name, avatar: readAvatar(value.avatar) };
}

function readSeat(value: unknown): SavedSeat | null {
  if (!isRecord(value)) return null;
  const { code, token, active } = value;
  if (typeof code !== "string" || typeof token !== "string") return null;
  if (!/^[A-Z0-9]{4}$/.test(code) || token.length === 0 || token.length > 100)
    return null;
  return { code, token, active: active === true };
}

export interface Memory {
  profile(): Profile | null;
  saveProfile(profile: Profile): void;
  seat(): SavedSeat | null;
  saveSeat(seat: SavedSeat): void;
  /** Stop trying to return to the seat, but keep its token for next time. */
  deactivate(): void;
}

/**
 * The phone's memory. `scope` keeps several players apart in one browser, for
 * testing with a tab per player.
 */
export function createMemory(
  store: KeyValue = deviceStorage(),
  scope = "",
): Memory {
  const key = (name: string) => `sidechick:${name}${scope && `:${scope}`}`;
  const read = <T>(name: string, check: (value: unknown) => T | null) => {
    try {
      const raw = store.getItem(key(name));
      if (raw === null) return null;
      const value = check(JSON.parse(raw));
      // Something unreadable: forget it rather than trip over it every time.
      if (value === null) store.removeItem(key(name));
      return value;
    } catch {
      try {
        store.removeItem(key(name));
      } catch {
        // Nothing more can be done.
      }
      return null;
    }
  };
  const write = (name: string, value: unknown) => {
    try {
      store.setItem(key(name), JSON.stringify(value));
    } catch {
      // Full or blocked: the game still works, it just forgets on reload.
    }
  };
  return {
    profile() {
      const profile = read("profile", readProfile);
      // Kept as read, so a repaired avatar's random backdrop stays the same.
      if (profile) write("profile", profile);
      return profile;
    },
    saveProfile: (profile) => write("profile", profile),
    seat: () => read("seat", readSeat),
    saveSeat: (seat) => write("seat", seat),
    deactivate() {
      const seat = read("seat", readSeat);
      if (seat) write("seat", { ...seat, active: false });
    },
  };
}
