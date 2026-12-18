import { GAME_NAME } from "@sidechick/shared";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { GameProvider } from "./state/context";
import { createSession } from "./state/session";
import { createGameStore, type GameState } from "./state/store";
import { fakeMemory, fakeWire, sampleGame, sampleView } from "./state/testing";

// jsdom does no layout, so sizes stay 0 and nothing needs to be observed.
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

function renderApp(start: Partial<GameState> = {}) {
  const store = createGameStore(start);
  const session = createSession(fakeWire(), store, fakeMemory());
  render(
    <GameProvider store={store} session={session}>
      <App />
    </GameProvider>,
  );
  return store;
}

test("the home screen shows the game name and its three choices", () => {
  renderApp();
  expect(screen.getByRole("heading", { name: GAME_NAME })).toBeTruthy();
  for (const name of ["Create room", "Join room", "How to play"])
    expect(screen.getByRole("button", { name })).toBeTruthy();
});

test("the server's stage decides the screen", () => {
  const store = renderApp({ view: sampleView() });
  expect(screen.getByText("Room code")).toBeTruthy();

  act(() =>
    store.setState({
      view: sampleView({
        stage: "roleReveal",
        timing: { startedAt: 0, endsAt: 1, flipEndsAt: null },
        game: sampleGame("sidechick"),
      }),
    }),
  );
  expect(screen.getByRole("heading", { name: "Sidechick" })).toBeTruthy();

  act(() =>
    store.setState({
      view: sampleView({ stage: "send", game: sampleGame("sidechick", 1) }),
    }),
  );
  // Round 1's send phase.
  expect(screen.getByText("Round 1")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Your role" })).toBeTruthy();
});

test("reconnecting shows over the current screen without hiding it", () => {
  const store = renderApp({ view: sampleView(), link: "online" });
  expect(screen.queryByText(/Reconnecting/)).toBeNull();
  act(() => store.setState({ link: "offline" }));
  expect(screen.getByText(/Reconnecting/)).toBeTruthy();
  expect(screen.getByText("Room code")).toBeTruthy();
});
