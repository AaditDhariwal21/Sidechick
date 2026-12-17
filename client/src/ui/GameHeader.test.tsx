import type { Role } from "@sidechick/shared";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { GameHeader } from "./GameHeader";

afterEach(cleanup);

const ROLES: Role[] = ["committed", "sidechick", "heartbreaker"];

function header(role: Role): HTMLElement {
  const { container } = render(
    <GameHeader
      round={2}
      prompt="Tap a card to send it"
      seconds={20}
      of={30}
      role={role}
    />,
  );
  return container.querySelector("header")!;
}

const iconOf = (element: HTMLElement) =>
  element.querySelector("[data-role-icon]");

test.each(ROLES)("a %s's header draws only their own role's icon", (role) => {
  const icon = iconOf(header(role));
  expect(icon?.getAttribute("data-role-icon")).toBe(role);
  expect(document.querySelectorAll("[data-role-icon]")).toHaveLength(1);
});

test("nothing else in the header differs by role", () => {
  const rest = ROLES.map((role) => {
    const element = header(role);
    iconOf(element)?.remove();
    const html = element.outerHTML;
    cleanup();
    return html;
  });
  expect(new Set(rest).size).toBe(1);
});

test("each role's icon is its own drawing", () => {
  const drawings = ROLES.map((role) => {
    const html = iconOf(header(role))!.innerHTML;
    cleanup();
    return html;
  });
  expect(new Set(drawings).size).toBe(3);
});
