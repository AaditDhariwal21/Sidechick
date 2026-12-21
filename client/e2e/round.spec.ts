import { expect, test, type Page } from "@playwright/test";

// A phone: 360 by 640, touch, 12 players and 7 cards.
test.use({
  viewport: { width: 360, height: 640 },
  hasTouch: true,
  isMobile: true,
});

const game = (query = "") =>
  `/style.html?screen=game&players=12&hand=5&locked=false${query}`;
const KEYS = [
  "clubbing",
  "food",
  "movies",
  "travel",
  "art",
  "proposal",
  "breakup",
];

/** Waits until no card is moving. */
async function settle(page: Page) {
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
}

/**
 * Whether a card's corner picture shows in full, nothing covering any part of
 * it, and where its middle is.
 */
function corner(page: Page, key: string) {
  return page.evaluate((key) => {
    const card = document.querySelector(`[data-card="${key}"]`)!;
    const chip = card.querySelector("[data-index]")!.getBoundingClientRect();
    const points: [number, number][] = [];
    for (const fx of [0.1, 0.5, 0.9])
      for (const fy of [0.1, 0.5, 0.9]) {
        points.push([chip.left + chip.width * fx, chip.top + chip.height * fy]);
      }
    const shows = points.every(([x, y]) => {
      const hit = document.elementFromPoint(x, y);
      return x >= 0 && x <= innerWidth && hit !== null && card.contains(hit);
    });
    return {
      shows,
      x: chip.left + chip.width / 2,
      y: chip.top + chip.height / 2,
    };
  }, key);
}

async function lift(page: Page, key: string) {
  // Measure the fan at rest: after a send it is still closing up.
  await settle(page);
  const { shows, x, y } = await corner(page, key);
  expect(shows, `${key}'s corner shows`).toBe(true);
  await page.touchscreen.tap(x, y);
  await expect(page.locator(`[data-card="${key}"]`)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await settle(page);
}

test("every card's corner picture shows in full, at rest", async ({ page }) => {
  await page.goto(game());
  await settle(page);
  for (const key of KEYS)
    expect((await corner(page, key)).shows, key).toBe(true);
});

test("while the middle card is lifted, every other card shows its corner and can be picked straight away", async ({
  page,
}) => {
  await page.goto(game());
  await settle(page);
  for (const key of KEYS.filter((k) => k !== "travel")) {
    await lift(page, "travel");
    for (const other of KEYS.filter((k) => k !== "travel")) {
      expect(
        (await corner(page, other)).shows,
        `${other}, with travel lifted`,
      ).toBe(true);
    }
    await lift(page, key);
    await expect(page.locator('[data-card="travel"]')).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  }
});

for (const end of ["clubbing", "breakup"]) {
  test(`with the ${end === "clubbing" ? "first" : "last"} card lifted, no card leaves the screen and every other card can still be picked`, async ({
    page,
  }) => {
    await page.goto(game());
    await settle(page);
    await lift(page, end);
    const sides = await page.evaluate(() =>
      [...document.querySelectorAll("[data-card]")].map((card) => {
        const { left, right, top, bottom } = card.getBoundingClientRect();
        return {
          key: card.getAttribute("data-card"),
          lifted: card.getAttribute("aria-pressed") === "true",
          left,
          right,
          top,
          bottom,
        };
      }),
    );
    for (const card of sides) {
      expect(card.left, card.key!).toBeGreaterThanOrEqual(0);
      expect(card.right, card.key!).toBeLessThanOrEqual(360);
      // The lifted card shows in full, text and all.
      if (card.lifted) {
        expect(card.top).toBeGreaterThanOrEqual(0);
        expect(card.bottom).toBeLessThanOrEqual(640);
      }
    }
    for (const other of KEYS.filter((k) => k !== end))
      expect((await corner(page, other)).shows, other).toBe(true);
    const next = end === "clubbing" ? "breakup" : "clubbing";
    await lift(page, next);
    await expect(page.locator(`[data-card="${end}"]`)).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });
}

test("a lifted card goes back, and the fan closes up again", async ({
  page,
}) => {
  await page.goto(game());
  await settle(page);
  const rest = await page.locator('[data-card="clubbing"]').boundingBox();
  await lift(page, "travel");
  // The cards before it slid away to make room.
  expect(
    (await page.locator('[data-card="clubbing"]').boundingBox())!.x,
  ).toBeLessThanOrEqual(rest!.x);
  await page.keyboard.press("Escape");
  await settle(page);
  expect(await page.locator('[data-card="clubbing"]').boundingBox()).toEqual(
    rest,
  );
});

test("players a card cannot go to are greyed out and cannot be sent it", async ({
  page,
}) => {
  await page.goto(game("&links=3"));
  await settle(page);
  const player = (id: string) => page.locator(`[data-player="${id}"]`);
  const cards = page.locator("[data-card]");
  // In name order: Dev is linked (place 1), Christabelle is at 20, Ishaan at 50 and not linked.

  await lift(page, "proposal");
  await expect(player("dev")).toBeDisabled(); // already linked
  await expect(player("christabelle")).toBeDisabled(); // under the link line
  await expect(player("ishaan")).toBeEnabled();
  await player("dev").tap({ force: true });
  await player("christabelle").tap({ force: true });
  await expect(cards).toHaveCount(7);
  await player("ishaan").tap();
  await expect(cards).toHaveCount(6);

  await lift(page, "breakup");
  await expect(player("kabir")).toBeDisabled(); // not linked
  await expect(player("dev")).toBeEnabled();
  await player("kabir").tap({ force: true });
  await expect(cards).toHaveCount(6);
  await player("dev").tap();
  await expect(cards).toHaveCount(5);

  // Players already sent a card stay out of reach for every card.
  await lift(page, "food");
  await expect(player("ishaan")).toBeDisabled();
  await expect(player("dev")).toBeDisabled();
  await expect(player("kabir")).toBeEnabled();
  await page.keyboard.press("Escape");
  await expect(player("kabir")).toBeEnabled();
  await expect(player("ishaan")).toBeDisabled();
});

test("threads: a pin on each linked player's photo, and it stays there while the grid scrolls", async ({
  page,
}) => {
  await page.goto(game("&links=6"));
  await settle(page);
  const check = async () => {
    const pins = await page.evaluate(() =>
      [...document.querySelectorAll("[data-pin]")].map((pin) => {
        const id = pin.getAttribute("data-pin");
        const p = pin
          .querySelector("circle:nth-child(2)")!
          .getBoundingClientRect();
        const photo = document
          .querySelector(`[data-player="${id}"] figure`)!
          .getBoundingClientRect();
        const x = p.left + p.width / 2;
        const y = p.top + p.height / 2;
        return {
          id,
          edge: Math.min(Math.abs(x - photo.left), Math.abs(x - photo.right)),
          down: (y - photo.top) / photo.height,
        };
      }),
    );
    expect(pins).toHaveLength(6);
    for (const pin of pins) {
      expect(pin.edge, pin.id!).toBeLessThan(6);
      expect(pin.down, pin.id!).toBeGreaterThan(0);
      expect(pin.down, pin.id!).toBeLessThan(0.3);
    }
  };
  await check();
  await page
    .locator("[data-scroller]")
    .evaluate((element) => element.scrollTo(0, 170));
  await page.waitForTimeout(100);
  await check();
});

test("at 360x640, two full rows of players show, with threads", async ({
  page,
}) => {
  await page.goto(game("&links=6"));
  await settle(page);
  const full = await page.evaluate(() => {
    const view = document
      .querySelector("[data-scroller]")!
      .getBoundingClientRect();
    return [...document.querySelectorAll("[data-player]")].filter((tile) => {
      const r = tile.getBoundingClientRect();
      return r.top >= view.top - 1 && r.bottom <= view.bottom + 1;
    }).length;
  });
  expect(full).toBeGreaterThanOrEqual(6);
});
