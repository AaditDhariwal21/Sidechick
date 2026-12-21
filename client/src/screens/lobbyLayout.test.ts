import { GAME_CONFIG } from "@sidechick/shared";
import { expect, test } from "vitest";
import { PHOTO_RATIO } from "../ui/layout";
import { LOBBY_GAP, lobbyLayout } from "./lobbyLayout";

const places = GAME_CONFIG.maxPlayers;

test.each([
  // The space the grid gets at 360x640 and 390x844, after the code and buttons.
  [344, 400],
  [374, 600],
])("a full room fits in %ix%i at a readable size", (width, height) => {
  const { columns, tile } = lobbyLayout(width, height, places);
  const rows = Math.ceil(places / columns);
  expect(columns * tile + (columns - 1) * LOBBY_GAP.x).toBeLessThanOrEqual(
    width,
  );
  expect(
    rows * tile * PHOTO_RATIO + (rows - 1) * LOBBY_GAP.y,
  ).toBeLessThanOrEqual(height);
  // Names stay readable on prints this big.
  expect(tile).toBeGreaterThanOrEqual(72);
});

test("prints never grow past their largest size", () => {
  expect(lobbyLayout(3000, 2000, places).tile).toBe(230);
});
