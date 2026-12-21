import { expect, test, type BrowserContext, type Locator } from "@playwright/test";

// The role icon in the game header is blurred so far that a neighbour cannot
// tell one role's from another's, under a soft heart that is the same for every
// role, so there is still plainly a badge to tap. Both are measured on what the
// browser really paints.

const ROLES = ["committed", "sidechick", "heartbreaker"];

/** The role button in the header, on one page per role. */
const open = (context: BrowserContext) =>
  Promise.all(
    ROLES.map(async (role) => {
      const page = await context.newPage();
      await page.goto(`/style.html?screen=game&players=12&hand=5&role=${role}`);
      const button = page.getByRole("button", { name: "Your role" });
      await expect(button.locator(`[data-role-icon="${role}"]`)).toBeVisible();
      return button;
    }),
  );

/** Each button as brightness (0 to 255) per point, with some styles changed. */
async function badges(buttons: Locator[], css = "") {
  const shots: string[] = [];
  for (const button of buttons) {
    const changed = css ? await button.page().addStyleTag({ content: css }) : null;
    shots.push((await button.screenshot()).toString("base64"));
    await changed?.evaluate((style) => (style as Element).remove());
  }
  const page = buttons[0]!.page();
  const light = await page.evaluate(async (images) => {
    const all: { width: number; light: number[] }[] = [];
    for (const image of images) {
      const picture = new Image();
      picture.src = `data:image/png;base64,${image}`;
      await picture.decode();
      const canvas = document.createElement("canvas");
      canvas.width = picture.width;
      canvas.height = picture.height;
      const drawing = canvas.getContext("2d")!;
      drawing.drawImage(picture, 0, 0);
      const { data } = drawing.getImageData(0, 0, canvas.width, canvas.height);
      all.push({
        width: canvas.width,
        light: Array.from({ length: data.length / 4 }, (_, i) => 0.3 * data[4 * i]! + 0.59 * data[4 * i + 1]! + 0.11 * data[4 * i + 2]!),
      });
    }
    return all;
  }, shots);
  return light;
}

type Badge = Awaited<ReturnType<typeof badges>>[number];

/** The biggest difference in brightness between the roles at any one point. */
const biggestGap = (all: Badge[]) =>
  all[0]!.light.reduce((most, _, i) => {
    const here = all.map((badge) => badge.light[i]!);
    return Math.max(most, Math.max(...here) - Math.min(...here));
  }, 0);

/**
 * How clear an outline the badge's picture has: the biggest step in brightness
 * over 4 px, along the middle of the badge and clear of its own round edge.
 */
function outline({ width, light }: Badge) {
  const row = light.slice(Math.floor(width / 2) * width).slice(0, width);
  const inside = row.slice(Math.ceil(width * 0.12), Math.floor(width * 0.88));
  return Math.max(...inside.slice(8).map((value, i) => Math.abs(value - inside[i]!)));
}

const NO_BLUR = `[data-role-cover] { display: none !important; }
  [data-role-blur] { filter: none !important; opacity: 1 !important; }`;
const TOO_MUCH_BLUR = `[data-role-cover] { filter: blur(10px) !important; }`;

for (const [width, height] of [
  [360, 640],
  [390, 844],
  [1366, 650],
  [1920, 1080],
] as const) {
  test(`at ${width}x${height}, there is plainly a badge, and it is the same for every role`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 });
    const buttons = await open(context);
    const shown = await badges(buttons);
    expect(biggestGap(shown)).toBeLessThan(20);
    for (const badge of shown) expect(outline(badge)).toBeGreaterThan(80);

    // The checks themselves work. Without the blur the roles are nothing alike;
    // blurred as far as it once was, the badge has no outline.
    expect(biggestGap(await badges(buttons, NO_BLUR))).toBeGreaterThan(100);
    for (const badge of await badges(buttons, TOO_MUCH_BLUR)) expect(outline(badge)).toBeLessThan(40);
    await context.close();
  });
}
