import { expect, test } from "@playwright/test";

// The style page's avatar check, drawn in a real browser: every face detail
// inside the face with a margin, clear of every hair, eyes and eyewear, and
// skin details clear of every mouth.
test("every face detail sits inside the face and clear of everything else", async ({ page }) => {
  await page.goto("/style.html");
  const verdict = page.locator("[data-avatar-check]");
  await expect(verdict).not.toHaveAttribute("data-avatar-check", "running", { timeout: 30_000 });
  const problems = await page
    .locator("[data-avatar-check] + ul > li")
    .allTextContents();
  expect(problems).toEqual([]);
  await expect(verdict).toHaveAttribute("data-avatar-check", "pass");
});
