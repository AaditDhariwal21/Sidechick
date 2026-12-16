import { expect, test } from "vitest";
import { GAME_NAME } from "./index.js";

test('GAME_NAME is "Sidechick"', () => {
  expect(GAME_NAME).toBe("Sidechick");
});
