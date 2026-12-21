import { ACTIVITIES, type Activity, type Role } from "@sidechick/shared";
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
import { ActivityCard } from "../ui/Card";
import { RolePanel } from "../ui/RolePanel";
import { activityName } from "../ui/roles";
import { Game } from "./game/Game";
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
const clues = () => [...document.querySelectorAll<HTMLElement>("[data-clue]")];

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
  expect(text()).toContain("2 hearts to break");
});

test("every role gets the same layout and light", () => {
  const shapes = (["committed", "sidechick", "heartbreaker"] as const).map(
    (role) => {
      const { container, unmount } = reveal(role);
      // The Committed cards are part of the picture in the middle, which may
      // differ by role. Nothing around them does.
      clues().forEach((el) => el.remove());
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

test.each(ACTIVITIES)("both favorites are the real cards, each with its label: %s", (own) => {
  // Another activity for the partner, so mixing the two up would show.
  const partner = ACTIVITIES[(ACTIVITIES.indexOf(own) + 1) % ACTIVITIES.length]!;
  // The card as it is in the hand.
  const real = (activity: Activity) => {
    const { container, unmount } = render(<ActivityCard activity={activity} />);
    const html = container.innerHTML;
    unmount();
    return html;
  };
  const cards = [real(own), real(partner)];

  const game = sampleGame("committed");
  game.self.favorites = { own, partner };
  const now = Date.now();
  const screens = {
    reveal: (
      <RoleReveal
        view={sampleView({
          stage: "roleReveal",
          serverNow: now,
          timing: { startedAt: now - 3000, endsAt: now + 7000, flipEndsAt: null },
          game,
        })}
      />
    ),
    panel: <RolePanel game={game} onClose={() => {}} />,
  };
  for (const screenOf of Object.values(screens)) {
    withGame(screenOf);
    // Yours first, then your partner's, and no other cards.
    expect(clues().map((el) => el.dataset.clue)).toEqual(["own", "partner"]);
    expect(clues().map((el) => el.innerHTML)).toEqual(cards);
    expect(document.querySelectorAll(".ticket-card")).toHaveLength(2);
    // Each has its own label under it, and nothing says it twice.
    expect(
      clues().map((el) => el.parentElement!.querySelector(":scope > figcaption")!.textContent),
    ).toEqual([
      `You like ${activityName(own)}`,
      `Your partner likes ${activityName(partner)}`,
    ]);
    expect(text().match(/You like/g)).toHaveLength(1);
    expect(text().match(/Your partner likes/g)).toHaveLength(1);
    cleanup();
  }
});

test.each(["sidechick", "heartbreaker"] as const)("no favorites for a %s", (role) => {
  reveal(role);
  expect(clues()).toEqual([]);
  expect(document.querySelector(".ticket-card")).toBeNull();
  expect(text()).not.toMatch(/You like|partner likes/);
  cleanup();
  withGame(<RolePanel game={sampleGame(role)} onClose={() => {}} />);
  expect(clues()).toEqual([]);
  expect(document.querySelector(".ticket-card")).toBeNull();
  expect(text()).not.toMatch(/You like|partner likes/);
});

test("the role icon opens the role panel; Escape and a tap outside close it", () => {
  const game = sampleGame("heartbreaker", 1);
  withGame(<Game view={sampleView({ stage: "send", game })} />);
  // Closed by default.
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(text()).not.toContain("Heartbreaker");

  const icon = screen.getByRole("button", { name: "Your role" });
  fireEvent.click(icon);
  const dialog = screen.getByRole("dialog");
  expect(dialog.textContent).toContain("Heartbreaker");
  expect(dialog.textContent).toContain("Hearts broken: 1/2");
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
    <Game
      view={sampleView({ stage: "send", game: sampleGame("committed", 1) })}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Your role" }));
  const dialog = screen.getByRole("dialog");
  expect(dialog.textContent).toContain("You like Food");
  expect(dialog.textContent).not.toContain("Hearts broken");
});
