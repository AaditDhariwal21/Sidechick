import { GAME_NAME } from "@sidechick/shared";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { App } from "./App";

afterEach(cleanup);

test("the placeholder page renders the game name", () => {
  render(<App />);

  expect(screen.getByRole("heading").textContent).toBe(GAME_NAME);
});
