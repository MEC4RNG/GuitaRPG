import { expect, type Page } from "@playwright/test";

export async function completeGuestOnboarding(
  page: Page,
  experience: "NEW_TO_GUITAR" | "SOME_EXPERIENCE" | "EXPERIENCED" = "SOME_EXPERIENCE",
) {
  if (new URL(page.url()).pathname !== "/onboarding") await page.goto("/onboarding");
  const heading = page.getByRole("heading", { name: "Set your starting point." });
  const retry = page.getByRole("button", { name: "Retry Player setup" });

  await expect(heading.or(retry)).toBeVisible({ timeout: 30_000 });
  if (await retry.isVisible()) {
    await retry.click();
    await expect(heading).toBeVisible({ timeout: 30_000 });
  }
  await page
    .getByLabel(/Experience background|How much guitar have you played/)
    .selectOption(experience);
  const practiceSettings = page
    .locator("details:not([open]) > summary")
    .filter({ hasText: "Practice settings" });
  if (await practiceSettings.isVisible()) await practiceSettings.click();
  await page.getByLabel("Typical session length (minutes)").fill("20");
  await page.getByLabel("Challenge preference").selectOption("BALANCED");
  await page.getByLabel("Preferred tuning").selectOption({ label: "Standard Tuning" });
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.getByText("PLAYER READY")).toBeVisible();
}

export async function generateAndStartPractice(page: Page) {
  await page.goto("/generate");
  await page.getByRole("button", { name: "Generate Quest" }).click();
  await expect(page.locator("#generated-quest-title")).toBeVisible();
  await page.getByRole("button", { name: "Start Quest" }).click();
  await expect(page).toHaveURL(/\/quest\/[0-9a-f-]+$/, { timeout: 15_000 });
  await page.getByRole("button", { name: "Start Practice" }).click();
  await expect(page).toHaveURL(/\/session\/[0-9a-f-]+$/, { timeout: 15_000 });
  return new URL(page.url()).pathname.split("/").at(-1)!;
}
