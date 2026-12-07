import { expect, test, type Page } from "@playwright/test";

import { completeGuestOnboarding } from "./helpers/player-flow";

const firstBookmark = "/learn/paths/first-notes/objectives/your-first-clean-notes";
const secondBookmark = "/learn/paths/first-notes/objectives/find-a-steady-pulse";
const savedJourneyRoute = /\/quest\/[0-9a-f-]{36}$/;

async function openFirstObjective(page: Page) {
  await completeGuestOnboarding(page, "NEW_TO_GUITAR");
  await page.goto(firstBookmark);
  await expect(page).toHaveURL(savedJourneyRoute);
  await expect(
    page.getByRole("heading", { name: "Your First Clean Notes", level: 1 }),
  ).toBeVisible();
  return {
    objectiveUrl: page.url(),
    footer: page.getByRole("navigation", { name: "Objective navigation", exact: true }),
    stages: page.getByRole("navigation", { name: "Objective stages", exact: true }),
    progress: page.getByRole("navigation", { name: "Learning Path Objectives", exact: true }),
  };
}

test("footer stage changes preserve the Journey and Next Objective opens its own durable bookmark", async ({
  page,
}) => {
  const { objectiveUrl, footer, stages, progress } = await openFirstObjective(page);
  let lifecycleWrites = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.endsWith("/rpc/transition_quest_journey"))
      lifecycleWrites++;
  });

  await expect(
    footer.getByRole("link", { name: "Practice Objective", exact: true }),
  ).toHaveAttribute("href", "#objective-practice");
  await expect(progress.getByText("0 of 4 complete", { exact: true })).toBeVisible();
  const objectives = progress.locator("details");
  await expect(objectives).not.toHaveAttribute("open", "");
  await objectives.locator("summary").click();
  await expect(progress.getByRole("link", { name: /Find a Steady Pulse/ })).toHaveAttribute(
    "href",
    secondBookmark,
  );
  await objectives.locator("summary").click();
  await footer.getByRole("button", { name: "Explore this Objective", exact: true }).click();
  await expect(stages.getByRole("button", { name: "Explore", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page).toHaveURL(objectiveUrl);
  await expect(footer.getByRole("button", { name: "Return to Map", exact: true })).toBeEnabled();
  await footer.getByRole("button", { name: "Continue to Craft", exact: true }).click();
  await expect(stages.getByRole("button", { name: "Craft", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page).toHaveURL(objectiveUrl);
  await expect(footer.getByRole("link", { name: "Complete Objective", exact: true })).toHaveCount(
    0,
  );
  await footer.getByRole("button", { name: "Return to Explore", exact: true }).click();
  await footer.getByRole("button", { name: "Return to Map", exact: true }).click();
  await expect(stages.getByRole("button", { name: "Map", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page).toHaveURL(objectiveUrl);
  await expect(progress.getByText("0 of 4 complete", { exact: true })).toBeVisible();
  expect(lifecycleWrites).toBe(0);

  const next = footer.getByRole("link", { name: "Next Objective", exact: true });
  await expect(next).toHaveAttribute("href", secondBookmark);
  await next.click();
  await expect(page.getByRole("heading", { name: "Find a Steady Pulse", level: 1 })).toBeVisible();
  await expect(page).toHaveURL(savedJourneyRoute);
  const nextUrl = page.url();
  expect(nextUrl).not.toBe(objectiveUrl);
  await expect(progress.getByText("0 of 4 complete", { exact: true })).toBeVisible();
  await page.goto(secondBookmark);
  await expect(page).toHaveURL(nextUrl);
  await page.goto(firstBookmark);
  await expect(page).toHaveURL(objectiveUrl);
});

test("active inline practice keeps stage, path and lifecycle actions from leaving the Session", async ({
  page,
}) => {
  const { objectiveUrl, footer, stages, progress } = await openFirstObjective(page);
  const practice = page.getByRole("region", { name: "Objective practice", exact: true });
  await practice.getByRole("button", { name: "Start Practice", exact: true }).click();
  await expect(practice.getByRole("button", { name: "End Session", exact: true })).toBeVisible();
  await expect(
    footer.getByRole("button", { name: "Explore this Objective", exact: true }),
  ).toBeDisabled();
  await expect(stages.getByRole("button", { name: "Explore", exact: true })).toBeDisabled();
  await expect(stages.getByRole("button", { name: "Craft", exact: true })).toBeDisabled();
  await expect(
    footer.getByRole("link", { name: "Practice Objective", exact: true }),
  ).toBeDisabled();
  await expect(footer.getByRole("link", { name: "Next Objective", exact: true })).toHaveCount(0);
  await progress.locator("summary").click();
  await expect(progress.getByRole("link", { name: /Find a Steady Pulse/ })).toHaveCount(0);
  await expect(progress.getByText("Find a Steady Pulse", { exact: false })).toBeVisible();

  await page
    .locator("summary")
    .filter({ hasText: /^Journey options$/ })
    .click();
  await expect(
    page.getByRole("button", { name: "Conclude Objective", exact: true }),
  ).toBeDisabled();
  await expect(page.getByRole("button", { name: "Archive Objective", exact: true })).toBeDisabled();
  await expect(practice.getByRole("region", { name: "Session lifecycle" })).toBeVisible();
  await expect(stages.getByRole("button", { name: "Map", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(progress.getByText("0 of 4 complete", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(objectiveUrl);
});

test("RPG Journey options restore the archived state and explicitly reopen the same Quest", async ({
  page,
}) => {
  await completeGuestOnboarding(page);
  await page.goto("/generate");
  await page.getByRole("button", { name: "Generate Quest", exact: true }).click();
  await expect(page.locator("#generated-quest-title")).toBeVisible();
  await page.getByRole("button", { name: "Start Quest", exact: true }).click();
  await expect(page).toHaveURL(savedJourneyRoute);
  const questUrl = page.url();
  const overview = page.getByLabel("Quest overview", { exact: true });
  const navigation = page.getByRole("navigation", { name: "Quest navigation", exact: true });

  await expect(overview.getByText("In progress", { exact: true })).toBeVisible();
  await navigation.getByRole("button", { name: "Explore this Quest", exact: true }).click();
  await expect(
    navigation.getByRole("button", { name: "Return to Map", exact: true }),
  ).toBeEnabled();
  const summary = page.locator("summary").filter({ hasText: /^Journey options$/ });
  const actions = summary.locator("..");
  await summary.click();
  await actions.getByRole("button", { name: "Conclude Quest", exact: true }).click();
  await expect(overview.getByText("Concluded", { exact: true })).toBeVisible();
  await actions.getByRole("button", { name: "Archive Quest", exact: true }).click();
  await expect(overview.getByText("Archived", { exact: true })).toBeVisible();
  await expect(navigation).toBeHidden();
  await expect(page.getByRole("button", { name: "Start Practice", exact: true })).toHaveCount(0);

  await actions.getByRole("button", { name: "Restore Quest", exact: true }).click();
  await expect(overview.getByText("Concluded", { exact: true })).toBeVisible();
  await expect(
    navigation.getByRole("button", { name: "Return to Map", exact: true }),
  ).toBeEnabled();
  await actions.getByRole("button", { name: "Reopen Quest", exact: true }).click();
  await expect(overview.getByText("In progress", { exact: true })).toBeVisible();
  await actions.getByRole("button", { name: "Stop Quest", exact: true }).click();
  await expect(overview.getByText("Stopped", { exact: true })).toBeVisible();
  await actions.getByRole("button", { name: "Reopen Quest", exact: true }).click();
  await expect(overview.getByText("In progress", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(questUrl);
});
