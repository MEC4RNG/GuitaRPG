import { expect, test } from "@playwright/test";
import { completeGuestOnboarding } from "./helpers/player-flow";

test("First Notes Map keeps its practice and progress when browsing a draft Codex lesson", async ({
  page,
}, testInfo) => {
  await completeGuestOnboarding(page);
  await page.goto("/learn/paths/first-notes/objectives/your-first-clean-notes");
  await expect(page).toHaveURL(/\/quest\/[0-9a-f-]{36}$/);
  const objectiveUrl = page.url();
  await expect(
    page.getByRole("heading", { name: "Your First Clean Notes", level: 1 }),
  ).toBeVisible();

  const objectiveNav = page.getByRole("navigation", { name: "Learning Path Objectives" });
  const stages = page.getByRole("navigation", { name: "Objective stages" });
  const mapStage = stages.getByRole("button", { name: "Map", exact: true });
  const workspace = page.getByRole("region", { name: "Objective workspace" });
  const originalLesson = workspace.getByRole("heading", { name: "Play your first note" });
  const practice = workspace.getByRole("button", { name: "Start Practice", exact: true });
  const primarySkill = page
    .getByRole("complementary", { name: "Primary Skill" })
    .getByRole("button", { name: "Open Codex Peek for Finger Placement" });
  const dialog = page.getByRole("dialog", { name: "Finger Placement" });
  const draftLesson = dialog.getByRole("heading", { name: "Clean notes on one string", level: 3 });

  await expect(originalLesson).toBeVisible();
  await expect(practice).toBeEnabled();
  await primarySkill.click();
  await expect(primarySkill).toHaveAttribute("aria-expanded", "true");
  await dialog.getByRole("button", { name: /How to Explore/ }).click();
  await expect(dialog.getByText(/Draft lesson · preview only/)).toBeVisible();
  await expect(dialog.getByLabel("Learning activity")).toHaveValue("su.gf01.f1");
  await expect(draftLesson).toBeVisible();
  await expect(originalLesson).toBeVisible();
  await expect(practice).toBeEnabled();
  await expect(mapStage).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(objectiveUrl);
  await page.screenshot({
    path: testInfo.outputPath("objective-codex-desktop.png"),
    animations: "disabled",
  });

  await primarySkill.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(primarySkill).toBeFocused();
  await expect(primarySkill).toHaveAttribute("aria-expanded", "false");

  await page.setViewportSize({ width: 390, height: 844 });
  await primarySkill.click();
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  await dialog.getByRole("button", { name: /How to Explore/ }).click();
  await expect(draftLesson).toBeVisible();
  const activeReference = dialog.getByRole("button", { name: "Finger Placement", exact: true });
  await expect(activeReference).toHaveAttribute("aria-expanded", "true");
  await page.screenshot({
    path: testInfo.outputPath("objective-codex-phone.png"),
    animations: "disabled",
  });

  await activeReference.click();
  await expect(dialog).toHaveCount(0);
  await expect(primarySkill).toBeFocused();
  await expect(mapStage).toHaveAttribute("aria-pressed", "true");
  await expect(originalLesson).toBeVisible();
  await expect(practice).toBeEnabled();
  await expect(objectiveNav.getByText("0 of 4 complete", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(objectiveUrl);
});
