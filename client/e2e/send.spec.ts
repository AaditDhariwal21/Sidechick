import { expect, test, type Page } from "@playwright/test";

// A phone: 360 by 640, touch, 12 players and 7 cards.
test.use({
  viewport: { width: 360, height: 640 },
  hasTouch: true,
  isMobile: true,
});

const GAME = "/style.html?screen=game&players=12&hand=5&locked=false";

const grid = (page: Page) => page.locator("ul").locator("..");
const cards = (page: Page) => page.locator("[data-card]");
const sent = (page: Page) => page.locator("[data-player]:disabled");
const scrollTop = (page: Page) =>
  grid(page).evaluate((element) => element.scrollTop);

/** Taps the part of a card that shows in the fan: its left edge. */
async function pickCard(page: Page, key: string) {
  await page
    .locator(`[data-card="${key}"]`)
    .tap({ position: { x: 14, y: 40 } });
  await expect(page.locator(`[data-card="${key}"]`)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
}

async function centre(page: Page, id: string) {
  const box = await page.locator(`[data-player="${id}"]`).boundingBox();
  if (!box) throw new Error(`No player ${id}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.beforeEach(async ({ page }) => {
  await page.goto(GAME);
  await expect(cards(page)).toHaveCount(7);
});

/**
 * A finger put down at (x, y), moved by dy in small steps, then lifted. These
 * are raw touch events, which the browser scrolls with as it would on a phone.
 */
async function swipe(page: Page, x: number, y: number, dy: number) {
  const cdp = await page.context().newCDPSession(page);
  const at = (to: number) => [{ x, y: to }];
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: at(y),
  });
  const steps = Math.max(3, Math.round(Math.abs(dy) / 8));
  for (let i = 1; i <= steps; i++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: at(y + (dy * i) / steps),
    });
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await cdp.detach();
}

test("scrolling with a finger that starts on a player never sends the card", async ({
  page,
}) => {
  await pickCard(page, "food");
  let scrolled = 0;
  for (const [id, dy] of [
    ["dev", -160],
    ["kabir", -120],
    ["leo", 90],
    ["zoe", -150],
  ] as const) {
    const { x, y } = await centre(page, id);
    await swipe(page, x, y, dy);
    await page.waitForTimeout(80);
    scrolled = Math.max(scrolled, await scrollTop(page));
  }
  // A short drag too: a finger that starts to scroll and stops on the same player.
  const { x, y } = await centre(page, "dev");
  await swipe(page, x, y, -24);

  expect(scrolled).toBeGreaterThan(100);
  await expect(sent(page)).toHaveCount(0);
  await expect(cards(page)).toHaveCount(7);
  await expect(page.locator('[data-card="food"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("a mouse drag that starts and ends on a player does not send the card", async ({
  page,
}) => {
  await pickCard(page, "food");
  const { x, y } = await centre(page, "dev");
  await page.mouse.move(x - 30, y);
  await page.mouse.down();
  await page.mouse.move(x + 30, y, { steps: 6 });
  await page.mouse.up();
  await expect(sent(page)).toHaveCount(0);
  await expect(cards(page)).toHaveCount(7);
});

test("a real tap sends the card, and the scroll position stays", async ({
  page,
}) => {
  await grid(page).evaluate((element) => element.scrollTo(0, 150));
  // Let the scroll settle, as a finger would.
  await page.waitForTimeout(400);
  const before = await scrollTop(page);
  await pickCard(page, "movies");
  expect(await scrollTop(page)).toBe(before);

  const id = await page
    .locator("[data-player]")
    .filter({ visible: true })
    .nth(4)
    .getAttribute("data-player");
  const target = page.locator(`[data-player="${id}"]`);
  await target.tap();
  await expect(target).toBeDisabled();
  await expect(cards(page)).toHaveCount(6);
  await expect(page.locator('[data-card="movies"]')).toHaveCount(0);
  await expect(page.locator("[aria-pressed=true][data-card]")).toHaveCount(0);
  expect(await scrollTop(page)).toBe(before);
});

test("a player sent a card shows its small picture on their photo, clear while they are greyed out", async ({
  page,
}) => {
  // Three links, so some photos have a thread's pin.
  await page.goto(`${GAME}&links=3`);
  await expect(cards(page)).toHaveCount(7);
  const keys = await cards(page).evaluateAll((all) =>
    all
      .map((c) => c.getAttribute("data-card")!)
      .filter((k) => k !== "proposal" && k !== "breakup"),
  );
  const ids = await page
    .locator("[data-player]")
    .evaluateAll((tiles) => tiles.map((t) => t.getAttribute("data-player")!));
  const pinned = (await page.locator("[data-pin]").first().getAttribute("data-pin"))!;
  const targets = [pinned, ids.find((id) => id !== pinned)!];

  for (const [i, id] of targets.entries()) {
    await pickCard(page, keys[i]!);
    const tile = page.locator(`[data-player="${id}"]`);
    await tile.tap();
    await expect(tile).toBeDisabled();
    const mark = tile.locator("[data-sent-mark]");
    await expect(mark).toBeVisible();
    // The grey fade takes 150 ms.
    await page.waitForTimeout(300);
    const found = await mark.evaluate((m) => {
      const r = (e: Element | null) => e!.getBoundingClientRect();
      const figure = m.closest("figure")!;
      const picture = r(figure.querySelector("svg"));
      const name = r(figure.querySelector("figcaption"));
      const meter = r(figure.querySelector("[data-photo-meter]"));
      const id = figure.closest("[data-player]")!.getAttribute("data-player");
      const pin = document.querySelector(`[data-pin="${id}"]`);
      const own = r(m);
      const hit = (b: DOMRect) =>
        own.left < b.right && b.left < own.right && own.top < b.bottom && b.top < own.bottom;
      return {
        size: own.width,
        inPicture:
          own.left >= picture.left - 2 &&
          own.right <= picture.right + 2 &&
          own.bottom <= picture.bottom + 2,
        // The face is in the middle of the picture.
        clearOfFace: own.left > picture.left + picture.width * 0.62,
        overName: hit(name),
        overMeter: hit(meter),
        overPin: pin ? hit(r(pin)) : false,
        opacity: getComputedStyle(m).opacity,
        print: getComputedStyle(figure.firstElementChild!).opacity,
      };
    });
    expect(found).toMatchObject({
      inPicture: true,
      clearOfFace: true,
      overName: false,
      overMeter: false,
      overPin: false,
      opacity: "1",
      print: "0.4",
    });
    expect(found.size).toBeGreaterThanOrEqual(21);
  }
});

test("tapping empty space puts the card back, and another card switches", async ({
  page,
}) => {
  await pickCard(page, "food");
  await pickCard(page, "travel");
  await expect(page.locator('[data-card="food"]')).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await page.getByText("Now tap a player").tap();
  await expect(page.locator("[aria-pressed=true][data-card]")).toHaveCount(0);
});

test("the keyboard can do it all: Enter selects, Escape puts back, Enter sends", async ({
  page,
}) => {
  await page.locator('[data-card="food"]').focus();
  await page.keyboard.press("Enter");
  await expect(page.locator('[data-card="food"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-card="food"]')).toHaveAttribute(
    "aria-pressed",
    "false",
  );

  await page.keyboard.press(" ");
  await page.locator('[data-player="dev"]').focus();
  await page.keyboard.press("Enter");
  await expect(page.locator('[data-player="dev"]')).toBeDisabled();
  await expect(cards(page)).toHaveCount(6);
});

test("turning or resizing keeps the selected card and the place in the list", async ({
  page,
}) => {
  await pickCard(page, "art");
  await grid(page).evaluate((element) =>
    element.scrollTo(0, (element.scrollHeight - element.clientHeight) / 2),
  );
  await page.waitForTimeout(100);
  await page.setViewportSize({ width: 375, height: 600 });
  await page.waitForTimeout(300);
  await expect(page.locator('[data-card="art"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const share = await grid(page).evaluate(
    (element) =>
      element.scrollTop / (element.scrollHeight - element.clientHeight),
  );
  expect(share).toBeGreaterThan(0.4);
  expect(share).toBeLessThan(0.6);
});

test("locked special cards cannot be picked", async ({ page }) => {
  await page.goto("/style.html?screen=game&players=6&hand=2&locked=true");
  await expect(page.locator('[data-card="proposal"]')).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  // The last card in the fan: nothing covers any of it.
  const locked = page.locator('[data-card="breakup"]');
  await expect(locked).toHaveAttribute("aria-disabled", "true");
  // force: Playwright will not otherwise tap what says it is disabled.
  await locked.tap({ force: true });
  await expect(page.locator("[aria-pressed=true][data-card]")).toHaveCount(0);
});

test("with 7 cards at 360 px, each card shows enough of itself to tap", async ({
  page,
}) => {
  // Measure the fan at rest, not while its cards are still moving into place.
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const where = () =>
          [...document.querySelectorAll("[data-card]")]
            .map((c) => JSON.stringify(c.getBoundingClientRect()))
            .join();
        const before = where();
        await new Promise((done) => setTimeout(done, 250));
        return before === where();
      }),
    )
    .toBe(true);
  // For each card: the widest and the tallest run of points where it is on top.
  const reach = await page.evaluate(() => {
    const strip = document
      .querySelector("[data-card]")!
      .parentElement!.getBoundingClientRect();
    const owner = (x: number, y: number) =>
      document
        .elementFromPoint(x, y)
        ?.closest("[data-card]")
        ?.getAttribute("data-card");
    const wide: Record<string, number> = {};
    const tall: Record<string, number> = {};
    for (let y = strip.top; y < Math.min(strip.bottom, innerHeight); y += 2) {
      let run = 0;
      let last: string | null | undefined = null;
      for (let x = 0; x < innerWidth; x += 1) {
        const key = owner(x, y);
        run = key && key === last ? run + 1 : 1;
        last = key;
        if (key) wide[key] = Math.max(wide[key] ?? 0, run);
      }
    }
    for (let x = 0; x < innerWidth; x += 2) {
      let run = 0;
      let last: string | null | undefined = null;
      for (let y = strip.top; y < Math.min(strip.bottom, innerHeight); y += 1) {
        const key = owner(x, y);
        run = key && key === last ? run + 1 : 1;
        last = key;
        if (key) tall[key] = Math.max(tall[key] ?? 0, run);
      }
    }
    return { wide, tall };
  });
  expect(Object.keys(reach.wide)).toHaveLength(7);
  for (const key of Object.keys(reach.wide)) {
    // At least 36 px across, and about the top half of the card showing.
    expect(reach.wide[key], `${key} wide`).toBeGreaterThanOrEqual(36);
    expect(reach.tall[key], `${key} tall`).toBeGreaterThanOrEqual(44);
  }
});

test("moving focus with the keyboard never scrolls the header or the hand away", async ({
  page,
}) => {
  const header = page.locator("header");
  const before = await header.boundingBox();
  await page.locator('[data-card="food"]').focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("Tab");
  await page.locator('[data-player="tara"]').focus();
  expect(await header.boundingBox()).toEqual(before);
});
