import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./helpers/accessibility";

test("preparation opens in context and browser Back restores the Learning Path", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/learn/paths/first-notes#before-you-begin");
  const originalUrl = page.url();
  const preparation = page.getByRole("region", { name: "Before You Begin", exact: true });
  const tune = preparation
    .getByRole("list", { name: "Get Ready to Play resources" })
    .getByRole("button", { name: "Tune Your Guitar" });
  await tune.scrollIntoViewIfNeeded();
  const scroll = await page.evaluate(() => window.scrollY);
  await tune.click();
  const sheet = page.getByRole("dialog", { name: "Tune Your Guitar" });
  await expect(sheet.getByRole("list", { name: "Standard tuning from low to high" })).toBeVisible();
  await expect(sheet.getByRole("link", { name: "Open Full Page" })).toHaveAttribute(
    "href",
    "/learn/get-ready-to-play#tune-your-guitar",
  );
  await expect(page).toHaveURL(originalUrl);
  await page.goBack();
  await expect(sheet).toBeHidden();
  await expect(tune).toBeFocused();
  await expect(page).toHaveURL(originalUrl);
  expect(await page.evaluate(() => window.scrollY)).toBeCloseTo(scroll, 0);

  await page.setViewportSize({ width: 320, height: 740 });
  await tune.click();
  await expect(sheet).toHaveAttribute("aria-modal", "true");
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath("contextual-preparation-phone.png") });
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(tune).toBeFocused();
  await expect(page).toHaveURL(originalUrl);
});

test("short vocabulary, related Codex and panel Back share one contextual layer", async ({
  page,
}, testInfo) => {
  await page.goto("/prototype/codex-v2?skill=scale_degree_recognition");
  const originalUrl = page.url();
  const define = page.getByRole("button", { name: "Define Tonic" });
  await define.click();
  const tonic = page.getByRole("dialog", { name: "Tonic" });
  await expect(tonic.getByText(/home note of a key/)).toBeVisible();
  await expect(tonic).not.toHaveAttribute("aria-modal", "true");
  await tonic.getByRole("button", { name: "Related Codex entry" }).click();
  const center = page.getByRole("dialog", { name: "Tonal Center" });
  await expect(center).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await expect(page).toHaveURL(originalUrl);
  await center.getByRole("button", { name: "Back to Tonic" }).click();
  await expect(tonic).toBeVisible();
  await expect(tonic.getByRole("button", { name: "Related Codex entry" })).toBeFocused();
  await page.screenshot({ path: testInfo.outputPath("contextual-vocabulary-desktop.png") });
  await tonic.getByRole("button", { name: "Close reference" }).click();
  await expect(tonic).toBeHidden();
  await expect(define).toBeFocused();
  await expect(page).toHaveURL(originalUrl);
  expect(page.context().pages()).toHaveLength(1);
});
