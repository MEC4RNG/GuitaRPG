import { expect, test } from "@playwright/test";

import { expectNoHorizontalOverflow } from "./helpers/accessibility";

test("Skills and Codex references expose links and keyboard disclosure states", async ({
  page,
}, testInfo) => {
  await page.goto("/skills");
  const skill = page.getByTestId("skill-row").filter({ hasText: "Alternate Picking" }).first();
  const disclosure = skill.locator("summary");
  await expect(disclosure).toBeVisible();
  await disclosure.press("Enter");
  await expect(skill).toHaveAttribute("open", "");
  await expect(disclosure).toBeFocused();
  await expect(disclosure).toHaveCSS("outline-style", "solid");

  const reference = skill.getByRole("link", { name: "Read Codex reference" });
  await expect(reference).toHaveCSS("text-decoration-line", "underline");
  expect((await reference.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await skill.screenshot({ path: testInfo.outputPath("skill-reference-affordance.png") });

  await disclosure.press("Enter");
  await expect(reference).toBeHidden();
  await expect(disclosure).toBeFocused();

  await page.goto("/codex/concepts/dorian");
  const back = page.getByRole("link", { name: /Back to Codex/ });
  await expect(back).toHaveAttribute("href", "/codex");
  await expect(back).toHaveCSS("text-decoration-line", "underline");
});

test("First Notes distinguishes a current card from text jumps at 320 pixels", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/learn/paths/first-notes");

  const paths = page.getByRole("navigation", { name: "Choose a Learning Path" });
  const currentPath = paths.locator('a[aria-current="page"]');
  await expect(currentPath).toHaveAttribute("href", "/learn/paths/first-notes");
  await expect(currentPath).toHaveCSS("text-decoration-line", "none");

  const preparation = page.getByRole("link", { name: "Before You Begin", exact: true });
  await expect(preparation).toHaveCSS("text-decoration-line", "underline");
  expect((await preparation.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await preparation.press("Enter");
  await expect(page).toHaveURL(/#before-you-begin$/);

  const index = page.getByRole("navigation", { name: "Skills on this path" });
  const jump = index.getByRole("link", { name: /^Objective 1,/ });
  await expect(jump).toHaveCSS("text-decoration-line", "underline");
  expect((await jump.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await expectNoHorizontalOverflow(page);
  await index.screenshot({ path: testInfo.outputPath("first-notes-skill-index-320.png") });
});
