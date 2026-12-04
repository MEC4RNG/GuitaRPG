import { expect, test } from "@playwright/test";

import { expectNoHorizontalOverflow } from "./helpers/accessibility";
import { completeGuestOnboarding, generateAndStartPractice } from "./helpers/player-flow";

test("critical public navigation works across engines", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "TURN PRACTICE INTO A QUEST." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Generate Quest" })).toHaveAttribute(
    "href",
    "/generate",
  );
  await page.goto("/generate");
  await expect(page).toHaveURL(/\/onboarding\?next=(?:%2F|\/)generate/);
  await expect(page.getByRole("heading", { name: "Set your starting point." })).toBeVisible();
  await page.goto("/codex");
  await page.getByLabel("Search the Codex").fill("Dorian");
  await expect(page.getByRole("link", { name: "Dorian", exact: true })).toHaveAttribute(
    "href",
    "/codex/concepts/dorian",
  );
  await page.goto("/codex/concepts/dorian");
  await expect(page.getByText("CONCEPT", { exact: true })).toBeVisible();
});

test("a long Codex application selection fits a 320px viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/prototype/codex-v2?skill=open_chord_fluency");
  await page.getByRole("button", { name: "Lessons", exact: true }).click();
  const application = page.getByRole("combobox", { name: "Musical application" });
  await application.selectOption({ label: "Controlled chord changes and rhythm" });
  await expect(application).toHaveValue("chord_transitions");
  await expect(page.locator(".cv2-module summary")).toContainText("One-minute clean changes");
  await expectNoHorizontalOverflow(page);
  await application.selectOption("all");
  await expect(application).toHaveValue("all");
});

test("private Player and quest entry work in the supported compatibility runner", async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === "webkit",
    "The local Supabase anonymous Auth stack does not establish a WebKit session; public and responsive WebKit coverage remains required.",
  );
  test.setTimeout(120_000);

  await completeGuestOnboarding(page);
  await page.goto("/profile");
  await page.getByLabel("Display name (optional)").fill("Cross-browser Player");
  await page.getByRole("button", { name: "Save Profile" }).click();
  await expect(page.getByRole("status")).toContainText("Profile saved");

  await page.goto("/training");
  await expect(page.getByLabel("Training target", { exact: true })).toBeVisible({
    timeout: 15_000,
  });

  await generateAndStartPractice(page);
  await page.getByRole("button", { name: "+1 rep" }).click();
  await page.getByRole("button", { name: "End Session" }).click();
  await page.getByRole("link", { name: "Record Result" }).click();
  await page.getByLabel("Challenge fit").selectOption("GOOD_CHALLENGE");
  await page.getByRole("button", { name: "Record Result" }).click();
  await expect(page.getByLabel("Final Result")).toBeVisible();
});
