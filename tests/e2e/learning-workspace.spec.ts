import { expect, test, type Locator, type Page } from "@playwright/test";

import { expectNoHorizontalOverflow } from "./helpers/accessibility";
import { completeGuestOnboarding } from "./helpers/player-flow";

async function openFirstObjective(page: Page) {
  await completeGuestOnboarding(page, "NEW_TO_GUITAR");
  await page.goto("/learn/paths/first-notes/objectives/your-first-clean-notes");
  await expect(
    page.getByRole("heading", { name: "Your First Clean Notes", level: 1 }),
  ).toBeVisible();
  return {
    rail: page.getByRole("complementary", { name: "Workspace information", exact: true }),
    workspace: page.getByRole("region", { name: "Objective workspace", exact: true }),
  };
}

function practiceActivity(rail: Locator) {
  return rail.locator("summary").filter({ hasText: /^Practice Activity/ });
}

test("First Notes keeps a three-column workspace with independent disclosures and one reference view", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const { rail, workspace } = await openFirstObjective(page);
  const objective = rail.locator("summary").filter({ hasText: /^Objective$/ });
  const skills = rail.locator("summary").filter({ hasText: /^Skills$/ });
  const requirements = rail.locator("summary").filter({ hasText: /^Requirements$/ });
  const goal = rail.getByText(/Make the open, second-fret and fourth-fret notes ring clearly/);
  const criterion = rail.getByText("Make the open high E, fret 2 and fret 4 each ring clearly.");
  const primary = rail
    .getByRole("complementary", { name: "Primary Skill", exact: true })
    .getByRole("button", { name: "Open Codex Peek for Finger Placement" });
  const concept = rail.getByRole("button", { name: "Open Codex Peek for Melody", exact: true });
  const sessions = rail.getByRole("region", { name: "Recent Sessions", exact: true });

  await expect(goal).toBeHidden();
  await expect(criterion).toBeHidden();
  await expect(primary).toBeVisible();
  await objective.click();
  await requirements.click();
  await expect(goal).toBeVisible();
  await expect(criterion).toBeVisible();
  await expect(rail.getByRole("button", { name: "Open Codex Peek for String Set" })).toBeVisible();
  await skills.click();
  await expect(primary).toBeHidden();
  await expect(goal).toBeVisible();
  await expect(criterion).toBeVisible();
  await skills.click();
  await objective.click();
  await requirements.click();

  await expect(practiceActivity(rail)).toContainText("0 Sessions");
  await expect(sessions).toBeHidden();
  await practiceActivity(rail).click();
  await expect(sessions.getByText(/No Sessions yet/)).toBeVisible();
  await practiceActivity(rail).click();
  await expect(sessions).toBeHidden();

  const before = page.getByRole("button", { name: "Before You Begin", exact: true });
  const support = page.getByRole("complementary", { name: "Learning Support", exact: true });
  const preparation = page.getByRole("dialog", { name: "Before You Begin", exact: true });
  const recording = workspace.getByRole("region", { name: "Objective recording", exact: true });
  await recording.getByRole("button", { name: "Synthesized example", exact: true }).click();
  const bpm = recording.getByRole("spinbutton", { name: "Practice BPM", exact: true });
  await bpm.fill("74");
  await bpm.press("Enter");
  await expect(support).toBeVisible();
  const [left, middle, right] = await Promise.all([
    rail.boundingBox(),
    workspace.boundingBox(),
    support.boundingBox(),
  ]);
  if (!left || !middle || !right) throw new Error("The three workspace columns must be rendered");
  expect(left.x + left.width).toBeLessThanOrEqual(middle.x);
  expect(middle.x + middle.width).toBeLessThanOrEqual(right.x);
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath("workspace-three-columns.png") });

  await before.click();
  await expect(preparation).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(before).toBeFocused();
  await primary.click();
  const fingerReference = page.getByRole("dialog", { name: "Finger Placement", exact: true });
  const melodyReference = page.getByRole("dialog", { name: "Melody", exact: true });
  await expect(fingerReference).toBeVisible();
  await expect(preparation).toBeHidden();
  await concept.click();
  await expect(fingerReference).toBeHidden();
  await expect(melodyReference).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await expect(concept).toHaveAttribute("aria-expanded", "true");
  await concept.press("Enter");
  await expect(melodyReference).toBeHidden();
  await expect(concept).toBeFocused();
  await expect(preparation).toBeHidden();
  await expect(support).toBeVisible();
  await expect(bpm).toHaveValue("74");
  await expect(
    recording.getByRole("button", { name: "Synthesized example", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  await page.setViewportSize({ width: 320, height: 700 });
  await expect(workspace.getByRole("heading", { name: "Play your first note" })).toBeVisible();
  await expect(workspace.getByRole("table").first()).toBeVisible();
  const canvas = await workspace.boundingBox();
  const information = await rail.boundingBox();
  if (!canvas || !information) throw new Error("The mobile workspace and disclosures must render");
  expect(canvas.y + canvas.height).toBeLessThanOrEqual(information.y);
  await expectNoHorizontalOverflow(page);
  await workspace.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("workspace-320px.png") });
});

test("Practice Activity retains session and Workbook links for the same Objective", async ({
  page,
}) => {
  const { rail, workspace } = await openFirstObjective(page);
  await workspace.getByRole("button", { name: "Start Practice", exact: true }).click();
  await expect(workspace.getByRole("button", { name: "End Session", exact: true })).toBeVisible();
  await page.reload();

  const activity = practiceActivity(rail);
  const sessions = rail.getByRole("region", { name: "Recent Sessions", exact: true });
  await expect(activity).toContainText("1 Session");
  await expect(activity).toContainText("Resume available");
  await expect(sessions.getByText("In progress", { exact: true })).toBeVisible();
  const resume = sessions.getByRole("link", { name: "Continue Practice", exact: true });
  await expect(resume).toHaveAttribute("href", /^\/session\/[0-9a-f-]{36}$/);
  const sessionHref = await resume.getAttribute("href");
  const workbookHref = await sessions
    .getByRole("link", { name: "Session Workbook", exact: true })
    .getAttribute("href");
  expect(workbookHref).toBeTruthy();
  const workbook = new URL(workbookHref!, page.url());
  expect(workbook.pathname).toBe("/workbooks");
  expect(workbook.searchParams.get("session")).toBe(sessionHref?.split("/").at(-1));
});
