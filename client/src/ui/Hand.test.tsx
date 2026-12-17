import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Hand, type HandCard } from "./Hand";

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

const CARDS: HandCard[] = [
  { key: "food", card: { kind: "activity", activity: "food" } },
  { key: "movies", card: { kind: "activity", activity: "movies" } },
  { key: "proposal", card: { kind: "proposal" }, locked: true },
];

function hand(selected: string | null = null) {
  const onSelect = vi.fn();
  render(
    <Hand
      cards={CARDS}
      selected={selected}
      onSelect={onSelect}
      card={90}
      height={140}
    />,
  );
  return onSelect;
}

test("tapping a card selects it, and tapping it again puts it back", () => {
  expect(hand()).toHaveBeenCalledTimes(0);
  cleanup();
  const onSelect = hand();
  fireEvent.click(screen.getByRole("button", { name: "food" }));
  expect(onSelect).toHaveBeenLastCalledWith("food");
  cleanup();
  const again = hand("food");
  const food = screen.getByRole("button", { name: "food" });
  expect(food.getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(food);
  expect(again).toHaveBeenLastCalledWith(null);
});

test("tapping another card switches to it", () => {
  const onSelect = hand("food");
  fireEvent.click(screen.getByRole("button", { name: "movies" }));
  expect(onSelect).toHaveBeenLastCalledWith("movies");
});

test("Escape puts the card back", () => {
  const onSelect = hand("food");
  fireEvent.keyDown(window, { key: "Escape" });
  expect(onSelect).toHaveBeenLastCalledWith(null);
});

test("a locked card cannot be selected", () => {
  const onSelect = hand();
  const locked = screen.getByRole("button", { name: /locked/ });
  expect(locked.getAttribute("aria-disabled")).toBe("true");
  fireEvent.click(locked);
  expect(onSelect).not.toHaveBeenCalled();
});
