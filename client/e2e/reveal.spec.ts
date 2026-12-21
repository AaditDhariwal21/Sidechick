import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

// The final reveal, the heist map, in real browsers. Real games with bots run
// against the third game server, whose phases are tiny, so round 10 comes in
// under a minute; the reveal keeps its own timings. Every outcome is shown too,
// through the style page's reveal lab, since bots cannot be made to win or lose.
// See playwright.config.ts.
const GAME = "http://localhost:5190";
/** The second server: 8 s phases, time enough to open the menu mid-round. */
const SLOWER = "http://localhost:5189";

const contexts: BrowserContext[] = [];
test.afterEach(async () => {
  await Promise.all(contexts.splice(0).map((context) => context.close()));
});

type Size = { width: number; height: number };
const PHONE: Size = { width: 390, height: 844 };
const LAPTOP: Size = { width: 1366, height: 650 };

interface Reveal {
  step: number;
  pairChecks: unknown;
  sidechickResults: unknown;
  heartbreakerResults: unknown;
  personal: unknown;
}
interface Seen {
  stage: string;
  hostId: string | null;
  playerId: string;
  sectionStartedAt: number | null;
  game: { reveal: Reveal | null } | null;
}

/** Every room view each page was sent, and every reveal:next it sent. */
const seen = new WeakMap<Page, { views: Seen[]; nexts: number[] }>();

function watch(page: Page) {
  const log = { views: [] as Seen[], nexts: [] as number[] };
  seen.set(page, log);
  const read = (text: string) => {
    for (const packet of text.split("\x1e")) {
      const body = packet.replace(/^\d+/, "");
      if (body.startsWith('["room:state"')) log.views.push(JSON.parse(body)[1]);
    }
  };
  page.on("websocket", (socket) => {
    socket.on("framereceived", ({ payload }) => read(String(payload)));
    socket.on("framesent", ({ payload }) => {
      const match = /\["reveal:next",\{"step":(\d)\}/.exec(String(payload));
      if (match) log.nexts.push(Number(match[1]));
    });
  });
  page.on("response", async (response) => {
    if (response.url().includes("/socket.io/") && response.request().method() === "GET")
      read(await response.text().catch(() => ""));
  });
}

async function phone(
  browser: Browser,
  {
    size = PHONE,
    reducedMotion = "no-preference" as "reduce" | "no-preference",
    baseURL = GAME,
  } = {},
) {
  const context = await browser.newContext({
    baseURL,
    viewport: size,
    hasTouch: size === PHONE,
    isMobile: size === PHONE,
    reducedMotion,
  });
  contexts.push(context);
  const page = await context.newPage();
  watch(page);
  await page.goto("/");
  return page;
}

const count = (page: Page) => page.locator(".lobby-count");

async function chooseName(page: Page, name: string) {
  await page.getByLabel("Your name").fill(name);
  await page.getByRole("button", { name: /^(Create|Join) room$/ }).click();
}

/** The host makes the room, the guests join, bots fill it up to `players`. */
async function startGame(host: Page, guests: Page[], players: number) {
  await host.getByRole("button", { name: "Create room" }).click();
  await chooseName(host, "Ana");
  await expect(count(host)).toContainText("1/12");
  const code = (await host.locator(".lobby-code-text").first().textContent())!;
  for (const [i, page] of guests.entries()) {
    await page.getByRole("button", { name: "Join room" }).click();
    await page.getByLabel("Room code").fill(code);
    await page.getByRole("button", { name: "Next" }).click();
    await chooseName(page, ["Ben", "Cy"][i]!);
    await expect(count(page)).toContainText(`${i + 2}/12`);
  }
  const addBot = host.getByRole("button", { name: "Add a bot (dev)" });
  for (let n = guests.length + 1; n < players; n++) {
    await addBot.click();
    await expect(count(host)).toContainText(`${n + 1}/12`);
  }
  await host.getByRole("button", { name: "Start", exact: true }).click();
}

const section = (page: Page, step: number) =>
  expect(page.locator(`[data-section="${step}"]`)).toBeVisible({ timeout: 90_000 });
const nextButton = (page: Page) => page.getByRole("button", { name: "Next" });

/** What each section adds to the board. */
const SHOWN: Record<number, string[]> = {
  1: ["[data-pair-label]", "[data-role-label]"],
  2: ["[data-pair-check]"],
  3: ["[data-hooked]", "[data-hooked-nobody]", '[data-panel="sidechick"] [data-verdict]'],
  4: ["[data-count]", "[data-victim]", "[data-standing]", '[data-panel^="heartbreaker"] [data-verdict]'],
};

async function shown(page: Page, step: number) {
  const counts: number[] = [];
  for (const selector of SHOWN[step]!) counts.push(await page.locator(selector).count());
  return counts;
}

/** Nothing from a section not yet reached shows, on the board or in the DOM. */
async function nothingAhead(page: Page, step: number) {
  for (let later = step + 1; later <= 4; later++)
    expect(await shown(page, later), `section ${later} at ${step}`).toEqual(SHOWN[later]!.map(() => 0));
  if (step < 4) await expect(page.getByText(/\b(Win|Lose)\b/).filter({ visible: true })).toHaveCount(step < 3 ? 0 : 1);
}

/**
 * Every view each page was sent holds only the sections reached: the server
 * sends nothing ahead, so no phone can show it or work it out.
 */
function nothingSentAhead(page: Page) {
  const views = seen.get(page)!.views;
  const steps = new Set<number>();
  for (const view of views) {
    const reveal = view.game?.reveal;
    if (view.stage !== "reveal") {
      if (view.stage !== "endedEarly") expect(reveal ?? null).toBeNull();
      continue;
    }
    expect(reveal).toBeTruthy();
    steps.add(reveal!.step);
    expect(view.sectionStartedAt).toEqual(expect.any(Number));
    if (reveal!.step < 2) expect(reveal!.pairChecks).toBeNull();
    if (reveal!.step < 3) expect(reveal!.sidechickResults).toBeNull();
    if (reveal!.step < 4) expect(reveal!.heartbreakerResults).toBeNull();
    if (reveal!.step < 5) expect(reveal!.personal).toBeNull();
  }
  return steps;
}

/**
 * Reloads `guest` part way through the section, and checks it joins at the
 * same moment as `host`: within one item of it at once, then exactly the same.
 */
async function reconnectMidSection(host: Page, guest: Page, step: number) {
  const total = async (page: Page) => (await shown(page, step)).reduce((a, b) => a + b, 0);
  await guest.waitForTimeout(2500);
  const before = await total(host);
  await guest.reload();
  await section(guest, step);
  const [now, there] = [await total(guest), await total(host)];
  expect(Math.abs(now - there), `${now} shown, against ${there} on the host`).toBeLessThanOrEqual(1);
  // It did not start the section over: what the host had at the reload is there.
  expect(now).toBeGreaterThanOrEqual(before);
}

/** Plays a section through on every page: Next waits, then shows on the host only. */
async function playSection(host: Page, guests: Page[], step: number) {
  for (const page of [host, ...guests]) await section(page, step);
  await expect(nextButton(host)).toBeDisabled();
  for (const guest of guests) {
    await expect(guest.getByText("Host controls the reveal")).toBeVisible();
    await expect(nextButton(guest)).toHaveCount(0);
  }
  await expect(nextButton(host)).toBeEnabled({ timeout: 60_000 });
  for (const page of [host, ...guests]) await nothingAhead(page, step);
  // Each phone shows the same once played.
  for (const guest of guests) expect(await shown(guest, step)).toEqual(await shown(host, step));
}

// --- Whole reveals ------------------------------------------------------------------

test("an even room: every section in sync, a reload in each, double taps on Next, nothing early", async ({
  browser,
}) => {
  test.setTimeout(300_000);
  const ana = await phone(browser);
  const ben = await phone(browser, { reducedMotion: "reduce" });
  await startGame(ana, [ben], 6);

  for (let step = 1; step <= 4; step++) {
    await section(ana, step);
    // The host's Next is off while a section plays, on every section.
    await expect(nextButton(ana)).toBeDisabled();
    await reconnectMidSection(ana, ben, step);
    await playSection(ana, [ben], step);
    if (step === 1) {
      expect(await ana.locator("[data-pair-label]").count()).toBe(2);
      expect(await ana.locator("[data-role-label]").allTextContents()).toEqual(["Sidechick", "Heartbreaker"]);
    }
    if (step === 2) expect(await ana.locator("[data-pair-check]").count()).toBe(2);
    // A double tap moves on one section, and sends one Next.
    await nextButton(ana).dblclick();
    if (step < 4) {
      await section(ana, step + 1);
      await section(ben, step + 1);
    }
  }
  // After section 4, every phone goes to its own result.
  for (const page of [ana, ben]) {
    await expect(page.locator(".results-stamp")).toHaveText(/^(Win|Lose)$/, { timeout: 15_000 });
    await expect(page.locator("[data-section]")).toHaveCount(0);
  }
  expect(seen.get(ana)!.nexts).toEqual([1, 2, 3, 4]);
  expect(seen.get(ben)!.nexts).toEqual([]);
  for (const page of [ana, ben]) expect([...nothingSentAhead(page)].sort()).toEqual([1, 2, 3, 4, 5]);

  // The full map, from the results screen, and back.
  await ben.getByRole("button", { name: "See the final meters and links" }).click();
  const map = ben.getByRole("dialog", { name: "How it ended" });
  await expect(map).toBeVisible();
  await expect(map.locator("[data-map-print]")).toHaveCount(6);
  await map.locator("[data-map-print]").first().click();
  await expect(map.locator("[data-map-print]").first()).toHaveAttribute("aria-pressed", "true");
  await expect(map.getByText(/final meters$/)).toBeVisible();
  await map.getByRole("button", { name: "Back to your result" }).click();
  await expect(ben.locator(".results-stamp")).toBeVisible();
});

test("an odd room, two Heartbreakers; the host's phone goes away and the new host carries on", async ({
  browser,
}) => {
  test.setTimeout(300_000);
  const ana = await phone(browser);
  const ben = await phone(browser, { size: LAPTOP });
  const cy = await phone(browser);
  await startGame(ana, [ben, cy], 7);

  await playSection(ana, [ben, cy], 1);
  expect(await ana.locator("[data-role-label]").allTextContents()).toEqual([
    "Sidechick",
    "Heartbreaker",
    "Heartbreaker",
  ]);
  await nextButton(ana).click();
  await section(ben, 2);

  // The host's phone goes away mid-section. After a moment someone else hosts.
  await ana.context().close();
  const guests = [ben, cy];
  await expect
    .poll(async () => {
      const told = await Promise.all(guests.map((p) => p.getByText("You're the host now.").count()));
      return told.reduce((a, b) => a + b, 0);
    }, { timeout: 15_000 })
    .toBe(1);
  const host = (await nextButton(ben).count()) > 0 ? ben : cy;
  const other = host === ben ? cy : ben;
  await expect(nextButton(host)).toBeVisible();
  await expect(host.getByText("Host controls the reveal")).toHaveCount(0);
  await expect(other.getByText("Host controls the reveal")).toBeVisible();

  await expect(nextButton(host)).toBeEnabled({ timeout: 60_000 });
  await nextButton(host).click();
  await playSection(host, [other], 3);
  await nextButton(host).click();
  await playSection(host, [other], 4);
  // Both Heartbreakers resolve, one area each, each with its stamp.
  for (const page of [host, other]) {
    for (const id of ["heartbreaker0", "heartbreaker1"])
      await expect(page.locator(`[data-panel="${id}"] [data-verdict]`)).toHaveText(/^(Win|Lose)$/);
    await expect(page.getByRole("heading", { name: "Heartbreaker 2 of 2" })).toBeVisible();
  }
  await nextButton(host).click();
  for (const page of [host, other]) await expect(page.locator(".results-stamp")).toBeVisible({ timeout: 15_000 });
  for (const page of [host, other]) nothingSentAhead(page);
});

test("End game: the roles on the board only, then Play again and Leave; reduced motion cuts", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const ana = await phone(browser, { baseURL: SLOWER });
  const ben = await phone(browser, { reducedMotion: "reduce", baseURL: SLOWER });
  await startGame(ana, [ben], 6);
  await expect(ana.locator('[data-stage="send"]')).toBeVisible({ timeout: 30_000 });
  await ana.getByRole("button", { name: "Menu" }).click();
  await ana.getByRole("menuitem", { name: "End game" }).click();
  await ana.getByRole("dialog").getByRole("button", { name: "End game" }).click();

  for (const page of [ana, ben]) {
    await expect(page.locator('[data-stage="endedEarly"] [data-section="1"]')).toBeVisible();
    await expect(page.getByText("The host ended the game, so nobody wins.")).toBeVisible();
    // No Next, no arrows, no other area.
    await expect(nextButton(page)).toHaveCount(0);
    await expect(page.locator("[data-arrow-note], .reveal-arrow")).toHaveCount(0);
    await expect(page.locator("[data-panel]")).toHaveCount(1);
  }
  // With reduced motion, the role photos arrive without moving.
  await expect(ben.locator("[data-pair-label]").first()).toBeVisible({ timeout: 10_000 });
  const durations = await ben
    .locator(".reveal-item")
    .evaluateAll((items) => items.map((item) => getComputedStyle(item).animationDuration));
  for (const duration of durations) expect(["0s", "0.001s", "1ms"]).toContain(duration);

  for (const page of [ana, ben]) {
    await expect(page.getByRole("button", { name: "Play again" })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("button", { name: "Leave" })).toBeVisible();
    expect(await shown(page, 1)).toEqual([2, 2]);
    await nothingAhead(page, 1);
    await expect(page.getByText(/\b(Win|Lose)\b/)).toHaveCount(0);
  }
  for (const view of seen.get(ben)!.views.filter((v) => v.stage === "endedEarly"))
    expect(view.sectionStartedAt).toEqual(expect.any(Number));
});

// --- Every outcome, through the reveal lab -------------------------------------------

const lab = (page: Page, query: string) => page.goto(`/style.html?screen=reveal&t=end&${query}`);

async function labPage(browser: Browser, size: Size = PHONE, reducedMotion: "reduce" | "no-preference" = "no-preference") {
  const context = await browser.newContext({ viewport: size, reducedMotion });
  contexts.push(context);
  return context.newPage();
}

test("the pair check: Together, Split up, Never linked and Left the game, each with its thread", async ({
  browser,
}) => {
  const page = await labPage(browser);
  await lab(page, "players=12&pairs=together,split_up,never_linked,left_game,together&step=2");
  await expect(page.locator("[data-pair-check]")).toHaveText([
    "Together",
    "Split up",
    "Never linked",
    "Left the game",
    "Together",
  ]);
  // A thread drawn for each Together, two loose ends for Split up, none otherwise.
  await expect(page.locator('[data-panel="pairs"] .reveal-strings mask')).toHaveCount(2);
  await expect(page.locator('[data-panel="pairs"] .reveal-snap')).toHaveCount(1);
  await expect(page.locator('[data-panel="pairs"] [data-print]').filter({ hasText: "left the game" })).toHaveCount(1);
  await expect(page.locator('[data-panel="roles"] [data-print]').filter({ hasText: "left the game" })).toHaveCount(1);
  await nothingAhead(page, 2);
});

for (const [hooked, verdict] of [
  ["0", "Lose"],
  ["2", "Win"],
  ["3", "Win"],
] as const) {
  test(`the Sidechick hooking ${hooked}: Hooked notes, then ${verdict}`, async ({ browser }) => {
    const page = await labPage(browser);
    await lab(page, `players=10&hooked=${hooked}&step=3`);
    await expect(page.locator("[data-hooked]")).toHaveCount(Number(hooked));
    for (const note of await page.locator("[data-hooked]").allTextContents()) expect(note).toMatch(/^Hooked: /);
    await expect(page.locator("[data-hooked-nobody]")).toHaveCount(hooked === "0" ? 1 : 0);
    await expect(page.locator('[data-panel="sidechick"] [data-verdict]')).toHaveText(verdict);
    await nothingAhead(page, 3);
  });
}

test("a Sidechick who left: left the game, no verdict", async ({ browser }) => {
  const page = await labPage(browser);
  await lab(page, "players=8&hooked=left&step=3");
  await expect(page.locator('[data-panel="sidechick"] [data-verdict]')).toHaveText("Left the game");
  await expect(page.locator('[data-panel="sidechick"]')).not.toContainText(/\b(Win|Lose)\b/);
  await expect(page.locator("[data-hooked-nobody]")).toHaveCount(0);
});

test("Heartbreakers winning and losing, with links standing, and one who left", async ({ browser }) => {
  const page = await labPage(browser, LAPTOP);
  await lab(page, "players=11&hb=win,lose&standing=2&step=4");
  const first = page.locator('[data-panel="heartbreaker0"]');
  const second = page.locator('[data-panel="heartbreaker1"]');
  await expect(first.locator("[data-verdict]")).toHaveText("Win");
  await expect(second.locator("[data-verdict]")).toHaveText("Lose");
  await expect(first.locator("[data-count]")).toHaveAttribute("aria-label", /^\d of \d hearts broken$/);
  await expect(second.locator("[data-count]")).toHaveAttribute("aria-label", /^\d of \d hearts broken$/);
  await expect(first.locator("[data-standing]")).toHaveText("still linked (doesn't count)");
  await expect(first.locator(".reveal-broken")).toHaveCount(await first.locator("[data-victim]").count());

  await lab(page, "players=9&hb=left,win&step=4");
  await expect(page.locator('[data-panel="heartbreaker0"] [data-verdict]')).toHaveText("Left the game");
  await expect(page.locator('[data-panel="heartbreaker0"] [data-victim]')).toHaveCount(0);
  await expect(page.locator('[data-panel="heartbreaker0"] [data-count]')).toHaveCount(0);
  await expect(page.locator('[data-panel="heartbreaker1"] [data-verdict]')).toHaveText("Win");
});

test("reduced motion: the camera cuts between sections instead of gliding", async ({ browser }) => {
  const transforms = async (page: Page) => {
    await lab(page, "players=8&step=1");
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.locator('[data-section="2"]')).toBeVisible();
    const seenNow = new Set<string>();
    for (let i = 0; i < 16; i++) {
      seenNow.add(await page.locator(".reveal-world").evaluate((world) => getComputedStyle(world).transform));
      await page.waitForTimeout(100);
    }
    return seenNow.size;
  };
  expect(await transforms(await labPage(browser, PHONE, "reduce"))).toBeLessThanOrEqual(2);
  expect(await transforms(await labPage(browser, PHONE))).toBeGreaterThan(4);
});
