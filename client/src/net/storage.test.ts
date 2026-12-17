import { expect, test } from "vitest";
import { fakeStorage, AVATAR } from "../state/testing";
import { createMemory, readAvatar } from "./storage";

const SEAT = { code: "ABCD", token: "secret-token", active: true };

test("remembers the profile and seat", () => {
  const storage = fakeStorage();
  const memory = createMemory(storage);
  expect(memory.profile()).toBeNull();
  expect(memory.seat()).toBeNull();

  memory.saveProfile({ name: "Ana", avatar: AVATAR });
  memory.saveSeat(SEAT);

  const again = createMemory(storage);
  expect(again.profile()).toEqual({ name: "Ana", avatar: AVATAR });
  expect(again.seat()).toEqual(SEAT);
});

test("deactivating keeps the token, so the room can recognise the player", () => {
  const memory = createMemory(fakeStorage());
  memory.saveSeat(SEAT);
  memory.deactivate();
  expect(memory.seat()).toEqual({ ...SEAT, active: false });
});

test("corrupted values are forgotten, not tripped over", () => {
  const storage = fakeStorage({
    "sidechick:profile": "{not json",
    "sidechick:seat": JSON.stringify({ code: "abc!", token: "x" }),
  });
  const memory = createMemory(storage);
  expect(memory.profile()).toBeNull();
  expect(memory.seat()).toBeNull();
  expect(storage.data.size).toBe(0);
});

test("an avatar is read only when every part is a valid choice", () => {
  expect(readAvatar(AVATAR)).toEqual(AVATAR);
  expect(readAvatar({ ...AVATAR, hair: 99 })).toBeNull();
  expect(readAvatar({ ...AVATAR, eyes: -1 })).toBeNull();
  expect(readAvatar({ ...AVATAR, mouth: 1.5 })).toBeNull();
  expect(readAvatar({ ...AVATAR, color: "1" })).toBeNull();
  expect(readAvatar({ color: 1 })).toBeNull();
  expect(readAvatar(null)).toBeNull();
  expect(readAvatar([1, 2, 3])).toBeNull();
  // Extra parts are dropped.
  expect(readAvatar({ ...AVATAR, hat: 3 })).toEqual(AVATAR);
});

test("a profile with a broken avatar is forgotten", () => {
  const memory = createMemory(
    fakeStorage({
      "sidechick:profile": JSON.stringify({ name: "Ana", avatar: { hair: 1 } }),
    }),
  );
  expect(memory.profile()).toBeNull();
});

test("missing storage falls back to forgetting on reload", () => {
  const broken = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
    removeItem: () => {
      throw new Error("blocked");
    },
  };
  const memory = createMemory(broken);
  expect(() => memory.saveSeat(SEAT)).not.toThrow();
  expect(memory.seat()).toBeNull();
  expect(() => memory.deactivate()).not.toThrow();
});

test("each test player in one browser has their own memory", () => {
  const storage = fakeStorage();
  const one = createMemory(storage, "1");
  const two = createMemory(storage, "2");
  one.saveSeat(SEAT);
  expect(two.seat()).toBeNull();
  expect(createMemory(storage).seat()).toBeNull();
  expect(createMemory(storage, "1").seat()).toEqual(SEAT);
});
