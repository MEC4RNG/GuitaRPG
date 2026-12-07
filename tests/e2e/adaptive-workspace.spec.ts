import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectAccessible, expectNoHorizontalOverflow } from "./helpers/accessibility";
import { completeGuestOnboarding } from "./helpers/player-flow";

const firstObjective = "/learn/paths/first-notes/objectives/your-first-clean-notes";

function controls(page: Page) {
  const stages = page.getByRole("navigation", { name: "Objective stages", exact: true });
  const information = page.getByRole("complementary", { name: "Workspace information" });
  const panel = page.getByRole("complementary", { name: "Notes and references" });
  return {
    stages,
    information,
    panel,
    workspace: page.getByRole("region", { name: "Objective workspace", exact: true }),
  };
}

async function enterStage(page: Page, label: "Map" | "Explore" | "Craft") {
  const button = controls(page).stages.getByRole("button", { name: label, exact: true });
  if ((await button.getAttribute("aria-pressed")) !== "true") await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
}

async function revealPanel(page: Page) {
  const { panel } = controls(page);
  await showIfCollapsed(
    panel,
    page.getByRole("button", { name: "Show notes and references", exact: true }),
  );
  return panel;
}

async function showIfCollapsed(panel: Locator, toggle: Locator) {
  await expect(async () => {
    if (!(await panel.isVisible()) && (await toggle.isVisible()))
      await toggle.click({ timeout: 1200 });
    await expect(panel).toBeVisible({ timeout: 1200 });
  }).toPass({ timeout: 8000 });
}

async function createPage(page: Page, title: string, fromPrompt = false) {
  const { information } = controls(page);
  const trigger = fromPrompt ? "Create Workbook Page" : "Add page to Finger Placement";
  if (!fromPrompt) {
    const components = information.getByRole("button", { name: "Show components", exact: true });
    if (await components.isVisible()) await components.click();
  }
  await information.getByRole("button", { name: trigger, exact: true }).click();
  const dialog = page.getByRole("dialog", { name: trigger, exact: true });
  await dialog.getByRole("textbox", { name: "Page title" }).fill(title);
  await dialog.getByRole("button", { name: "Save page", exact: true }).click();
  await dialog.getByRole("button", { name: "Done", exact: true }).click();
}

test("320px workspace keeps scoped navigation compact through all three stages", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "small-phone", "Exercises the configured 320px viewport.");
  await completeGuestOnboarding(page, "NEW_TO_GUITAR");
  await page.goto(`${firstObjective}?stage=map`);
  const { stages, workspace, information } = controls(page);
  const title = page.getByRole("heading", { name: "Your First Clean Notes", level: 1 });
  const path = page.getByRole("navigation", { name: "Learning Path Objectives", exact: true });
  const pathReturn = path.getByRole("link", { name: "Play Your First Melody path overview" });

  await expect(title).toBeVisible();
  for (const stage of ["Map", "Explore", "Craft"] as const) {
    await enterStage(page, stage);
    const [headingBox, stagesBox, canvasBox] = await Promise.all([
      title.boundingBox(),
      stages.boundingBox(),
      workspace.boundingBox(),
    ]);
    if (!headingBox || !stagesBox || !canvasBox) throw new Error("Workspace controls must render");
    expect(headingBox.y).toBeLessThan(stagesBox.y);
    expect(stagesBox.height).toBeGreaterThanOrEqual(44);
    expect(stagesBox.height).toBeLessThanOrEqual(68);
    expect(canvasBox.y - headingBox.y).toBeLessThanOrEqual(230);
    await expect(pathReturn).toBeVisible();
    await expectNoHorizontalOverflow(page);
  }

  const journeyUrl = page.url();
  await expect(page.getByRole("link", { name: "Open Objective in Workshop" })).toBeHidden();
  await information
    .locator("summary")
    .filter({ hasText: /^Objective$/ })
    .click();
  await expect(
    information.getByRole("link", { name: "Open Objective in Workshop", exact: true }),
  ).toHaveAttribute("href", /\/workshop\?quest=[0-9a-f-]{36}/);
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  const menu = page.getByRole("dialog", { name: "Navigation menu", exact: true });
  for (const destination of ["Workshop", "Workbooks", "Codex", "Learning Paths", "Quest Library"]) {
    await expect(menu.getByRole("link", { name: destination, exact: true })).toBeVisible();
  }
  await menu.getByRole("button", { name: "Close navigation menu", exact: true }).click();
  await pathReturn.click();
  await expect(page).toHaveURL(/\/learn\/paths\/first-notes/);
  await page.goBack();
  await expect(page).toHaveURL(journeyUrl);
  await expect(stages.getByRole("button", { name: "Craft", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("workspace keeps the selected Workbook reference, stage views, and reader focus", async ({
  page,
}, testInfo) => {
  if (testInfo.project.name === "chromium")
    await page.setViewportSize({ width: 1440, height: 1000 });
  await completeGuestOnboarding(page, "NEW_TO_GUITAR");
  await page.goto(`${firstObjective}?stage=map`);
  const { workspace, information } = controls(page);
  await expect(workspace.getByRole("heading", { name: "Play your first note" })).toBeVisible();
  const journeyUrl = page.url();
  const mapSupport = page.getByRole("complementary", { name: "Learning Support", exact: true });
  const supportToggle = page.getByRole("button", { name: "Show Learning Support", exact: true });
  await showIfCollapsed(mapSupport, supportToggle);
  await expect(
    mapSupport.getByRole("button", { name: "Learning Support", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(mapSupport.locator("audio, table")).toHaveCount(0);
  await mapSupport.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("map-learning-support.png") });

  await enterStage(page, "Explore");
  const panel = await revealPanel(page);
  await expect(panel.getByRole("button", { name: "Notes", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    panel.getByRole("button", { name: "Add to Current Page", exact: true }),
  ).toBeDisabled();
  await expect(information.getByRole("region", { name: "Start exploring" })).toBeVisible();
  const first = "Picking position";
  const second = "Finger placement observations";
  await createPage(page, first, true);
  await createPage(page, second);

  await enterStage(page, "Map");
  await information.getByRole("button", { name: first, exact: true }).click();
  const inline = mapSupport.getByRole("region", { name: "Explore page reference" });
  await expect(inline.getByRole("heading", { name: first, exact: true })).toBeVisible();
  const expand = inline.getByRole("button", { name: "Expand reference", exact: true });
  await expand.scrollIntoViewIfNeeded();
  const startScroll = await page.evaluate(() => window.scrollY);
  await expand.click();
  const modal = page.getByRole("dialog", { name: first, exact: true });
  await expect(modal.getByRole("article", { name: "Workbook page display" })).toBeVisible();
  await expect(modal.getByRole("textbox", { name: "Workbook page document" })).toHaveCount(0);
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => !!document.activeElement?.closest("dialog[open]"))).toBe(true);
  await expectAccessible(page, "Workbook reference reader");
  await page.screenshot({ path: testInfo.outputPath("reference-reader.png") });
  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();
  await expect(expand).toBeFocused();
  await expect
    .poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - startScroll))
    .toBeLessThanOrEqual(2);
  await expand.click();
  await expect(modal).toBeVisible();
  await page.goBack();
  await expect(modal).toBeHidden();
  await expect(expand).toBeFocused();
  await expect(page).toHaveURL(journeyUrl);

  const selector = mapSupport.getByRole("combobox", { name: "Workbook reference", exact: true });
  await selector.selectOption({ label: `Your First Clean Notes · ${second}` });
  await expect(inline.getByRole("heading", { name: second, exact: true })).toBeVisible();
  await enterStage(page, "Explore");
  await expect(panel.getByRole("button", { name: "Notes", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.goto(`${firstObjective}?stage=craft`);
  await expect(page).toHaveURL(journeyUrl);
  await expect(
    controls(page).stages.getByRole("button", { name: "Craft", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await revealPanel(page);
  await expect(panel.getByRole("button", { name: "Reference", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(panel.getByRole("heading", { name: second, exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("craft-reference.png") });
  await enterStage(page, "Map");
  await page.reload();
  await expect(inline.getByRole("heading", { name: second, exact: true })).toBeVisible();

  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((value) =>
      value.includes("sound-uncharted:workspace:v1"),
    );
    if (!key) throw new Error("Workspace preferences were not stored");
    const preferences = JSON.parse(localStorage.getItem(key)!);
    preferences.referencePageId = "5f0e1651-1058-4ea0-ac44-7f3d608ec819";
    localStorage.setItem(key, JSON.stringify(preferences));
  });
  await page.reload();
  await expect(
    mapSupport.getByRole("button", { name: "Learning Support", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(inline).toBeHidden();
  await expectNoHorizontalOverflow(page);
});

test("the starter Workbook reader deep link keeps original audio and tab available", async ({
  page,
}, testInfo) => {
  await page.goto("/workbooks/frere-jacques/listen?reader=1");
  const reader = page.getByRole("dialog");
  await expect(reader.getByRole("table").first()).toBeVisible();
  await expect(reader.locator("audio")).toHaveAttribute("src", "/audio/first-notes/melody.mp3");
  await expect(page.locator("audio")).toHaveCount(1);
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath("starter-reference-reader.png") });
  await reader.getByRole("button", { name: "Close reference reader" }).click();
  await expect(reader).toBeHidden();
  await expect(page.getByRole("button", { name: "Expand reference", exact: true })).toBeFocused();
  await expect(page.locator("audio")).toHaveCount(1);
});
