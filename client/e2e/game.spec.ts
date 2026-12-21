import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Locator,
  type Page,
} from "@playwright/test";

// Whole games, round 1 to the end, against the second game server, whose
// phases are short: 8 s to send, 8 s to answer, 2 s for the flip and a minute
// to talk. See playwright.config.ts.
test.use({ baseURL: "http://localhost:5189" });

const contexts: BrowserContext[] = [];
test.afterEach(async () => {
  await Promise.all(contexts.splice(0).map((context) => context.close()));
});

type Size = { width: number; height: number };
const PHONE: Size = { width: 390, height: 844 };
const SMALL_PHONE: Size = { width: 360, height: 640 };

interface Seen {
  stage: string;
  playerId: string;
  game: {
    round: number;
    phase: string;
    self: Record<string, unknown>;
    players: Record<string, unknown>[];
    inbox: { from: string; card: { kind: string } }[];
    history: { from: string; to: string; round: number }[];
    reveal: unknown;
    [key: string]: unknown;
  } | null;
  [key: string]: unknown;
}

/** Every room view each page was sent, by websocket or by polling. */
const sent = new WeakMap<Page, Seen[]>();

function watch(page: Page) {
  const views: Seen[] = [];
  sent.set(page, views);
  const read = (text: string) => {
    for (const packet of text.split("\x1e"))
      if (packet.startsWith('42["room:state"'))
        views.push(JSON.parse(packet.slice(2))[1]);
  };
  page.on("websocket", (socket) =>
    socket.on("framereceived", ({ payload }) => read(String(payload))),
  );
  page.on("response", async (response) => {
    if (
      response.url().includes("/socket.io/") &&
      response.request().method() === "GET"
    )
      read(await response.text().catch(() => ""));
  });
}

async function phone(browser: Browser, size: Size = PHONE) {
  const context = await browser.newContext({
    viewport: size,
    hasTouch: true,
    isMobile: true,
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

async function startGame(
  browser: Browser,
  names: string[],
  players = 6,
  size: Size = PHONE,
) {
  const pages: Page[] = [];
  for (const _ of names) pages.push(await phone(browser, size));
  const [host, ...others] = pages as [Page, ...Page[]];
  await host.getByRole("button", { name: "Create room" }).click();
  await chooseName(host, names[0]!);
  await expect(count(host)).toContainText("1/12");
  const code = (await host.locator(".lobby-code-text").first().textContent())!;
  for (const [i, page] of others.entries()) {
    await page.getByRole("button", { name: "Join room" }).click();
    await page.getByLabel("Room code").fill(code);
    await page.getByRole("button", { name: "Next" }).click();
    await chooseName(page, names[i + 1]!);
    await expect(count(page)).toContainText(`${i + 2}/12`);
  }
  const addBot = host.getByRole("button", { name: "Add a bot (dev)" });
  for (let n = names.length; n < players; n++) {
    await addBot.click();
    await expect(count(host)).toContainText(`${n + 1}/12`);
  }
  await host.getByRole("button", { name: "Start", exact: true }).click();
  return pages;
}

const stage = (page: Page, name: string) =>
  expect(page.locator(`[data-stage="${name}"]`)).toBeVisible({ timeout: 30_000 });
const round = (page: Page, n: number) =>
  expect(page.getByText(`Round ${n}`, { exact: true })).toBeVisible({ timeout: 15_000 });

/** The tile of the player with this name, in the send grid. */
const tile = (page: Page, name: string) =>
  page.locator("[data-player]").filter({ hasText: name });
const idOf = async (page: Page, name: string) =>
  (await tile(page, name).getAttribute("data-player"))!;

/** Taps the part of a card that shows in the fan: its left edge. */
async function pick(card: Locator) {
  await card.tap({ position: { x: 14, y: 40 } });
  await expect(card).toHaveAttribute("aria-pressed", "true");
}

const firstActivity = (page: Page) =>
  page
    .locator("[data-card]:not([data-card=proposal]):not([data-card=breakup])")
    .first();

/** Sends the first activity card in the hand to `name`. Returns its key. */
async function sendActivity(page: Page, name: string) {
  const card = firstActivity(page);
  const key = (await card.getAttribute("data-card"))!;
  await pick(card);
  await tile(page, name).click();
  await expect(page.locator(`[data-card="${key}"]`)).toHaveCount(0);
  return key;
}

const answer = (page: Page, accept: boolean, name: string) =>
  page
    .getByRole("button", { name: `${accept ? "Accept" : "Reject"} ${name}'s card` })
    .click();

/** Accepts every card still waiting. An answered card loses its buttons. */
async function acceptAll(page: Page) {
  const accept = page.getByRole("button", { name: /^Accept / });
  while ((await accept.count()) > 0 && (await page.locator("[data-stage=accept]").count()) > 0)
    await accept.first().click({ timeout: 2000 }).catch(() => {});
}

async function endDiscussion(page: Page) {
  await page.getByRole("button", { name: "End discussion" }).click({ timeout: 15_000 });
}

/**
 * Everything a page was sent, outside its own section and the reveal, names
 * nobody's role, and holds only its own cards. Breakups show only to their
 * receiver, and only from the accept phase.
 */
function checkNoSecrets(page: Page) {
  const views = sent.get(page) ?? [];
  expect(views.length).toBeGreaterThan(10);
  for (const view of views) {
    const game = view.game;
    if (!game || game.reveal) continue;
    const { self: _own, composition: _public, ...rest } = game;
    const open = JSON.stringify({ ...view, game: rest });
    expect(open).not.toMatch(/"(role|favorites?|partner\w*|hand|links|victims?)":/);
    expect(open).not.toMatch(/committed|sidechick|heartbreaker/);
    if (view.stage !== "accept") expect(game.inbox).toEqual([]);
    for (const card of game.history)
      expect([card.from, card.to]).toContain(view.playerId);
    for (const card of game.history.filter((c) => c.round === game.round))
      if (card.to === view.playerId && view.stage !== "discussion")
        throw new Error("an incoming card before the round was resolved");
  }
}

/** Your Notes, as kept in the tab. */
const savedNotes = (page: Page) => page.evaluate(() => sessionStorage.getItem("sidechick:notes"));

// --- A whole game -----------------------------------------------------------------

test("a full 10-round game with bots, to the reveal and back to the lobby", async ({
  browser,
}) => {
  test.setTimeout(300_000);
  const [ana] = (await startGame(browser, ["Ana"])) as [Page];
  const sentSomething: boolean[] = [];

  for (let n = 1; n <= 10; n++) {
    await stage(ana, "send");
    await round(ana, n);
    // Send one card, if there is one to send.
    const card = firstActivity(ana);
    if ((await card.count()) > 0) {
      await pick(card);
      const free = ana.locator("[data-player]:not(:disabled)").first();
      if ((await free.count()) > 0) {
        await free.click();
        sentSomething.push(true);
      }
    }
    await stage(ana, "accept");
    await acceptAll(ana);
    if (n < 10) {
      await stage(ana, "discussion");
      if (n === 1) {
        await ana.getByRole("button", { name: "Your Notes" }).click();
        await ana.getByRole("button", { name: /^Your note on/ }).first().click();
        // Every role has this one.
        await ana.getByRole("option", { name: "Heartbreaker" }).click();
        // The last player's list fits on the screen too.
        await ana.getByRole("button", { name: /^Your note on/ }).last().click();
        const list = (await ana.getByRole("listbox").boundingBox())!;
        expect(list.x).toBeGreaterThanOrEqual(0);
        expect(list.x + list.width).toBeLessThanOrEqual(PHONE.width);
        expect(list.y).toBeGreaterThanOrEqual(0);
        expect(list.y + list.height).toBeLessThanOrEqual(PHONE.height);
        // Escape closes the list, then the panel.
        await ana.keyboard.press("Escape");
        await expect(ana.getByRole("listbox")).toHaveCount(0);
        await expect(ana.getByRole("dialog", { name: "Your Notes" })).toBeVisible();
        await ana.keyboard.press("Escape");
        expect(await savedNotes(ana)).toContain("heartbreaker");
      }
      await endDiscussion(ana);
    }
  }

  // Round 10 is blind: its line, then the reveal.
  await expect(ana.getByText("No more secrets.")).toBeVisible({ timeout: 15_000 });
  await stage(ana, "reveal");
  // The heist map, section by section: Next comes once each has played.
  for (let step = 1; step < 5; step++) {
    await expect(ana.locator(`[data-section="${step}"]`)).toBeVisible();
    await ana.getByRole("button", { name: "Next" }).click({ timeout: 60_000 });
  }
  // Then your own result: Win or Lose, your role and why.
  await expect(ana.locator(".results-stamp")).toHaveText(/^(Win|Lose)$/);
  await expect(ana.getByText("You were", { exact: true })).toBeVisible();
  await ana.getByRole("button", { name: "See the final meters and links" }).click();
  await expect(ana.getByRole("dialog", { name: "How it ended" })).toBeVisible();
  await ana.keyboard.press("Escape");
  await ana.getByRole("button", { name: "Play again" }).click();
  await expect(count(ana)).toContainText("6/12");
  // A new game, with the same code: last game's notes are gone.
  expect(await savedNotes(ana)).toBeNull();
  expect(sentSomething.length).toBeGreaterThan(5);
  checkNoSecrets(ana);
});

// --- Two people ------------------------------------------------------------------

test("Your Notes on a small phone: the longest name is cut short, and nothing leaves the screen", async ({
  browser,
}) => {
  const long = "MMMMMMMMMMMM";
  const [ana] = (await startGame(browser, ["Ana", long], 6, SMALL_PHONE)) as [Page, Page];
  await stage(ana, "send");
  await ana.getByRole("button", { name: "Your Notes" }).click();
  const row = ana.locator("[data-note]").filter({ hasText: long });
  const pill = row.getByRole("button", { name: /^Your note on/ });
  await pill.click();
  await ana.getByRole("option", { name: "Heartbreaker" }).click();
  await expect(pill).toContainText("Heartbreaker");

  const panel = (await ana.getByRole("dialog", { name: "Your Notes" }).boundingBox())!;
  expect(panel.x).toBeGreaterThanOrEqual(0);
  expect(panel.x + panel.width).toBeLessThanOrEqual(SMALL_PHONE.width);
  const tag = (await pill.boundingBox())!;
  expect(tag.x + tag.width).toBeLessThanOrEqual(panel.x + panel.width);
  const name = row.getByText(long);
  const words = (await name.boundingBox())!;
  expect(words.x + words.width).toBeLessThanOrEqual(tag.x);
  expect(await name.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
});

test("two players send, accept, reject, link and break up, and refresh at every phase", async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const [ana, ben] = (await startGame(browser, ["Ana", "Ben"])) as [Page, Page];

  // Round 1: each sends the other a card. Ana refreshes after sending.
  await Promise.all([stage(ana, "send"), stage(ben, "send")]);
  const benId = await idOf(ana, "Ben");
  const anaId = await idOf(ben, "Ana");
  const anaCard = await sendActivity(ana, "Ben");
  await sendActivity(ben, "Ana");
  await ana.reload();
  await stage(ana, "send");
  // Still sent: gone from the hand, and Ben can't get another. His photo
  // still shows the card's small picture, fully clear while he is greyed out,
  // and only on Ana's screen.
  await expect(ana.locator(`[data-card="${anaCard}"]`)).toHaveCount(0);
  await expect(tile(ana, "Ben")).toBeDisabled();
  const mark = tile(ana, "Ben").locator("[data-sent-mark]");
  await expect(mark).toBeVisible();
  expect(await mark.evaluate((m) => getComputedStyle(m).opacity)).toBe("1");
  expect(
    await tile(ana, "Ben").evaluate((t) => getComputedStyle(t).opacity),
  ).toBe("1");
  await expect(ben.locator("[data-sent-mark]")).toHaveCount(1);
  await expect(tile(ben, "Ana").locator("[data-sent-mark]")).toHaveCount(1);

  // Ben answers, then refreshes: the answer stands.
  await Promise.all([stage(ana, "accept"), stage(ben, "accept")]);
  // Cards you sent, in the accept phase: no answer yet, so "Waiting".
  await ana.getByRole("button", { name: "Cards you sent" }).click();
  await expect(
    ana.getByRole("dialog").getByRole("listitem", { name: /to Ben: waiting$/ }),
  ).toBeVisible();
  await expect(ana.getByRole("dialog")).not.toContainText(/Accepted|Rejected/);
  await ana.keyboard.press("Escape");
  await expect(ana.getByRole("dialog")).toHaveCount(0);
  await answer(ben, true, "Ana");
  await answer(ana, true, "Ben");
  await ben.reload();
  await stage(ben, "accept");
  const fromAna = ben.getByRole("article", { name: "From Ana" });
  await expect(fromAna).toContainText("Accepted");
  await expect(fromAna.getByRole("button")).toHaveCount(0);

  // Cards you sent, then the board: its button skips to it. "Cards you sent"
  // shows the list again. Ending the discussion early, and taking it back.
  await stage(ana, "discussion");
  const yours = (page: Page) => page.getByRole("list", { name: "Cards you sent" });
  await expect(yours(ana).getByRole("listitem", { name: /to Ben: accepted$/ })).toBeVisible();
  await ana.getByRole("button", { name: "Skip to the board" }).click();
  await expect(ana.getByRole("button", { name: "End discussion" })).toBeVisible({
    timeout: 10_000,
  });
  await ana.getByRole("button", { name: "Cards you sent" }).click();
  await expect(yours(ana).getByRole("listitem", { name: /to Ben: accepted$/ })).toBeVisible();
  await ana.keyboard.press("Escape");
  await expect(ana.getByRole("dialog")).toHaveCount(0);
  await endDiscussion(ana);
  await expect(ana.getByText("5/6")).toBeVisible();
  await ana.getByRole("button", { name: "Ready! Tap to undo" }).click();
  await expect(ana.getByText("4/6")).toBeVisible();
  // A note on Ben, kept through a refresh. He is the first of five.
  const notes = ana.getByRole("dialog", { name: "Your Notes" });
  const onBen = ana.getByRole("button", { name: /^Your note on Ben: / });
  await ana.getByRole("button", { name: "Your Notes" }).click();
  await expect(notes.getByRole("listitem")).toHaveCount(5);
  await onBen.click();
  await ana.getByRole("option", { name: "Heartbreaker" }).click();
  await ana.reload();
  await stage(ana, "discussion");
  await ana.getByRole("button", { name: "Your Notes" }).click();
  await expect(onBen).toHaveText("Heartbreaker");
  // His name there opens his panel, with the same note.
  await notes.getByRole("button", { name: /^Ben: open/ }).click();
  await expect(ana.getByRole("heading", { name: "Your history with Ben" })).toBeVisible();
  await expect(onBen).toHaveText("Heartbreaker");
  await ana.keyboard.press("Escape");
  await expect(ana.getByRole("dialog")).toHaveCount(0);
  const benRow = ana.locator(`[data-row="${benId}"]`);
  await expect(benRow).toContainText("+20");
  await Promise.all([endDiscussion(ana), endDiscussion(ben)]);

  // Round 2: the same, to reach the link line.
  await Promise.all([stage(ana, "send"), stage(ben, "send")]);
  await round(ana, 2);
  await sendActivity(ana, "Ben");
  await sendActivity(ben, "Ana");
  await Promise.all([stage(ana, "accept"), stage(ben, "accept")]);
  await answer(ben, true, "Ana");
  await answer(ana, true, "Ben");
  await Promise.all([stage(ana, "discussion"), stage(ben, "discussion")]);
  await Promise.all([endDiscussion(ana), endDiscussion(ben)]);

  // Round 3: Ben rejects Ana's card.
  await Promise.all([stage(ana, "send"), stage(ben, "send")]);
  await sendActivity(ana, "Ben");
  await stage(ben, "accept");
  await answer(ben, false, "Ana");
  await expect(ben.getByRole("article", { name: "From Ana" })).toContainText("Rejected");
  await stage(ana, "discussion");
  await expect(
    ana.getByRole("listitem", { name: /to Ben: rejected$/ }).first(),
  ).toBeVisible();
  await benRow.click({ timeout: 10_000 });
  const detail = ana.getByRole("dialog");
  await expect(detail).toContainText("Only you can see this.");
  await expect(detail).toContainText("You sent 3 (2 accepted)");
  // This round's cards come first.
  const newest = detail.locator("[data-history] > li").first();
  await expect(newest).toContainText("Round 3");
  await expect(newest.locator("[data-entry=mine]")).toContainText("Rejected");
  await expect(newest.locator("[data-entry=theirs]")).toContainText("They sent");
  // Both headings show, and the panel never runs off the screen.
  await expect(detail.getByRole("heading", { name: "Their meters" })).toBeInViewport();
  await expect(detail.getByRole("heading", { name: "Your history with Ben" })).toBeInViewport();
  const box = (await detail.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(ana.viewportSize()!.height);
  await ana.keyboard.press("Escape");
  await Promise.all([endDiscussion(ana), endDiscussion(ben)]);

  // Round 4: "You and me?", accepted. They are linked.
  await Promise.all([stage(ana, "send"), stage(ben, "send")]);
  await round(ana, 4);
  await pick(ana.locator("[data-card=proposal]"));
  await tile(ana, "Ben").click();
  await stage(ben, "accept");
  await expect(ben.getByRole("article", { name: "From Ana" })).toContainText("Your meter");
  await answer(ben, true, "Ana");
  await Promise.all([stage(ana, "discussion"), stage(ben, "discussion")]);
  await Promise.all([endDiscussion(ana), endDiscussion(ben)]);

  // Round 5: the thread shows the link, and Ben ends it.
  await Promise.all([stage(ana, "send"), stage(ben, "send")]);
  await expect(ana.locator(`[data-pin="${benId}"]`)).toHaveCount(1);
  await pick(ben.locator("[data-card=breakup]"));
  await tile(ben, "Ana").click();
  await expect(ben.locator("[data-card=breakup]")).toHaveCount(0);
  // Ana knows nothing yet.
  await expect(ana.getByText(/is out/)).toHaveCount(0);

  await Promise.all([stage(ana, "accept"), stage(ben, "accept")]);
  const out = ana.getByRole("article", { name: "From Ben" });
  await expect(out).toContainText("Ben is out. Your link is over.");
  await expect(out.getByRole("button")).toHaveCount(0);
  // Ben does not see his own card as incoming.
  await expect(ben.getByText(/is out/)).toHaveCount(0);
  // Nothing changes before the round is resolved.
  await expect(ana.locator(`[data-pin="${benId}"]`)).toHaveCount(0);

  await Promise.all([stage(ana, "discussion"), stage(ben, "discussion")]);
  await expect(
    ben.getByRole("listitem", { name: "I'm out. to Ana: the link is over" }).first(),
  ).toBeVisible();
  await expect(ana.locator(`[data-row="${benId}"]`)).toContainText("−20", {
    timeout: 10_000,
  });
  await Promise.all([endDiscussion(ana), endDiscussion(ben)]);
  await Promise.all([stage(ana, "send"), stage(ben, "send")]);
  await expect(ana.locator(`[data-pin="${benId}"]`)).toHaveCount(0);
  expect(anaId).not.toBe(benId);

  checkNoSecrets(ana);
  checkNoSecrets(ben);
  // Only Ana was ever sent Ben's breakup.
  const breakupsTo = (page: Page) =>
    sent.get(page)!.flatMap((v) => v.game?.inbox ?? []).filter((c) => c.card.kind === "breakup");
  expect(breakupsTo(ana).every((c) => c.from === benId)).toBe(true);
  expect(breakupsTo(ana).length).toBeGreaterThan(0);
  expect(breakupsTo(ben).some((c) => c.from === anaId)).toBe(false);
});

// --- Leaving ---------------------------------------------------------------------

/** The two pages whose players are each other's true partners. */
function truePair(pages: Page[]): [Page, Page] {
  const favorites = pages.map((page) => {
    const views = sent.get(page)!;
    const own = [...views].reverse().find((v) => v.game)?.game?.self;
    return own?.favorites as { own: string; partner: string } | null;
  });
  for (const [i, a] of favorites.entries())
    for (const [j, b] of favorites.entries())
      if (i < j && a && b && a.own === b.partner && a.partner === b.own)
        return [pages[i]!, pages[j]!];
  throw new Error("No true pair among these players");
}

function isHost(page: Page) {
  const last = sent.get(page)!.at(-1)!;
  return last.hostId === last.playerId;
}

/** Exactly one of these pages is told it is the host now. */
async function oneNewHost(pages: Page[]) {
  await expect
    .poll(async () => {
      const told = await Promise.all(
        pages.map((p) => p.getByText("You're the host now.").count()),
      );
      return told.reduce((a, b) => a + b, 0);
    })
    .toBe(1);
}

async function leaveGame(page: Page) {
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("menuitem", { name: "Leave game" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Leave" }).click();
  await expect(page.getByRole("button", { name: "Create room" })).toBeVisible();
}

test("a player leaving, a true partner leaving, a new host, then End game", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const names = ["Ana", "Ben", "Cy", "Di", "Ed", "Flo"];
  const pages = await startGame(browser, names);
  // Talk-time is a minute: nothing moves on while people leave.
  for (const page of pages) await stage(page, "discussion");

  const [stays, goes] = truePair(pages);
  const goneName = names[pages.indexOf(goes)]!;
  const goneId = (sent.get(goes)!.at(-1) as Seen).playerId;
  const others = pages.filter((p) => p !== stays && p !== goes);
  // Ana made the room, so she is the host.
  const host = pages[0]!;
  await leaveGame(goes);
  if (host === goes) await oneNewHost(pages.filter((p) => p !== goes));

  await expect(stays.getByText(`${goneName} left the game.`)).toBeVisible();
  await expect(
    stays.getByText("Your true pair left the game. You can stay and play or leave."),
  ).toBeVisible();
  for (const page of others) {
    await expect(page.getByText(`${goneName} left the game.`)).toBeVisible();
    await expect(page.getByText(/true pair/)).toHaveCount(0);
    await expect(page.locator(`[data-row="${goneId}"]`)).toHaveCount(0);
  }
  // Afterwards it is in the role panel too.
  await stays.getByRole("button", { name: "Your role" }).click();
  await expect(stays.getByRole("dialog")).toContainText("Your true pair left the game.");
  await stays.keyboard.press("Escape");

  // The host leaves, if still here: someone else is told they are the host now.
  let remaining = [stays, ...others];
  if (host !== goes) {
    await leaveGame(host);
    remaining = remaining.filter((p) => p !== host);
    await oneNewHost(remaining);
  }
  const newHost = remaining.find(isHost);
  expect(newHost).toBeDefined();

  // End game, asked first: roles and true pairs, no winners.
  await newHost!.getByRole("button", { name: "Menu" }).click();
  await newHost!.getByRole("menuitem", { name: "End game" }).click();
  await newHost!.getByRole("dialog").getByRole("button", { name: "End game" }).click();
  for (const page of remaining) {
    await stage(page, "endedEarly");
    await expect(page.getByRole("heading", { name: "Who was who" })).toBeVisible();
    await expect(page.locator("[data-pair-label]").first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/\b(Win|Lose)\b/)).toHaveCount(0);
  }

  // Play again: before the host, you wait; the host opens the lobby for you.
  const waiter = remaining.find((p) => p !== newHost)!;
  await waiter.getByRole("button", { name: "Play again" }).click();
  await expect(waiter.getByText("Waiting for the host to open the lobby…")).toBeVisible();
  await newHost!.getByRole("button", { name: "Play again" }).click();
  await expect(count(newHost!)).toBeVisible();
  await expect(count(waiter)).toBeVisible();
});

// --- Scrolling is not tapping ----------------------------------------------------

/** A finger put down at (x, y), moved by dy in small steps, then lifted. */
async function swipe(page: Page, x: number, y: number, dy: number) {
  const cdp = await page.context().newCDPSession(page);
  const at = (to: number) => [{ x, y: to }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(y) });
  const steps = Math.max(3, Math.round(Math.abs(dy) / 8));
  for (let i = 1; i <= steps; i++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: at(y + (dy * i) / steps),
    });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

async function centre(locator: Locator) {
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test("scrolling or dragging over players and over answer buttons does nothing", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const [ana] = (await startGame(browser, ["Ana"], 12, SMALL_PHONE)) as [Page];
  await stage(ana, "send");
  const scroller = ana.locator("[data-stage=send] [data-scroller]");
  await pick(firstActivity(ana));
  for (const dy of [-160, -120, 90]) {
    const { x, y } = await centre(ana.locator("[data-player]").nth(4));
    await swipe(ana, x, y, dy);
  }
  expect(await scroller.evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
  await expect(ana.locator("[data-player]:disabled")).toHaveCount(0);
  await expect(ana.locator("[data-card][aria-pressed=true]")).toHaveCount(1);

  // Wait for a round in which someone sent Ana a card.
  for (let n = 1; n <= 6; n++) {
    await stage(ana, "accept");
    const buttons = ana.getByRole("button", { name: /^Accept / });
    if ((await buttons.count()) > 0) {
      const first = buttons.first();
      // A finger that scrolls from the button, and a mouse drag across it.
      const { x, y } = await centre(first);
      await swipe(ana, x, y, -120);
      const again = await centre(first);
      await ana.mouse.move(again.x - 30, again.y);
      await ana.mouse.down();
      await ana.mouse.move(again.x + 30, again.y, { steps: 6 });
      await ana.mouse.up();
      await expect(first).toBeVisible();
      await expect(ana.getByText(/^Accepted$/)).toHaveCount(0);
      return;
    }
    await stage(ana, "discussion");
    await endDiscussion(ana);
  }
  throw new Error("Nobody sent Ana a card in six rounds");
});
