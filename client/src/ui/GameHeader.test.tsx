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

test.each(ROLES)("a %s's icon is always blurred, on small and large screens", (role) => {
  const blurred = iconOf(header(role))!.closest("[data-role-blur]")!;
  // With no condition: whatever the width, there is a blur. How strong it has
  // to be is measured in a browser, in e2e/roleIcon.spec.ts.
  expect(blurred.className).toMatch(/(^| )blur-\[\d+px\]/);
  expect(blurred.className).not.toMatch(/(hover|focus|active)[^ ]*:blur/);
});

test("over every role's icon lies the same heart, so the badge always shows", () => {
  const covers = ROLES.map((role) => {
    const html = header(role).querySelector("[data-role-cover]")!.outerHTML;
    cleanup();
    return html;
  });
  expect(covers[0]).toContain("<path");
  expect(new Set(covers).size).toBe(1);
});

test.each(ROLES)("nothing beside a %s's icon names the role", (role) => {
  const element = header(role);
  const button = element.querySelector("button")!;
  expect(button.getAttribute("aria-label")).toBe("Your role");
  expect(button.textContent).toBe("");
  expect(element.querySelector("[title], title")).toBeNull();
  expect(element.textContent).not.toMatch(/committed|sidechick|heartbreaker/i);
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
