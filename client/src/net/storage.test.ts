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

test("an avatar keeps every valid part, and an invalid part becomes the first option", () => {
  expect(readAvatar(AVATAR)).toEqual(AVATAR);
  expect(readAvatar({ ...AVATAR, hair: 99 })).toEqual({ ...AVATAR, hair: 0 });
  expect(readAvatar({ ...AVATAR, eyes: -1 })).toEqual({ ...AVATAR, eyes: 0 });
  expect(readAvatar({ ...AVATAR, mouth: 1.5 })).toEqual({ ...AVATAR, mouth: 0 });
  expect(readAvatar({ ...AVATAR, color: "1" })).toEqual({ ...AVATAR, color: 0 });
  expect(readAvatar({ ...AVATAR, backdrop: 8 })).toEqual({ ...AVATAR, backdrop: 0 });
  expect(readAvatar({ ...AVATAR, details: 9 })).toEqual({ ...AVATAR, details: 0 });
  // Nothing usable at all: still a whole avatar, never a blank one.
  const nothing = { color: 0, backdrop: 4, hair: 0, eyes: 0, mouth: 0, details: 0 };
  expect(readAvatar(null, () => 0.5)).toEqual(nothing);
  expect(readAvatar([1, 2, 3], () => 0.5)).toEqual(nothing);
  // Extra parts are dropped.
  expect(readAvatar({ ...AVATAR, hat: 3 })).toEqual(AVATAR);
});

test("an avatar from before backdrops and face details still loads", () => {
  const old = { color: 7, hair: 4, eyes: 4, mouth: 4 };
  const at = (facialHair: unknown) =>
    readAvatar({ ...old, facialHair }, () => 0.99).details;
  // None, moustache, full beard, goatee, stubble.
  expect([0, 1, 2, 3, 4].map(at)).toEqual([0, 3, 2, 0, 1]);
  expect([5, -1, "beard", undefined].map(at)).toEqual([0, 0, 0, 0]);
  // A random backdrop, and every other part as it was.
  expect(readAvatar({ ...old, facialHair: 1 }, () => 0.99)).toEqual({
    ...old,
    backdrop: 7,
    details: 3,
  });
  expect(readAvatar({ ...old, facialHair: 1 }, () => 0).backdrop).toBe(0);
});

test("a saved hairstyle that was removed loads as the closest one left", async () => {
  const { AVATAR_CHOICES } = await import("../ui/Avatar");
  // The buzz cut was 3 and the pigtails 9: their places went to the nearest
  // new style, so an old phone's choice still draws.
  expect(AVATAR_CHOICES.hair[readAvatar({ ...AVATAR, hair: 3 }).hair]).toBe("side part");
  expect(AVATAR_CHOICES.hair[readAvatar({ ...AVATAR, hair: 9 }).hair]).toBe("ponytail");
  expect(AVATAR_CHOICES.hair).not.toContain("buzz cut");
  expect(AVATAR_CHOICES.hair).not.toContain("pigtails");
  expect(AVATAR_CHOICES.hair).toHaveLength(10);
});

test("a saved profile with an old or broken avatar keeps its name, and the repair is kept", () => {
  const storage = fakeStorage({
    "sidechick:profile": JSON.stringify({
      name: "Ana",
      avatar: { color: 2, hair: 1, eyes: 0, mouth: 3, facialHair: 2 },
    }),
  });
  const memory = createMemory(storage);
  const first = memory.profile();
  expect(first).toMatchObject({
    name: "Ana",
    avatar: { color: 2, hair: 1, eyes: 0, mouth: 3, details: 2 },
  });
  // The same random backdrop next time.
  expect(createMemory(storage).profile()).toEqual(first);
  expect(
    createMemory(
      fakeStorage({
        "sidechick:profile": JSON.stringify({ name: "Ana", avatar: { hair: 99 } }),
      }),
    ).profile()?.avatar.hair,
  ).toBe(0);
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

test("Your Notes are kept for the tab only, and anything unreadable in them is dropped", () => {
  const [device, tab] = [fakeStorage(), fakeStorage()];
  const memory = createMemory(device, "", tab);
  const notes = { game: "ABCD:p1", tags: { p2: "partner" as const } };
  memory.saveNotes(notes);
  expect(device.data.size).toBe(0);
  expect(createMemory(device, "", tab).notes()).toEqual(notes);
  memory.clearNotes();
  expect(memory.notes()).toBeNull();

  tab.setItem("sidechick:notes", JSON.stringify({ game: "ABCD:p1", tags: { p2: "best", p3: 4, p4: "sidechick" } }));
  expect(memory.notes()).toEqual({ game: "ABCD:p1", tags: { p4: "sidechick" } });
  tab.setItem("sidechick:notes", "nonsense");
  expect(memory.notes()).toBeNull();
  expect(tab.data.size).toBe(0);
});
