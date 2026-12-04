import { expect, test } from "@playwright/test";

import { expectAccessible, expectNoHorizontalOverflow } from "./helpers/accessibility";
import { completeGuestOnboarding } from "./helpers/player-flow";

const dashboard = "/prototype/studio-atlas/home";
const cleanNotes = "/learn/paths/first-notes/objectives/your-first-clean-notes";

test("the beginner dashboard offers optional preparation and resumes a saved Objective", async ({
  page,
}) => {
  await completeGuestOnboarding(page, "NEW_TO_GUITAR");
  await page.goto(dashboard);

  const start = page.getByRole("region", { name: "Start with your guitar" });
  await expect(start.getByRole("link", { name: "Get Ready to Play" })).toHaveAttribute(
    "href",
    "/learn/get-ready-to-play",
  );
  await expect(start.getByRole("link", { name: "Play Your First Melody" })).toHaveAttribute(
    "href",
    "/learn/paths/first-notes",
  );
  await expect(start.getByRole("link", { name: "Skip beginner instruction" })).toHaveAttribute(
    "href",
    "/learn/paths",
  );
  await expect(start.getByRole("link", { name: /quest/i })).toHaveCount(0);
  await expectNoHorizontalOverflow(page);

  await page.goto(cleanNotes);
  await expect(page).toHaveURL(/\/quest\/[0-9a-f-]{36}$/);
  const savedObjective = page.url();
  await expect(
    page.getByRole("heading", { name: "Your First Clean Notes", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".topbar__location").getByText("Learning Objective")).toBeVisible();
  const applicationNav = page.getByRole("navigation", { name: "Application navigation" });
  await expect(applicationNav.getByRole("link", { name: "Learning Paths" })).toHaveAttribute(
    "aria-current",
    "page",
  );

  await page.goto(dashboard);
  const resume = page.getByRole("region", { name: "Play Your First Melody", exact: true });
  await expect(resume.getByText("Current Objective · Your First Clean Notes")).toBeVisible();
  await expect(resume.getByRole("progressbar")).toHaveAttribute("value", "0");
  await expect(resume.getByText("0 of 4 Objectives completed")).toBeVisible();
  await expect(resume.getByRole("heading", { name: "Recent learning activity" })).toBeVisible();
  const continuePath = resume.getByRole("link", { name: "Continue Learning Path" });
  await expect(continuePath).toHaveAttribute("href", cleanNotes);
  await page.setViewportSize({ width: 320, height: 700 });
  await expectNoHorizontalOverflow(page);
  await expectAccessible(page, "Returning Player Learning Path dashboard");
  await continuePath.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(savedObjective);
  await expect(page.locator(".topbar__location").getByText("Learning Objective")).toBeVisible();
  const mobileNav = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(mobileNav.getByRole("link", { name: "Quests" })).not.toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("an experienced new Player can go straight to learning tools and RPG Mode", async ({
  page,
}) => {
  await completeGuestOnboarding(page, "EXPERIENCED");
  await page.goto(dashboard);
  const tools = page.getByRole("navigation", { name: "Learning and RPG tools" });
  await expect(tools.getByRole("link", { name: "Learning Paths" })).toHaveAttribute(
    "href",
    "/learn/paths",
  );
  await expect(tools.getByRole("link", { name: "Practice" })).toHaveAttribute("href", "/training");
  await expect(tools.getByRole("link", { name: "Skills" })).toHaveAttribute("href", "/skills");
  await expect(tools.getByRole("link", { name: "Codex" })).toHaveAttribute("href", "/codex");
  await expect(tools.getByRole("link", { name: "Workshop" })).toHaveAttribute("href", "/workshop");
  await expect(tools.getByRole("link", { name: "RPG Mode" })).toHaveAttribute("href", "/quests");
  await expect(tools.getByRole("link", { name: "Generate Quest" })).toHaveAttribute(
    "href",
    "/generate",
  );
  await expect(page.getByRole("region", { name: "Start with your guitar" })).toHaveCount(0);
  const expand = page.getByRole("button", { name: "Show full dashboard" });
  if (await expand.isVisible()) await expand.click();
  await expect(page.getByRole("link", { name: "Explore today's challenge" })).toHaveAttribute(
    "href",
    "/generate?daily=1",
  );
});
