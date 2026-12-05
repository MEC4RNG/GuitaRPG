import { expect, test } from "@playwright/test";

import { expectNoHorizontalOverflow } from "./helpers/accessibility";
import { completeGuestOnboarding } from "./helpers/player-flow";

test("First Notes preparation is optional and stays in the Objective workspace", async ({
  page,
}, testInfo) => {
  const path = "/learn/paths/first-notes";
  await page.goto(`${path}#before-you-begin`);
  const overview = page.getByRole("region", { name: "Before You Begin", exact: true });
  await expect(overview).toHaveAttribute("id", "before-you-begin");
  await expect(overview.getByText("Compare seated and standing positions")).toBeVisible();
  await expect(page.getByRole("link", { name: "Before You Begin", exact: true })).toHaveAttribute(
    "href",
    "#before-you-begin",
  );
  await expect(
    page.getByRole("list", { name: "Guided Objectives", exact: true }).locator(":scope > li"),
  ).toHaveCount(4);

  await completeGuestOnboarding(page, "NEW_TO_GUITAR");
  await page.goto(`${path}/objectives/your-first-clean-notes`);
  await expect(page).toHaveURL(/\/quest\/[0-9a-f-]{36}$/);
  const objectiveUrl = page.url();
  const workspace = page.getByRole("region", { name: "Objective workspace", exact: true });
  const practice = workspace.getByRole("button", { name: "Start Practice", exact: true });
  const progress = page
    .getByRole("navigation", { name: "Learning Path Objectives", exact: true })
    .getByText("0 of 4 complete", { exact: true });
  const map = page
    .getByRole("navigation", { name: "Objective stages", exact: true })
    .getByRole("button", { name: "Map", exact: true });
  const preparation = page.getByRole("button", { name: "Before You Begin", exact: true });
  const panel = page.getByRole("complementary", { name: "Before You Begin", exact: true });

  await expect(practice).toBeEnabled();
  await expect(progress).toBeVisible();
  await expect(preparation).toHaveAttribute("aria-expanded", "false");
  await expect(panel).toBeHidden();
  await preparation.click();
  await expect(preparation).toHaveAttribute("aria-expanded", "true");
  await expect(panel).toBeVisible();
  const resources = panel.getByRole("list", { name: "Get Ready to Play resources" });
  await expect(resources.getByRole("link", { name: "Prepare Your Hands" })).toHaveAttribute(
    "href",
    "/learn/get-ready-to-play#prepare-your-hands",
  );
  await expect(resources.getByRole("link", { name: "Tune Your Guitar" })).toHaveAttribute(
    "href",
    "/learn/get-ready-to-play#tune-your-guitar",
  );
  await expect(panel.getByRole("button", { name: "Close preparation", exact: true })).toBeEnabled();
  await expectNoHorizontalOverflow(page);
  await page.screenshot({
    path: testInfo.outputPath("first-notes-preparation.png"),
    animations: "disabled",
  });

  await panel.getByRole("link", { name: "Tune Your Guitar" }).press("Escape");
  await expect(panel).toBeHidden();
  await expect(preparation).toBeFocused();
  await expect(preparation).toHaveAttribute("aria-expanded", "false");
  await expect(map).toHaveAttribute("aria-pressed", "true");
  await expect(practice).toBeEnabled();
  await expect(progress).toBeVisible();
  await expect(page).toHaveURL(objectiveUrl);
});
