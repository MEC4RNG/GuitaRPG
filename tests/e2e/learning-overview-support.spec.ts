import { expect, test } from "@playwright/test";

import { expectAccessible, expectNoHorizontalOverflow } from "./helpers/accessibility";

test("Learning Paths place progress, lesson navigation, and adaptive support in three columns", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/learn/paths");
  const pathPicker = page.getByRole("navigation", { name: "Choose a Learning Path" });
  const support = page.getByRole("complementary", { name: "Learning Support" });
  await expect(page.getByRole("complementary", { name: "Primary navigation" })).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Application navigation" })).toBeVisible();
  await expect(
    pathPicker.getByRole("link", { name: /Triad Navigator.*Foundational/ }),
  ).toHaveAttribute("aria-current", "page");
  await expect(support.getByText("Change one note", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("list", { name: "Guided Objectives" }).locator(":scope > li"),
  ).toHaveCount(6);
  const hero = page.locator(".learning-path-hero");
  const [left, middle, right] = await Promise.all([
    pathPicker.boundingBox(),
    hero.boundingBox(),
    support.boundingBox(),
  ]);
  expect(left!.x + left!.width).toBeLessThan(middle!.x);
  expect(middle!.x + middle!.width).toBeLessThan(right!.x);

  await page.getByRole("link", { name: "Objective 3, Keep two voices still" }).click();
  await expect(support.getByText("Keep two voices still", { exact: true })).toBeVisible();
  await expect(support.getByRole("heading", { name: "Recommended foundations" })).toBeVisible();
  await expect(
    support.getByRole("button", { name: "Open Codex Peek for Voice Leading" }),
  ).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expectAccessible(page, "Adaptive desktop Learning Paths");
  await page.screenshot({ path: testInfo.outputPath("learning-paths-three-columns.png") });

  await pathPicker.getByRole("link", { name: /Play Your First Melody.*Absolute beginner/ }).click();
  await expect(support.getByText("Your First Clean Notes", { exact: true })).toBeVisible();
  await expect(support.getByRole("region", { name: "Before You Begin" })).toBeVisible();
  await expect(
    page.getByRole("list", { name: "Guided Objectives" }).locator(":scope > li"),
  ).toHaveCount(4);

  const fingerPlacement = support.getByRole("button", {
    name: "Open Codex Peek for Finger Placement",
  });
  await fingerPlacement.click();
  const peek = page.getByRole("dialog", { name: "Finger Placement" });
  await expect(peek).toBeVisible();
  await peek.getByRole("button", { name: "Note Location", exact: true }).click();
  const noteLocation = page.getByRole("dialog", { name: "Note Location" });
  await expect(noteLocation).toBeVisible();
  await expect(noteLocation.getByRole("link", { name: "Open Full Codex Entry" })).toHaveAttribute(
    "href",
    "/codex/skills/note_location",
  );
  await noteLocation.getByRole("button", { name: "Note Location", exact: true }).click();
  await expect(noteLocation).toBeHidden();
  await expect(
    support.getByRole("button", { name: "Open Codex Peek for Note Location" }),
  ).toBeFocused();

  await page.setViewportSize({ width: 320, height: 760 });
  await fingerPlacement.click();
  await expect(peek).toHaveAttribute("aria-modal", "true");
  await peek.getByRole("button", { name: "Melody", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Melody" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(support.getByRole("button", { name: "Open Codex Peek for Melody" })).toBeFocused();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expectNoHorizontalOverflow(page);
  await expectAccessible(page, "Adaptive phone Learning Paths");
  await page.screenshot({ path: testInfo.outputPath("learning-paths-320px.png") });
});

test("Get Ready keeps readable instructions and provides a strap-free guitar setup", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/learn/get-ready-to-play#seated-without-a-strap");
  const guide = page.getByRole("article", { name: "Get Ready to Play" });
  const seated = guide.locator("#seated-without-a-strap");
  await expect(seated.getByRole("heading", { name: "Play seated without a strap" })).toBeVisible();
  await expect(seated.getByText(/six to eight inches may suit you/)).toBeVisible();
  await expect(seated.getByText(/both feet on the floor/)).toBeVisible();
  await expect(
    guide.getByRole("heading", { name: "Compare seated and standing positions" }),
  ).toBeVisible();
  expect((await guide.boundingBox())!.width).toBeGreaterThan(1200);
  await expect(seated.locator("img")).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath("get-ready-seated-support.png") });
  await page.setViewportSize({ width: 320, height: 760 });
  await expectNoHorizontalOverflow(page);
});
