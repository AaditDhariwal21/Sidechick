import type { RevealView, RoomView, Verdict } from "@sidechick/shared";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { GameProvider } from "../../state/context";
import { createSession } from "../../state/session";
import { createGameStore } from "../../state/store";
import { AVATAR, fakeMemory, fakeWire, sampleGame, sampleView } from "../../state/testing";
import { Game } from "./Game";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
vi.stubGlobal("CSS", { escape: (text: string) => text });
afterEach(cleanup);

const PLAYERS = ["Ana", "Ben", "Cy", "Di", "Ed", "Flo"].map((name, i) => ({
  id: `p${i + 1}`,
  name,
  avatar: AVATAR,
  connected: true,
  isBot: false,
}));

function reveal(step: RevealView["step"], verdict: Verdict | null): RevealView {
  return {
    step,
    leftPlayerIds: [],
    roles: { truePairs: [["p1", "p2"], ["p3", "p4"]], sidechicks: ["p5"], heartbreakers: ["p6"] },
    pairChecks: step >= 2 ? [] : null,
    sidechickResults: step >= 3 ? [] : null,
    heartbreakerResults: step >= 4 ? [] : null,
    personal:
      step >= 5
        ? {
            verdict,
            finalMap: {
              meters: [
                { players: ["p1", "p2"], meter: 80 },
                { players: ["p3", "p5"], meter: 50 },
              ],
              links: [["p1", "p2"]],
            },
          }
        : null,
  };
}

function show(step: RevealView["step"], verdict: Verdict | null, over: Partial<RoomView> = {}) {
  const game = sampleGame("committed", 10);
  game.phase = "ended";
  game.reveal = reveal(step, verdict);
  const view = sampleView({ stage: "reveal", game, players: PLAYERS, ...over });
  const wire = fakeWire();
  const store = createGameStore({ view });
  render(
    <GameProvider store={store} session={createSession(wire, store, fakeMemory())}>
      <Game view={view} />
    </GameProvider>,
  );
  return wire;
}

const WON: Verdict = {
  playerId: "p1",
  role: "committed",
  won: true,
  reason: "only_partner",
  partnerId: "p2",
  otherLinks: [],
};

test("after the last step: Win, your role, its objective and why", () => {
  show(5, WON);
  expect(screen.getByText("Win")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Committed" })).toBeTruthy();
  expect(screen.getByText(/Find your true partner/)).toBeTruthy();
  expect(screen.getByText("You were linked only to your true partner Ben.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Play again" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Leave" })).toBeTruthy();
});

test("a loss is stamped Lose", () => {
  show(5, { ...WON, won: false, reason: "never_linked" });
  expect(screen.getByText("Lose")).toBeTruthy();
  expect(screen.queryByText("Win")).toBeNull();
  expect(screen.getByText("You and Ben were never linked.")).toBeTruthy();
});

test("no verdict: no stamp at all", () => {
  show(5, null);
  expect(screen.queryByText("Win")).toBeNull();
  expect(screen.queryByText("Lose")).toBeNull();
});

test("before the last step, the reveal board stays, with no stamp of your own", () => {
  show(4, WON, { hostId: "p1" });
  expect(document.querySelector("[data-section]")?.getAttribute("data-section")).toBe("4");
  expect(screen.getByRole("button", { name: "Next" })).toBeTruthy();
  expect(screen.queryByText("Win")).toBeNull();
  expect(screen.queryByText("You were", { exact: true })).toBeNull();
});

test("the final meters and links open on request", () => {
  show(5, WON);
  fireEvent.click(screen.getByRole("button", { name: "See the final meters and links" }));
  const dialog = screen.getByRole("dialog", { name: "How it ended" });
  // Every link at the end has its thread: only Ana and Ben here.
  expect([...dialog.querySelectorAll("[data-map-link]")].map((l) => l.getAttribute("data-map-link"))).toEqual([
    "p1-p2",
  ]);
  // Each player's final meters, on request.
  fireEvent.click(screen.getByRole("button", { name: "Ana, Committed" }));
  expect(within(dialog).getByRole("meter", { name: "Meter with Ana and Ben" }).getAttribute("aria-valuenow")).toBe("80");
  fireEvent.click(screen.getByRole("button", { name: "Cy, Committed" }));
  expect(within(dialog).getByRole("meter", { name: "Meter with Cy and Ed" }).getAttribute("aria-valuenow")).toBe("50");
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("Play again before the host: waiting for the host", () => {
  show(5, WON, { waitingForHost: true });
  expect(screen.getByText("Waiting for the host to open the lobby…")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Play again" })).toBeNull();
});

test("never a reason code on screen", () => {
  show(5, { ...WON, won: false, reason: "partner_plus_others", otherLinks: ["p3"] });
  expect(document.body.textContent).not.toMatch(/[a-z]+_[a-z]+/);
});
