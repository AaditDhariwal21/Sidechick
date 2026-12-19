import { GAME_CONFIG } from "@sidechick/shared";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import css from "../styles.css?raw";
import { Meter } from "./Meter";
import { Photo } from "./Photo";
import { TextInput } from "./TextInput";
import { Timer } from "./Timer";

afterEach(cleanup);

test("a meter draws both lines where the config puts them, one unbroken fill and its number", () => {
  const { container } = render(<Meter value={50} name="Meera" />);
  const at = (name: string) =>
    container.querySelector<HTMLElement>(`[data-line=${name}]`)?.style.left;
  expect(at("link")).toBe(`${GAME_CONFIG.linkLine}%`);
  expect(at("heartbreak")).toBe(`${GAME_CONFIG.heartbreakLine}%`);
  const fills = container.querySelectorAll<HTMLElement>("[data-fill]");
  expect(fills).toHaveLength(1);
  expect(fills[0]?.style.width).toBe("50%");
  expect(screen.getByRole("meter").textContent).toBe("50");
});

test("a photo shows the name, and the host is marked", () => {
  const avatar = { color: 0, backdrop: 0, hair: 0, eyes: 0, mouth: 0, details: 0 };
  render(<Photo name="Maximiliano!" avatar={avatar} host />);
  expect(screen.getByText("Maximiliano!")).toBeTruthy();
  expect(screen.getByText("Host")).toBeTruthy();
});

test("an input's error is announced and tied to it", () => {
  render(<TextInput label="Your name" error="Try another name." />);
  const input = screen.getByLabelText("Your name");
  expect(input.getAttribute("aria-invalid")).toBe("true");
  expect(input.getAttribute("aria-describedby")).toBe(
    screen.getByRole("alert").id,
  );
});

test.each([
  [150, "2:30"],
  [60, "1:00"],
  [59, "59"],
  [0, "0"],
])("a timer shows %i seconds as %s", (seconds, text) => {
  render(<Timer seconds={seconds} of={150} />);
  expect(screen.getByRole("timer").textContent).toBe(text);
});

describe("text is readable", () => {
  const light = (name: string) => {
    const hex = new RegExp(`--color-${name}: #(\\w{6})`).exec(css)?.[1];
    if (!hex) throw new Error(`No color ${name}`);
    const [r, g, b] = [0, 2, 4].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  test.each([
    ["paper", "night"],
    ["paper", "velvet"],
    ["paper", "velvet-light"],
    ["mist", "night"],
    ["mist", "velvet"],
    ["mist", "velvet-light"],
    ["night", "lipstick"],
    ["night", "marquee"],
    ["night", "frost"],
    ["night", "paper"],
    ["night", "cork"],
  ])("%s on %s has a contrast of at least 4.5", (text, background) => {
    const [a, b] = [light(text), light(background)].sort((x, y) => y - x) as [
      number,
      number,
    ];
    expect((a + 0.05) / (b + 0.05)).toBeGreaterThanOrEqual(4.5);
  });
});

test("every avatar choice the server allows can be drawn and named", async () => {
  const { AVATAR_OPTIONS } = await import("@sidechick/shared");
  const { AVATAR_CHOICES, DRAWN } = await import("./Avatar");
  expect(DRAWN).toEqual(AVATAR_OPTIONS);
  for (const [part, count] of Object.entries(AVATAR_OPTIONS))
    expect(AVATAR_CHOICES[part as keyof typeof AVATAR_CHOICES]).toHaveLength(
      count,
    );
});

describe("an avatar", () => {
  const base = { color: 0, backdrop: 0, hair: 0, eyes: 0, mouth: 0, details: 0 };

  test("draws every option of every part, each one differently", async () => {
    const { AVATAR_OPTIONS } = await import("@sidechick/shared");
    const { Avatar } = await import("./Avatar");
    for (const [part, count] of Object.entries(AVATAR_OPTIONS)) {
      const drawn = new Set<string>();
      for (let i = 0; i < count; i++) {
        const { container, unmount } = render(
          <Avatar look={{ ...base, [part]: i }} />,
        );
        drawn.add(container.innerHTML);
        unmount();
      }
      expect(drawn.size, part).toBe(count);
    }
  });

  test("keeps its backdrop whatever the body color", async () => {
    const { Avatar } = await import("./Avatar");
    const backdrops = [0, 4, 9].map((color) => {
      const { container, unmount } = render(
        <Avatar look={{ ...base, color, backdrop: 3 }} />,
      );
      const fill = container.querySelector("rect")?.getAttribute("fill");
      unmount();
      return fill;
    });
    expect(new Set(backdrops).size).toBe(1);
  });

  test("gets a thicker outline only on a backdrop too like its body", async () => {
    const { AVATAR_OPTIONS } = await import("@sidechick/shared");
    const { Avatar, tooAlike } = await import("./Avatar");
    // Yellow on mustard melts away; yellow on plum stands out.
    expect(tooAlike(1, 6)).toBe(true);
    expect(tooAlike(1, 2)).toBe(false);
    let alike = 0;
    for (let color = 0; color < AVATAR_OPTIONS.color; color++)
      for (let backdrop = 0; backdrop < AVATAR_OPTIONS.backdrop; backdrop++) {
        const look = { ...base, color, backdrop };
        const { container, unmount } = render(<Avatar look={look} />);
        const svg = container.querySelector("svg")!;
        expect(svg.dataset.outline === "thick").toBe(tooAlike(color, backdrop));
        // The player's choices are drawn as chosen.
        expect(svg.querySelector("rect")?.getAttribute("fill")).toBeTruthy();
        if (tooAlike(color, backdrop)) alike++;
        unmount();
      }
    // A few pairs, not most of them.
    expect(alike).toBeGreaterThan(0);
    expect(alike).toBeLessThan(20);
  });
});
