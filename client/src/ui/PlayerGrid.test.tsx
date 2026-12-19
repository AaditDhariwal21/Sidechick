import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { PlayerGrid, type GridPlayer } from "./PlayerGrid";

afterEach(cleanup);

// jsdom does no layout, so sizes stay 0 and nothing needs to be observed.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const avatar = { color: 0, backdrop: 0, hair: 0, eyes: 0, mouth: 0, details: 0 };
const PLAYERS: GridPlayer[] = ["Meera", "Leo", "Nina"].map((name) => ({
  id: name.toLowerCase(),
  name,
  avatar,
  meter: 20,
  linked: false,
  used: false,
}));

function grid() {
  const onPick = vi.fn();
  const { container } = render(
    <PlayerGrid players={PLAYERS} onPick={onPick} />,
  );
  const scroller = container.querySelector<HTMLElement>("[data-scroller]")!;
  const tile = container.querySelector<HTMLElement>('[data-player="leo"]')!;
  return { onPick, scroller, tile };
}

// A click that a pointer made: detail is the number of clicks.
const tap = (tile: HTMLElement, x: number, y: number) =>
  fireEvent.click(tile, { detail: 1, clientX: x, clientY: y });

test("a tap that stays put picks the player", () => {
  const { onPick, tile } = grid();
  fireEvent.pointerDown(tile, { clientX: 50, clientY: 50 });
  tap(tile, 52, 53);
  expect(onPick).toHaveBeenCalledWith("leo");
});

test("a finger that drags across a player does not pick them", () => {
  const { onPick, tile } = grid();
  fireEvent.pointerDown(tile, { clientX: 50, clientY: 150 });
  tap(tile, 50, 60);
  expect(onPick).not.toHaveBeenCalled();
});

test("a press during which the grid scrolled does not pick anyone", () => {
  const { onPick, scroller, tile } = grid();
  fireEvent.pointerDown(tile, { clientX: 50, clientY: 50 });
  scroller.scrollTop = 120;
  fireEvent.scroll(scroller);
  tap(tile, 50, 50);
  expect(onPick).not.toHaveBeenCalled();
});

test("a tap just after a scroll stops the scroll, and does not pick", () => {
  const { onPick, scroller, tile } = grid();
  fireEvent.scroll(scroller);
  fireEvent.pointerDown(tile, { clientX: 50, clientY: 50 });
  tap(tile, 50, 50);
  expect(onPick).not.toHaveBeenCalled();
});

test("a click with no press before it does not pick", () => {
  const { onPick, tile } = grid();
  tap(tile, 50, 50);
  expect(onPick).not.toHaveBeenCalled();
});

test("Enter or Space on a player picks them", () => {
  const { onPick } = grid();
  // Browsers turn Enter and Space on a button into a click with no pointer.
  fireEvent.click(screen.getByRole("button", { name: /Nina/ }), { detail: 0 });
  expect(onPick).toHaveBeenCalledWith("nina");
});

test("a player who already has your card cannot be picked again", () => {
  const onPick = vi.fn();
  render(
    <PlayerGrid players={[{ ...PLAYERS[0]!, used: true }]} onPick={onPick} />,
  );
  expect(
    screen.getByRole("button", { name: /Meera/ }).hasAttribute("disabled"),
  ).toBe(true);
});

test("a player the picked card cannot go to cannot be picked", () => {
  const onPick = vi.fn();
  render(
    <PlayerGrid
      players={[{ ...PLAYERS[1]!, blocked: true }]}
      onPick={onPick}
    />,
  );
  const leo = screen.getByRole("button", { name: /Leo/ });
  expect(leo.hasAttribute("disabled")).toBe(true);
  fireEvent.pointerDown(leo, { clientX: 50, clientY: 50 });
  fireEvent.click(leo, { detail: 1, clientX: 50, clientY: 50 });
  expect(onPick).not.toHaveBeenCalled();
});
