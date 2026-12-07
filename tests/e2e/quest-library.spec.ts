import { expect, test } from "@playwright/test";

import { expectAccessible, expectNoHorizontalOverflow } from "./helpers/accessibility";
import { completeGuestOnboarding } from "./helpers/player-flow";

test("an Objective bookmark preserves the Journey across setup and stays out of the Quest Library", async ({
  page,
}) => {
  const bookmark = "/learn/paths/first-notes/objectives/play-frere-jacques";
  let savedObjectives = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/rpc/save_generated_quest_journey")) savedObjectives++;
  });

  await page.goto(bookmark);
  await expect(page.getByRole("heading", { name: "Connect Your Notes" })).toBeVisible();
  const setup = page.getByRole("link", { name: "Set up a Player" });
  await expect(setup).toBeVisible();
  expect(savedObjectives).toBe(0);
  await setup.click();
  await expect(page).toHaveURL(
    (url) => url.pathname === "/onboarding" && url.searchParams.get("next") === bookmark,
  );
  await completeGuestOnboarding(page);
  await page.getByRole("link", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/\/quest\/[0-9a-f-]+$/);
  await expect(page.getByRole("heading", { name: "Connect Your Notes" })).toBeVisible();
  const objectiveJourney = page.url();
  expect(savedObjectives).toBe(1);

  const showPages = page.getByRole("button", { name: "Show Learning Support" });
  if (await showPages.isVisible()) await showPages.click();
  await page.getByRole("link", { name: "Open or link a Workbook" }).click();
  await expect(page.getByRole("heading", { name: "Connect Your Notes" })).toBeVisible();
  await page.getByRole("button", { name: "Quick Note", exact: true }).click();
  const linkPage = page.getByRole("button", { name: "Link current page", exact: true });
  await expect(linkPage).toBeEnabled();
  await linkPage.click();
  await expect(page.getByText("Page linked to this Objective.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Return to Objective" }).click();
  await expect(page).toHaveURL(objectiveJourney);

  const practice = page.getByRole("region", { name: "Objective practice" });
  await practice.getByRole("button", { name: "Start Practice", exact: true }).click();
  await expect(practice.getByRole("region", { name: "Session lifecycle" })).toBeVisible();

  await page.goto("/generate");
  await page.getByRole("button", { name: "Generate Quest" }).click();
  const standaloneTitle = await page.locator("#generated-quest-title").innerText();
  await page.getByRole("button", { name: "Save Quest" }).click();
  await expect(page.getByRole("link", { name: "View Saved Quests" })).toBeVisible();
  await page.goto("/quests");
  await expect(page.getByRole("heading", { name: standaloneTitle })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Connect Your Notes" })).toHaveCount(0);
  await expect(
    page.getByRole("status").filter({ hasText: "Showing 1 of 1 loaded Quests" }),
  ).toBeVisible();
  await page.goto("/history");
  const attempt = page.getByRole("article").filter({ hasText: "Connect Your Notes" });
  await expect(attempt.getByRole("link", { name: "Continue practice" })).toBeVisible();
  await page.goto("/learn/paths/first-notes");
  const resume = page.getByRole("link", { name: "Resume Objective: Connect Your Notes" });
  await expect(resume).toHaveAttribute("href", bookmark);
  await resume.click();
  await expect(page).toHaveURL(objectiveJourney);
  await expect(practice.getByRole("region", { name: "Session lifecycle" })).toBeVisible();
  if (await showPages.isVisible()) await showPages.click();
  await page.getByRole("button", { name: /^Preview Quick Notes ·/ }).click();
  await expect(
    page
      .getByRole("region", { name: "Explore page reference" })
      .getByRole("article", { name: "Workbook page display" }),
  ).toBeVisible();
  await expect(page).toHaveURL(objectiveJourney);
});

test("Saved and Active Quests remain actionable, archivable, and separate from History", async ({
  page,
}) => {
  await completeGuestOnboarding(page);
  await page.goto("/generate");
  await page.getByRole("button", { name: "Generate Quest" }).click();
  const savedTitle = await page.locator("#generated-quest-title").innerText();
  await page.getByRole("button", { name: "Save Quest" }).click();
  await expect(page.getByRole("link", { name: "View Saved Quests" })).toBeVisible();

  await page.getByRole("button", { name: "Generate Another" }).click();
  const activeTitle = await page.locator("#generated-quest-title").innerText();
  await page.getByRole("button", { name: "Start Quest" }).click();
  await expect(page).toHaveURL(/\/quest\/[0-9a-f-]+$/);
  const activeQuestId = new URL(page.url()).pathname.split("/").at(-1)!;

  await page.goto("/quests");
  const savedSection = page.getByRole("region", { name: "Saved", exact: true });
  const activeSection = page.getByRole("region", { name: "Active", exact: true });
  const savedCard = savedSection.getByRole("article").filter({ hasText: savedTitle });
  const activeCard = activeSection.getByRole("article").filter({ hasText: activeTitle });
  await expect(savedCard.getByRole("heading", { name: savedTitle, exact: true })).toBeVisible();
  await expect(activeCard.getByRole("heading", { name: activeTitle, exact: true })).toBeVisible();
  await expectAccessible(page, "Saved Quest library");
  await expectNoHorizontalOverflow(page);

  const openSavedQuest = savedCard.getByRole("link", { name: "Open Quest" });
  const savedHref = await openSavedQuest.getAttribute("href");
  const savedQuestId = savedHref?.match(/(?:\/quest\/|\/workshop\?quest=)([0-9a-f-]{36})$/)?.[1];
  expect(savedQuestId).toBeTruthy();
  expect(savedQuestId).not.toBe(activeQuestId);
  await openSavedQuest.click();
  const information = page.getByRole("complementary", { name: "Workspace information" });
  const activity = information.locator("summary").filter({ hasText: /^Practice Activity/ });
  const sessions = information.getByRole("region", { name: "Recent Sessions" });
  await expect(activity).toContainText("0 Sessions");
  await activity.click();
  await expect(sessions.getByText("No Sessions yet.")).toBeVisible();
  const libraryLink = page
    .getByRole("navigation", { name: "Quest destinations" })
    .getByRole("link", { name: /Saved Quests/ });
  await libraryLink.click();
  await activeCard.getByRole("link", { name: "Continue Quest" }).click();
  await expect(page).toHaveURL(new RegExp(`(?:/quest/|/workshop\\?quest=)${activeQuestId}$`));
  await libraryLink.click();

  await savedCard.getByRole("button", { name: `Archive ${savedTitle}` }).click();
  await expect(page.getByRole("heading", { name: "Archived" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: activeTitle })).toBeVisible();
  await expect(page.locator(`a[href$="${savedQuestId}"]`)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "View all Saved Quests" })).toBeVisible();
  await page.goto("/quests");
  await page
    .getByRole("region", { name: "Archived", exact: true })
    .getByRole("button", { name: `Restore ${savedTitle}` })
    .click();
  await expect(page.getByRole("heading", { name: "Saved" })).toBeVisible();

  await page.goto(`/quest/${activeQuestId}`);
  await page.getByRole("button", { name: "Start Practice" }).click();
  await expect(page).toHaveURL(/\/session\/[0-9a-f-]+$/);
  const firstSessionId = new URL(page.url()).pathname.split("/").at(-1)!;
  await page.goto(`/quest/${activeQuestId}`);
  await expect(activity.locator("small")).toHaveText("1 Session · Resume available");
  const continuePractice = sessions.getByRole("link", { name: "Continue Practice", exact: true });
  await expect(continuePractice).toHaveAttribute("href", `/session/${firstSessionId}`);
  await page.getByRole("button", { name: "Practice Again" }).click();
  await expect(page).toHaveURL(/\/session\/[0-9a-f-]+$/);
  const secondSessionId = new URL(page.url()).pathname.split("/").at(-1)!;
  expect(secondSessionId).not.toBe(firstSessionId);
  await page.goto(`/quest/${activeQuestId}`);
  await expect(activity).toContainText("2 Sessions");
  await expect(continuePractice).toHaveCount(2);
  for (const sessionId of [firstSessionId, secondSessionId]) {
    await expect(sessions.locator(`a[href="/session/${sessionId}"]`)).toHaveAccessibleName(
      "Continue Practice",
    );
  }

  await page.goto("/history");
  await expect(page.getByText(activeTitle).first()).toBeVisible();
});
