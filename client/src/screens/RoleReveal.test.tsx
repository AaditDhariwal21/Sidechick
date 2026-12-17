import type { Role } from "@sidechick/shared";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { GameProvider } from "../state/context";
import { createSession } from "../state/session";
import { createGameStore } from "../state/store";
import { fakeMemory, fakeWire, sampleGame, sampleView } from "../state/testing";
import { GamePlaceholder } from "./GamePlaceholder";
import { RoleReveal } from "./RoleReveal";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
// Nor CSS.escape, which the threads use to find the prints they tie.
vi.stubGlobal("CSS", { escape: (text: string) => text });

afterEach(cleanup);

function withGame(children: React.ReactNode) {
  const store = createGameStore();
  const session = createSession(fakeWire(), store, fakeMemory());
  return render(
    <GameProvider store={store} session={session}>
      {children}
    </GameProvider>,
  );
}

function reveal(role: Role) {
  const now = Date.now();
  return withGame(
    <RoleReveal
      view={sampleView({
        stage: "roleReveal",
        serverNow: now,
        timing: { startedAt: now - 3000, endsAt: now + 7000, flipEndsAt: null },
        game: sampleGame(role),
      })}
    />,
  );
}

const text = () => document.body.textContent ?? "";

test("Committed: both favorites, and the room's make-up", () => {
  reveal("committed");
  expect(screen.getByRole("heading", { name: "Committed" })).toBeTruthy();
  expect(text()).toContain("You like Food");
  expect(text()).toContain("Your partner likes Travel");
  expect(text()).toContain("4 Committed, 1 Sidechick and 1 Heartbreaker");
});

test("Heartbreaker: the victim target", () => {
  reveal("heartbreaker");
  expect(screen.getByRole("heading", { name: "Heartbreaker" })).toBeTruthy();
  expect(text()).toContain("3 hearts to break");
});

test("every role gets the same layout and light", () => {
  const shapes = (["committed", "sidechick", "heartbreaker"] as const).map(
    (role) => {
      const { container, unmount } = reveal(role);
      // The structure, with the words and the drawings left out.
      const shape = [...container.querySelectorAll("*")]
        .filter((el) => !(el instanceof SVGElement))
        .map((el) => `${el.tagName}.${el.getAttribute("class")}`)
        .join("\n");
      unmount();
      return shape;
    },
  );
  expect(shapes[1]).toBe(shapes[0]);
  expect(shapes[2]).toBe(shapes[0]);
});

test("the role icon opens the role panel; Escape and a tap outside close it", () => {
  const game = sampleGame("heartbreaker", 1);
  withGame(<GamePlaceholder view={sampleView({ stage: "send", game })} />);
  // Closed by default.
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(text()).not.toContain("Heartbreaker");

  const icon = screen.getByRole("button", { name: "Your role" });
  fireEvent.click(icon);
  const dialog = screen.getByRole("dialog");
  expect(dialog.textContent).toContain("Heartbreaker");
  expect(dialog.textContent).toContain("Hearts broken: 1/3");
  // The victim's name, from the game's players.
  expect(dialog.textContent).toContain("Cy");

  act(() => {
    fireEvent.keyDown(window, { key: "Escape" });
  });
  expect(screen.queryByRole("dialog")).toBeNull();

  fireEvent.click(icon);
  // A tap inside keeps it open.
  fireEvent.click(screen.getByRole("dialog"));
  expect(screen.getByRole("dialog")).toBeTruthy();
  fireEvent.click(screen.getByRole("dialog").parentElement!);
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("only Heartbreakers see a victim tracker", () => {
  withGame(
    <GamePlaceholder
      view={sampleView({ stage: "send", game: sampleGame("committed", 1) })}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Your role" }));
  const dialog = screen.getByRole("dialog");
  expect(dialog.textContent).toContain("You like Food");
  expect(dialog.textContent).not.toContain("Hearts broken");
});
