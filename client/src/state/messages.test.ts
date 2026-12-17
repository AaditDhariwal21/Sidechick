import { GAME_CONFIG, ROOM_CONFIG } from "@sidechick/shared";
import { expect, test } from "vitest";
import { errorMessage, SEAT_CLOSED, type ErrorCode } from "./messages";

const ROOM_ERRORS: ErrorCode[] = [
  "room_not_found",
  "room_full",
  "game_in_progress",
  "waiting_for_host",
  "out_of_game",
  "seat_expired",
  "duplicate_name",
  "invalid_name",
  "no_connection",
  "timeout",
  "bad_code",
];

test("every error the server or phone can give has a clear message", () => {
  for (const code of ROOM_ERRORS) {
    const text = errorMessage(code);
    expect(text, code).not.toBe(errorMessage("server_error"));
    // Says what to do next, in a sentence.
    expect(text, code).toMatch(/^[A-Z].*\.$/);
    expect(text, code).not.toContain("_");
  }
});

test("messages take their numbers from config", () => {
  expect(errorMessage("room_full")).toContain(String(GAME_CONFIG.maxPlayers));
  expect(errorMessage("invalid_name")).toContain(
    String(ROOM_CONFIG.nameMaxLength),
  );
  expect(errorMessage("bad_code")).toContain(String(ROOM_CONFIG.code.length));
});

test("a taken name is named", () => {
  expect(errorMessage("duplicate_name", { name: " Ana " })).toBe(
    "Someone here is already Ana. Try another name.",
  );
  expect(errorMessage("duplicate_name")).toMatch(/already has that name/);
});

test("an unknown error still says something useful", () => {
  expect(errorMessage("made_up" as ErrorCode)).toBe(
    errorMessage("server_error"),
  );
});

test("losing a seat is explained", () => {
  expect(SEAT_CLOSED.out_of_game).toMatch(/next game started/);
  expect(SEAT_CLOSED.room_closed).toMatch(/room has closed/);
});
