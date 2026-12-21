import { expect, test, type Browser } from "@playwright/test";

// The role icon in the game header is blurred so far that a neighbour cannot
// tell one role's from another's. Measured on what the browser really paints.

const ROLES = ["committed", "sidechick", "heartbreaker"];

/** The biggest difference in brightness (0 to 255) at any one point. */
async function biggestGap(browser: Browser, size: { width: number; height: number }, blurred: boolean) {
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: 2 });
  const shots: string[] = [];
  for (const role of ROLES) {
    const page = await context.newPage();
    await page.goto(`/style.html?screen=game&players=12&hand=5&role=${role}`);
    const button = page.getByRole("button", { name: "Your role" });
    await expect(button.locator(`[data-role-icon="${role}"]`)).toBeVisible();
    if (!blurred)
      await page.addStyleTag({ content: "[data-role-blur] { filter: none !important; background: none !important; }" });
    shots.push((await button.screenshot()).toString("base64"));
  }
  const page = await context.newPage();
  const gap = await page.evaluate(async (images) => {
    const light: number[][] = [];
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
      light.push(
        Array.from({ length: data.length / 4 }, (_, i) => 0.3 * data[4 * i]! + 0.59 * data[4 * i + 1]! + 0.11 * data[4 * i + 2]!),
      );
    }
    return light[0]!.reduce((most, _, i) => {
      const here = light.map((picture) => picture[i]!);
      return Math.max(most, Math.max(...here) - Math.min(...here));
    }, 0);
  }, shots);
  await context.close();
  return gap;
}

for (const [width, height] of [
  [360, 640],
  [390, 844],
  [1366, 650],
  [1920, 1080],
] as const) {
  test(`at ${width}x${height}, the three roles' icons look the same`, async ({ browser }) => {
    expect(await biggestGap(browser, { width, height }, true)).toBeLessThan(20);
    // The check itself works: without the blur they are nothing alike.
    expect(await biggestGap(browser, { width, height }, false)).toBeGreaterThan(100);
  });
}
