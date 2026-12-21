import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Page,
} from "@playwright/test";

// Real games: several phones, each in a browser of its own, against a real
// game server with bots switched on.

const ROLES = ["Committed", "Sidechick", "Heartbreaker"];
const contexts: BrowserContext[] = [];

/** A phone of its own: its own storage, its own seat. */
async function phone(browser: Browser) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  contexts.push(context);
  const page = await context.newPage();
  watch(page);
  await page.goto("/");
  return page;
}

/** Every room view each page was sent, by websocket or by polling. */
const sent = new WeakMap<Page, unknown[]>();

function watch(page: Page) {
  const views: unknown[] = [];
  sent.set(page, views);
  // Socket.IO packets: 42["room:state",{...}], several to a polling reply.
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

test.afterEach(async () => {
  await Promise.all(contexts.splice(0).map((context) => context.close()));
});

const count = (page: Page) => page.locator(".lobby-count");
const roomCode = (page: Page) =>
  page.locator(".lobby-code-text").first().textContent() as Promise<string>;

async function chooseName(page: Page, name: string) {
  await page.getByLabel("Your name").fill(name);
  await page.getByRole("button", { name: /^(Create|Join) room$/ }).click();
}

async function createRoom(page: Page, name: string) {
  await page.getByRole("button", { name: "Create room" }).click();
  await expect(
    page.getByRole("heading", { name: "Create a room" }),
  ).toBeVisible();
  await chooseName(page, name);
  await expect(count(page)).toContainText("1/12");
  return roomCode(page);
}

async function enterCode(page: Page, code: string) {
  await page.getByRole("button", { name: "Join room" }).click();
  await page.getByLabel("Room code").fill(code);
  await page.getByRole("button", { name: "Next" }).click();
}

async function joinRoom(page: Page, code: string, name: string) {
  await enterCode(page, code);
  await expect(
    page.getByRole("heading", { name: `Join room ${code}` }),
  ).toBeVisible();
  await chooseName(page, name);
}

async function addBots(page: Page, howMany: number) {
  const button = page.getByRole("button", { name: "Add a bot (dev)" });
  for (let i = 0; i < howMany; i++) {
    const before = Number((await count(page).textContent())!.split("/")[0]);
    await button.click();
    await expect(count(page)).toContainText(`${before + 1}/12`);
  }
}

/** A room of `humans` phones, filled to 6 with bots and started. */
async function startGame(browser: Browser, names: string[]) {
  const pages = await Promise.all(names.map(() => phone(browser)));
  const [host, ...others] = pages;
  const code = await createRoom(host!, names[0]!);
  for (const [i, page] of others.entries())
    await joinRoom(page, code, names[i + 1]!);
  // Everyone is there before the bots are counted in.
  await expect(count(host!)).toContainText(`${names.length}/12`);
  await addBots(host!, 6 - names.length);
  await host!.getByRole("button", { name: "Start", exact: true }).click();
  return { pages, code };
}

/** The role this page reveals: the only role heading on it. */
async function revealedRole(page: Page) {
  const heading = page.getByRole("heading", {
    name: new RegExp(`^(${ROLES.join("|")})$`),
  });
  await expect(heading).toHaveCount(1, { timeout: 12_000 });
  return heading.textContent();
}

test("create a room, join it, and see each other arrive and leave", async ({
  browser,
}) => {
  const ana = await phone(browser);
  const code = await createRoom(ana, "Ana");
  expect(code).toMatch(/^[A-Z2-9]{4}$/);
  // The host is told what is missing.
  await expect(
    ana.getByRole("button", { name: "Start", exact: true }),
  ).toBeDisabled();
  await expect(
    ana.getByText("6 players needed to start: 5 more to go."),
  ).toBeVisible();

  const ben = await phone(browser);
  // Any case works.
  await joinRoom(ben, code.toLowerCase(), "Ben");
  await expect(count(ben)).toContainText("2/12");
  await expect(count(ana)).toContainText("2/12");
  await expect(ana.getByRole("list", { name: "Players" })).toContainText("Ben");
  await expect(ben.getByText("Waiting for Ana to start")).toBeVisible();
  // Only the host gets the host's buttons.
  await expect(
    ben.getByRole("button", { name: "Start", exact: true }),
  ).toHaveCount(0);
  await expect(
    ben.getByRole("button", { name: "Add a bot (dev)" }),
  ).toHaveCount(0);

  await ben.getByRole("button", { name: "Leave" }).click();
  await expect(ben.getByRole("button", { name: "Create room" })).toBeVisible();
  await expect(count(ana)).toContainText("1/12");
  await expect(ana.getByRole("list", { name: "Players" })).not.toContainText(
    "Ben",
  );
});

test("a wrong code is caught before choosing a look", async ({ browser }) => {
  const page = await phone(browser);
  // O is never in a room code.
  await enterCode(page, "OOOO");
  await expect(page.getByRole("alert")).toContainText(
    "Room codes are 4 letters or numbers",
  );
  await page.getByLabel("Room code").fill("ZZZZ");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("alert")).toContainText("No room has that code");
  await expect(page.getByLabel("Your name")).toHaveCount(0);
});

test("a name already in the room is refused, and another works", async ({
  browser,
}) => {
  const ana = await phone(browser);
  const code = await createRoom(ana, "Ana");
  const other = await phone(browser);
  await joinRoom(other, code, "Ana");
  await expect(
    other.getByText("Someone here is already Ana. Try another name."),
  ).toBeVisible();
  await chooseName(other, "Ana 2");
  await expect(count(other)).toContainText("2/12");
});

test("a 13th player is told the room is full, and gets in once someone leaves", async ({
  browser,
}) => {
  const ana = await phone(browser);
  const code = await createRoom(ana, "Ana");
  const ben = await phone(browser);
  await joinRoom(ben, code, "Ben");
  // Cy has the code accepted while there is still room, then is too slow.
  const cy = await phone(browser);
  await enterCode(cy, code);
  await expect(cy.getByLabel("Your name")).toBeVisible();
  await addBots(ana, 10);
  await expect(count(ana)).toContainText("12/12");
  const full = "That room is full: 12 players is the most.";
  await chooseName(cy, "Cy");
  await expect(cy.getByRole("alert")).toContainText(full);
  // Anyone else hears it as soon as they enter the code.
  const di = await phone(browser);
  await enterCode(di, code);
  await expect(di.getByRole("alert")).toContainText(full);
  await expect(count(ana)).toContainText("12/12");

  await ana.getByRole("button", { name: "Start", exact: true }).click();
  await expect(ana.getByRole("timer")).toBeVisible();
  await ben.getByRole("button", { name: "Leave" }).click();
  await expect(
    ana.getByText("Countdown stopped: someone left. Press Start again."),
  ).toBeVisible();
  await expect(count(ana)).toContainText("11/12");
  await di.getByRole("button", { name: "Next" }).click();
  await chooseName(di, "Di");
  await expect(count(di)).toContainText("12/12");
});

test("the countdown stops when someone joins or leaves, and says so", async ({
  browser,
}) => {
  const ana = await phone(browser);
  const code = await createRoom(ana, "Ana");
  const ben = await phone(browser);
  await joinRoom(ben, code, "Ben");
  await expect(count(ana)).toContainText("2/12");
  await addBots(ana, 4);

  const start = ana.getByRole("button", { name: "Start", exact: true });
  await start.click();
  await expect(ben.getByRole("timer")).toBeVisible();
  // Ben leaves from the countdown itself.
  await ben.getByRole("button", { name: "Leave" }).click();
  await expect(
    ana.getByText("Countdown stopped: someone left. Press Start again."),
  ).toBeVisible();
  await expect(ana.getByRole("timer")).toHaveCount(0);

  await addBots(ana, 1);
  await start.click();
  await expect(ana.getByRole("timer")).toBeVisible();
  const cy = await phone(browser);
  await joinRoom(cy, code, "Cy");
  await expect(
    ana.getByText("Countdown stopped: someone joined. Press Start again."),
  ).toBeVisible();
  await expect(
    cy.getByText(
      "Countdown stopped: someone joined. The host needs to start again.",
    ),
  ).toBeVisible();
});

test("refreshing in the lobby drops you; one tap rejoins, and the host stays host", async ({
  browser,
}) => {
  const ana = await phone(browser);
  const code = await createRoom(ana, "Ana");
  const ben = await phone(browser);
  await joinRoom(ben, code, "Ben");

  await ben.reload();
  await expect(
    ben.getByRole("heading", { name: "You dropped out of the lobby" }),
  ).toBeVisible();
  await expect(count(ana)).toContainText("1/12");
  // Never automatically.
  await ben.waitForTimeout(1000);
  await expect(count(ana)).toContainText("1/12");
  await ben.getByRole("button", { name: `Rejoin room ${code}` }).click();
  await expect(count(ben)).toContainText("2/12");

  // The host drops and comes back as host.
  await ana.reload();
  await ana.getByRole("button", { name: `Rejoin room ${code}` }).click();
  await expect(
    ana.getByRole("button", { name: "Start", exact: true }),
  ).toBeVisible();
  await expect(ben.getByText("Waiting for Ana to start")).toBeVisible();
});

test("opening the same seat in another tab moves it there", async ({
  browser,
}) => {
  const ana = await phone(browser);
  await createRoom(ana, "Ana");
  const second = await ana.context().newPage();
  await second.goto("/");
  await expect(
    ana.getByRole("heading", { name: "Open in another tab" }),
  ).toBeVisible();
  await expect(count(second)).toContainText("1/12");
});

test("each player sees only their own role, then refreshing mid-game returns them", async ({
  browser,
}) => {
  test.setTimeout(60_000);
  const names = ["Ana", "Ben"];
  const { pages } = await startGame(browser, names);
  const [ana, ben] = pages as [Page, Page];
  await expect(ana.getByRole("timer")).toBeVisible();
  const roles = await Promise.all(pages.map(revealedRole));
  for (const [i, page] of pages.entries()) {
    // The same role in the panel as in the reveal.
    await expect(page.locator("header").getByText("Round 1", { exact: true })).toBeVisible({
      timeout: 25_000,
    });
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByRole("button", { name: "Your role" }).click();
    await expect(page.getByRole("dialog")).toContainText(roles[i]!);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }

  // Refresh in round 1: straight back to the game, still the same role.
  await ben.reload();
  await expect(ben.locator("header").getByText("Round 1", { exact: true })).toBeVisible();
  await ben.getByRole("button", { name: "Your role" }).click();
  await expect(ben.getByRole("dialog")).toContainText(roles[1]!);
  // Tapping outside closes it.
  await ben.mouse.click(5, 800);
  await expect(ben.getByRole("dialog")).toHaveCount(0);

  // Nobody is sent anyone else's role.
  await ana.reload();
  await expect(ana.locator("header").getByText("Round 1", { exact: true })).toBeVisible();
  for (const [i, page] of pages.entries()) {
    const views = sent.get(page) as {
      endedEarly: unknown;
      game: { self: { role: string } } | null;
    }[];
    const games = views.flatMap((view) => (view.game ? [view.game] : []));
    expect(games.length).toBeGreaterThan(0);
    for (const view of views) {
      expect(view.endedEarly).toBeNull();
      expect(JSON.stringify(view)).not.toMatch(/"roles"/);
    }
    // Only ever their own role.
    for (const game of games)
      expect(game.self.role).toBe(roles[i]!.toLowerCase());
  }
});

test("refreshing during the role reveal returns to it", async ({ browser }) => {
  test.setTimeout(60_000);
  const { pages } = await startGame(browser, ["Ana"]);
  const ana = pages[0]!;
  const role = await revealedRole(ana);
  await ana.reload();
  expect(await revealedRole(ana)).toBe(role);
  await expect(ana.locator("header").getByText("Round 1", { exact: true })).toBeVisible({ timeout: 25_000 });
});
