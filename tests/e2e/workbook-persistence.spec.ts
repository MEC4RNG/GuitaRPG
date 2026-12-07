import { expect, test } from "@playwright/test";

import { expectAccessible, expectNoHorizontalOverflow } from "./helpers/accessibility";
import { completeGuestOnboarding } from "./helpers/player-flow";

test.beforeEach(async ({ page }) => {
  await completeGuestOnboarding(page);
  await page.goto("/workbooks");
  await expect(
    page.getByRole("heading", { name: "Workbooks", level: 1, exact: true }),
  ).toBeVisible();
});

test("Explore appends to the selected Workbook through autosave and preserves notes on retry", async ({
  browser,
  context,
  page,
}, testInfo) => {
  test.setTimeout(90_000);
  await page.goto("/learn/paths/triad-navigator/objectives/build-two-triads");
  const stages = page.getByRole("navigation", { name: "Objective stages" });
  const explore = stages.getByRole("button", { name: "Explore", exact: true });
  await explore.click();
  await expect(explore).toHaveAttribute("aria-pressed", "true");
  const notes = page.getByRole("region", { name: "Objective notes" });
  const openNotes = page.getByRole("button", { name: "Show notes and references", exact: true });
  if (await openNotes.isVisible()) await openNotes.click();
  await expect(notes).toBeVisible();
  const add = notes.getByRole("button", { name: "Add to Current Page" });
  const quick = notes.getByRole("button", { name: "Save as Quick Note" });
  const draft = notes.getByLabel("Practice note");
  await draft.fill("Let the two outer notes ring.");
  await expect(add).toBeDisabled();
  await expect(quick).toBeEnabled();
  await expect(
    notes.getByText("Open a Workbook page in Edit mode to add a note to it."),
  ).toBeVisible();

  const rail = page.getByRole("region", { name: "Explore the Objective" });
  await expect(rail).toBeVisible();
  const showComponents = rail.getByRole("button", { name: "Show components", exact: true });
  if (await showComponents.isVisible()) await showComponents.click();
  const skill = rail.getByRole("button", { name: "String Set", exact: true });
  if ((await skill.getAttribute("aria-expanded")) !== "true") await skill.click();
  await rail.getByRole("button", { name: "Add page to String Set" }).click();
  const create = page.getByRole("dialog", { name: "Add page to String Set" });
  await create.getByLabel("Page title").fill("Practice observations");
  await create.getByRole("button", { name: "Save page", exact: true }).click();
  await create.getByRole("button", { name: "Done", exact: true }).click();
  await rail.getByRole("button", { name: "Practice observations", exact: true }).click();

  const editor = page.locator(".explore-editor");
  const body = editor.getByRole("textbox", { name: "Workbook page document" });
  const mode = editor.getByRole("group", { name: "Explore mode" });
  const display = mode.getByRole("button", { name: "Display", exact: true });
  const status = editor.locator(".workbook-status");
  await expect(notes.getByText("Current page: Practice observations")).toBeVisible();
  await expect(add).toBeEnabled();

  const saveEndpoint = "**/rest/v1/rpc/save_player_workbook_page_v1";
  let pageId = "";
  let finishEdit = () => {};
  const holdEdit = new Promise<void>((resolve) => (finishEdit = resolve));
  await page.route(
    saveEndpoint,
    async (route) => {
      pageId = route.request().postDataJSON().p_page_id;
      await holdEdit;
      await route.continue();
    },
    { times: 1 },
  );
  try {
    await body.locator("p").first().click();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await page.keyboard.insertText("My original workbook content.");
    await expect(status).toHaveText("Saving");
    await expect(add).toBeDisabled();
    await expect(display).toBeDisabled();
    const information = page.getByRole("complementary", { name: "Workspace information" });
    const reference = information.getByRole("button", {
      name: "Open Codex Peek for Triad Construction",
      exact: true,
    });
    await reference.click({ timeout: 8000 });
    const peek = page.getByRole("dialog", { name: "Triad Construction", exact: true });
    await expect(peek.getByRole("status")).toHaveText(
      "Finish your current save or practice to open the full page.",
    );
    await expect(peek.getByRole("link", { name: "Open Full Codex Entry" })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(peek).toBeHidden();
    await expect(reference).toBeFocused();
    await expect(status).toHaveText("Saving");
    await expect(body).toContainText("My original workbook content.");
    await expect(draft).toHaveValue("Let the two outer notes ring.");
  } finally {
    finishEdit();
  }
  await expect(status).toHaveText("Saved");
  expect(pageId).toMatch(/^[0-9a-f-]{36}$/);

  let appendRequest = "";
  await page.route(
    saveEndpoint,
    async (route) => {
      appendRequest = route.request().postDataJSON().p_request_id;
      const accepted = await route.fetch();
      expect(accepted.ok()).toBeTruthy();
      expect((await accepted.json()).status).toBe("accepted");
      await route.abort("failed");
    },
    { times: 1 },
  );
  await add.click();
  await expect(notes.getByRole("status")).toContainText("could not be confirmed");
  await expect(draft).toHaveValue("Let the two outer notes ring.");
  await expect(quick).toBeDisabled();
  const retry = notes.getByRole("button", { name: "Retry Add to Current Page" });
  const replay = page.waitForRequest((request) =>
    request.url().endsWith("/save_player_workbook_page_v1"),
  );
  await retry.click();
  expect((await replay).postDataJSON().p_request_id).toBe(appendRequest);
  await expect(notes.getByRole("status")).toHaveText("Added to Practice observations.");
  await expect(body.getByText("Let the two outer notes ring.", { exact: true })).toHaveCount(1);
  await expect(body).toContainText("My original workbook content.");

  const otherContext = await browser.newContext({ storageState: await context.storageState() });
  try {
    const other = await otherContext.newPage();
    await other.goto(`/workbooks?page=${pageId}`);
    await other.getByRole("button", { name: "Edit", exact: true }).click();
    await other.getByLabel("Page title", { exact: true }).fill("Updated on another device");
    await expect(other.locator(".workbook-status")).toHaveText("Unsaved changes");
    await expect(other.locator(".workbook-status")).toHaveText("Saved");
  } finally {
    await otherContext.close();
  }
  await draft.fill("Compare the third at both frets.");
  await add.click();
  await expect(notes.getByRole("status")).toContainText("This page changed elsewhere.");
  await expect(draft).toHaveValue("Compare the third at both frets.");
  await expect(editor.getByLabel("Page title")).toHaveValue("Updated on another device");
  await retry.click();
  await expect(notes.getByRole("status")).toContainText("Added to");
  await expect(body).toContainText("Compare the third at both frets.");

  await display.click();
  const readable = editor.getByRole("article", { name: "Workbook page display" });
  await expect(readable).toContainText("My original workbook content.");
  await expect(readable).toContainText("Compare the third at both frets.");
  await expect(body).toBeHidden();
  await expect(rail).toBeVisible();
  const workbookHeader = editor.locator(".workbook-prototype > header").first();
  await workbookHeader.screenshot({ path: testInfo.outputPath("explore-workbook-display.png") });
  await draft.fill("A draft while reading the page.");
  await expect(add).toBeDisabled();
  await expect(quick).toBeEnabled();
  await page.reload();
  await expect(display).toHaveAttribute("aria-pressed", "true");
  await expect(readable).toContainText("Compare the third at both frets.");
  await mode.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(body).toContainText("My original workbook content.");
  await expect(draft).toHaveValue("A draft while reading the page.");
  await expect(add).toBeEnabled();
  await quick.click();
  await expect(notes.getByRole("status")).toHaveText("Saved in Quick Notes.");
  await expect(notes.getByRole("link", { name: "A draft while reading the page." })).toBeVisible();
  await expect(body).not.toContainText("A draft while reading the page.");
  await expectNoHorizontalOverflow(page);
  await workbookHeader.screenshot({ path: testInfo.outputPath("explore-workbook-edit.png") });
  await notes.screenshot({ path: testInfo.outputPath("explore-quick-notes.png") });
});

test("a Workbook link opens the chosen book and a stale link leaves the shelf unselected", async ({
  page,
}) => {
  const desktop = (page.viewportSize()?.width ?? 0) >= 1024;
  const rail = page.getByRole("complementary", { name: "Primary navigation" });
  const headerLinks = page.getByRole("navigation", { name: "Application navigation" });
  if (desktop) await expect(rail).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept("Linked Workbook"));
  await page.getByRole("button", { name: "New Workbook" }).click();
  await expect(page.getByRole("heading", { name: "Linked Workbook" })).toBeVisible();
  if (desktop) {
    await expect(rail).toBeHidden();
    await expect(headerLinks).toBeVisible();
    await page.getByRole("link", { name: "Workbook Shelf", exact: true }).click();
    await expect(rail).toBeVisible();
  }
  page.once("dialog", (dialog) => dialog.accept("Other Workbook"));
  await page.getByRole("button", { name: "New Workbook" }).click();
  await expect(page.getByRole("heading", { name: "Other Workbook" })).toBeVisible();

  await page.goto("/prototype/studio-atlas/home");
  const cover = page.getByRole("link", { name: /Linked Workbook/ });
  await expect(cover).toHaveAttribute("href", /^\/workbooks\?workbook=[0-9a-f-]+$/);
  const homeCover = cover.locator(".sa-home-workbook-cover");
  const stableCover = (await homeCover.getAttribute("data-cover")) ?? "";
  expect(stableCover).toBeTruthy();
  const image = homeCover.locator("img");
  await expect(image).toHaveAttribute("alt", "");
  await image.scrollIntoViewIfNeeded();
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
    .toBe(true);
  const stableSrc = (await image.getAttribute("src")) ?? "";
  expect(stableSrc).toBeTruthy();
  await expect(homeCover.locator("source")).toHaveAttribute("srcset", /\d+w,\s*\S+ \d+w/);
  await cover.click();
  await expect(page.getByRole("heading", { name: "Linked Workbook" })).toBeVisible();
  const book = page.locator(".workbook-shelf-cards article.is-selected");
  await expect(book.getByRole("button", { name: "Linked Workbook" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await book.locator("summary").click();
  await expect(book.locator(".sa-home-workbook-cover")).toHaveAttribute("data-cover", stableCover);
  await expect(book.locator(".sa-home-workbook-cover img")).toHaveAttribute("src", stableSrc);
  const renamedTitle = "Scales & Modes for Friday Practice";
  page.once("dialog", (dialog) => dialog.accept(renamedTitle));
  await book.getByRole("button", { name: "Rename", exact: true }).click();
  await expect(book.getByRole("button", { name: renamedTitle, exact: true })).toBeVisible();
  await expect(book.locator(".sa-home-workbook-cover img")).toHaveAttribute("src", stableSrc);
  await page.goto("/prototype/studio-atlas/home");
  const renamedLink = page.getByRole("link", { name: new RegExp(renamedTitle) });
  await expect(renamedLink.locator(".sa-home-workbook-cover img")).toHaveAttribute(
    "src",
    stableSrc,
  );
  await renamedLink.click();
  await expect(book.getByRole("button", { name: renamedTitle, exact: true })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await book.locator("summary").click();
  await book.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(page.getByText("Archived Workbooks (1)")).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("status").filter({ hasText: "This Workbook is unavailable." }),
  ).toBeVisible();
  await expect(book).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Other Workbook", exact: true })).toBeVisible();
});

test("creates, autosaves, reloads, archives, restores, and creates a Quick Note", async ({
  page,
}) => {
  page.once("dialog", (dialog) => dialog.accept("Technique notebook"));
  await page.getByRole("button", { name: "New Workbook" }).click();
  await expect(page.getByRole("heading", { name: "Technique notebook" })).toBeVisible();

  await page.getByLabel("Page title").fill("Hybrid picking");
  await page.getByLabel("Page title").blur();
  const document = page.getByRole("textbox", { name: "Workbook page document" });
  await document.click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Cross-device phrase notes");
  await page.getByRole("button", { name: "Insert tablature" }).click();
  await page
    .locator('[data-block-type="guitar-tab"]')
    .last()
    .getByRole("gridcell", { name: /^String 6, position 1,/ })
    .fill("7");
  await expect(page.locator(".workbook-status")).not.toContainText("Undo", { timeout: 2_000 });
  await page.waitForTimeout(1_200);
  await expect(page.locator(".workbook-status")).toContainText("Saved", { timeout: 10_000 });

  await page.reload();
  await expect(page.getByRole("button", { name: "Technique notebook", exact: true })).toBeVisible();
  await expect(page.getByLabel("Page title")).toHaveValue("Hybrid picking");
  await expect(document).toContainText("Cross-device phrase notes");
  await expect(
    page
      .locator('[data-block-type="guitar-tab"]')
      .getByRole("gridcell", { name: /String 6, position 1, Fret 7/ }),
  ).toBeVisible();

  await page.locator(".workbook-library__list article.is-selected summary").click();
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await page.getByText(/Archived Workbooks/).click();
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByRole("button", { name: "Technique notebook", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Quick Note" }).click();
  await expect(page.getByRole("heading", { name: "Quick Notes" })).toBeVisible();
  await expectAccessible(page, "persistent Workbook library");
  await expectNoHorizontalOverflow(page);
});

test("preserves chord fingering, barres, and SVG view after server-acknowledged save", async ({
  page,
}) => {
  page.once("dialog", (dialog) => dialog.accept("Chord notation journal"));
  await page.getByRole("button", { name: "New Workbook" }).click();
  await page.getByRole("button", { name: "Insert chord diagram" }).click();
  const chord = page.locator('[data-block-type="chord-diagram"]').last();
  await chord.getByLabel("Chord name").fill("F major");
  await chord.getByLabel("Chord name").blur();
  await chord.getByRole("gridcell", { name: "Set string 6 to fret 1" }).click();
  await chord.getByLabel("Finger for selected string").selectOption("1");
  await chord.getByText("Barres (0)").click();
  await chord.getByLabel("Barre fret").fill("1");
  await chord.getByLabel("Barre finger (optional)").selectOption("1");
  await chord.getByRole("button", { name: "Add barre" }).click();
  await expect(page.locator(".workbook-status")).toContainText("Saved", { timeout: 10_000 });

  await page.reload();
  await expect(page.getByRole("heading", { name: "Chord notation journal" })).toBeVisible();
  const restored = page.locator('[data-block-type="chord-diagram"]').last();
  await expect(restored).toHaveAccessibleName(/F major/);
  await expect(restored).toHaveAccessibleName(/string 6 fret 1, finger 1/);
  await expect(restored).toHaveAccessibleName(/barre fret 1, strings 6 to 1, finger 1/);
  await expect(restored.locator("svg.workbook-chord__svg circle")).toHaveCount(1);
  await expect(restored.locator("svg.workbook-chord__svg rect")).toHaveCount(1);
});

test("keeps every accepted page after changing Workbooks and refreshing", async ({ page }) => {
  page.once("dialog", (dialog) => dialog.accept("Workbook A"));
  await page.getByRole("button", { name: "New Workbook" }).click();
  await expect(page.getByRole("heading", { name: "Workbook A" })).toBeVisible();

  const pageStrip = page.locator(".workbook-page-strip");
  const document = page.getByRole("textbox", { name: "Workbook page document" });
  const savePage = async (title: string, text: string) => {
    await page.getByLabel("Page title").fill(title);
    await page.getByLabel("Page title").blur();
    await document.click();
    await page.keyboard.press("ControlOrMeta+End");
    await page.keyboard.press("Enter");
    await page.keyboard.type(text);
    await expect(page.locator(".workbook-status")).toContainText("Unsaved changes");
    await expect(page.locator(".workbook-status")).toContainText("Saved", { timeout: 10_000 });
  };

  await savePage("Page Alpha", "Alpha accepted content");
  await page.getByRole("button", { name: "+ New page" }).click();
  await expect(page.getByLabel("Page title")).toHaveValue("Page 2");
  await savePage("Page Beta", "Beta accepted content");
  await page.getByRole("button", { name: "+ New page" }).click();
  await expect(page.getByLabel("Page title")).toHaveValue("Page 3");
  await savePage("Page Gamma", "Gamma accepted content");

  page.once("dialog", (dialog) => dialog.accept("Workbook B"));
  await page.getByRole("button", { name: "New Workbook" }).click();
  await expect(page.getByRole("heading", { name: "Workbook B" })).toBeVisible();
  await page.getByRole("button", { name: "Workbook A", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Workbook A" })).toBeVisible();

  for (const [title, text] of [
    ["Page Alpha", "Alpha accepted content"],
    ["Page Beta", "Beta accepted content"],
    ["Page Gamma", "Gamma accepted content"],
  ]) {
    await pageStrip.getByRole("button", { name: title, exact: true }).click();
    await expect(page.getByLabel("Page title")).toHaveValue(title);
    await expect(document).toContainText(text);
  }

  await page.reload();
  await page.getByRole("button", { name: "Workbook A", exact: true }).click();
  await expect(pageStrip.getByRole("button", { name: "Page Alpha", exact: true })).toBeVisible();
  await expect(pageStrip.getByRole("button", { name: "Page Beta", exact: true })).toBeVisible();
  await expect(pageStrip.getByRole("button", { name: "Page Gamma", exact: true })).toBeVisible();

  await pageStrip.getByRole("button", { name: "Page Gamma", exact: true }).click();
  await expect(page.getByText("Page 3 of 3")).toBeVisible();
  await expect(page.locator(".workbook-page-order")).toHaveCount(0);
  const pageActions = page.getByRole("button", { name: "Page actions" });
  await expect(pageActions).toBeVisible();
  await expect(page.getByRole("button", { name: "Move page earlier" })).toBeHidden();
  await pageActions.click();
  await page.getByRole("button", { name: "Move page earlier" }).click();
  await expect(page.locator(".workbook-page-label")).toHaveText([
    "Page Alpha",
    "Page Gamma",
    "Page Beta",
  ]);
  await expect(page.getByText("Page 2 of 3")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Workbook A", exact: true }).click();
  await expect(page.locator(".workbook-page-label")).toHaveText([
    "Page Alpha",
    "Page Gamma",
    "Page Beta",
  ]);

  await pageStrip.getByRole("button", { name: "Page Alpha", exact: true }).click();
  await pageActions.click();
  await expect(page.getByRole("button", { name: "Move page earlier" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(pageActions).toHaveAttribute("aria-expanded", "false");
  await pageStrip.getByRole("button", { name: "Page Gamma", exact: true }).click();
  await pageActions.click();
  await page.getByRole("button", { name: "Duplicate page" }).click();
  await expect(page.getByLabel("Page title")).toHaveValue("Page Gamma copy");
  await pageActions.click();
  await page.getByRole("button", { name: "Delete page" }).click();
  await expect(pageStrip.getByRole("button", { name: "Page Gamma copy" })).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: "Workbook A", exact: true }).click();
  await expect(pageStrip.getByRole("button", { name: "Page Gamma copy" })).toHaveCount(0);
});

test("blocks cross-Workbook navigation while an edit is still pending", async ({ page }) => {
  page.once("dialog", (dialog) => dialog.accept("Pending A"));
  await page.getByRole("button", { name: "New Workbook" }).click();
  page.once("dialog", (dialog) => dialog.accept("Pending B"));
  await page.getByRole("button", { name: "New Workbook" }).click();
  await page.getByRole("button", { name: "Pending A", exact: true }).click();

  const document = page.getByRole("textbox", { name: "Workbook page document" });
  await document.click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type("Pending navigation guard");
  await expect(page.locator(".workbook-status")).toContainText("Unsaved changes");
  await page.getByRole("button", { name: "Pending B", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pending A" })).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: "Wait for the current page" }),
  ).toBeVisible();
  await expect(page.locator(".workbook-status")).toContainText("Saved", { timeout: 10_000 });
  await page.getByRole("button", { name: "Pending B", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pending B" })).toBeVisible();
});

test("identifies archived Quick Notes by their accepted page titles", async ({ page }) => {
  await page.getByRole("button", { name: "Quick Note" }).click();
  await page.getByLabel("Page title").fill("Dominant voicing idea");
  await page.getByLabel("Page title").blur();
  await expect(page.locator(".workbook-status")).toContainText("Saved", { timeout: 10_000 });
  await page.locator(".workbook-library__list article.is-selected summary").click();
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await page.getByText(/Archived Workbooks/).click();
  await expect(
    page
      .getByRole("list", { name: "Archived Quick Note pages" })
      .getByText("Dominant voicing idea"),
  ).toBeVisible();
});

test("refuses a stale cross-device save without overwriting accepted content", async ({
  browser,
  context,
  page,
}) => {
  page.once("dialog", (dialog) => dialog.accept("Conflict notebook"));
  await page.getByRole("button", { name: "New Workbook" }).click();
  await expect(page.getByRole("heading", { name: "Conflict notebook" })).toBeVisible();

  const secondContext = await browser.newContext({ storageState: await context.storageState() });
  const secondPage = await secondContext.newPage();
  await secondPage.goto("/workbooks");
  await expect(secondPage.getByRole("heading", { name: "Conflict notebook" })).toBeVisible();

  await page.getByLabel("Page title").fill("Accepted on device A");
  await page.getByLabel("Page title").blur();
  await expect(page.locator(".workbook-status")).toContainText("Unsaved changes");
  await expect(page.locator(".workbook-status")).toContainText("Saved", { timeout: 10_000 });

  await secondPage.getByLabel("Page title").fill("Stale edit on device B");
  await secondPage.getByLabel("Page title").blur();
  await expect(secondPage.locator(".workbook-status")).toContainText("Unsaved changes");
  await expect(secondPage.locator(".workbook-status")).toContainText("Conflict", {
    timeout: 10_000,
  });
  await expect(secondPage.getByLabel("Page title")).toHaveValue("Stale edit on device B");

  await page.reload();
  await expect(page.getByLabel("Page title")).toHaveValue("Accepted on device A");
  await secondContext.close();
});

test("JRN-UX-001 displays an accepted page without edit controls and retains its data", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.once("dialog", (dialog) => dialog.accept("Display study"));
  await page.getByRole("button", { name: "New Workbook" }).click();
  await expect(page.getByRole("heading", { name: "Display study" })).toBeVisible();
  await page.getByLabel("Page title").fill("My musical study");
  await page.getByLabel("Page title").blur();
  await page.getByRole("button", { name: "Insert tablature" }).click();
  await page
    .locator('[data-block-type="guitar-tab"]')
    .last()
    .getByRole("gridcell", { name: /^String 6, position 1,/ })
    .fill("7");
  await page.getByRole("button", { name: "Insert chord diagram" }).click();
  await page
    .locator('[data-block-type="chord-diagram"]')
    .last()
    .getByLabel("Chord name")
    .fill("Study chord");
  await page.getByRole("button", { name: "Bold", exact: true }).focus();
  await expect(page.locator(".workbook-status")).toContainText("Saved", { timeout: 10_000 });
  await page.getByRole("button", { name: "Display", exact: true }).click();
  const display = page.getByRole("article", { name: "Workbook page display" });
  await expect(display).toBeVisible();
  // The native print action remains available only in read-only Display mode.
  await page.evaluate(() => {
    (window as Window & { __printInvoked?: number }).__printInvoked = 0;
    window.print = () => {
      (window as Window & { __printInvoked?: number }).__printInvoked! += 1;
    };
  });
  const printAction = page.getByRole("button", {
    name: "Print or save current Workbook page as PDF",
  });
  await expect(printAction).toBeVisible();
  await expect(printAction).toBeEnabled();
  const printColors = await printAction.evaluate((button) => {
    const style = getComputedStyle(button);
    return { foreground: style.color, background: style.backgroundColor, opacity: style.opacity };
  });
  expect(printColors).toEqual({
    foreground: "rgb(25, 37, 42)",
    background: "rgb(241, 210, 154)",
    opacity: "1",
  });
  await printAction.click();
  expect(
    await page.evaluate(() => (window as Window & { __printInvoked?: number }).__printInvoked),
  ).toBe(1);
  await page.emulateMedia({ media: "print" });
  expect(await display.evaluate((node) => getComputedStyle(node).visibility)).toBe("visible");
  expect(
    await page
      .locator(".workbook-reading-pages")
      .evaluate((node) => getComputedStyle(node).visibility),
  ).toBe("hidden");
  await page.emulateMedia({ media: "screen" });
  // Display mode styles only the saved musical page. The Pages rail remains
  // outside the reading surface and continues to offer navigation.
  const pagesRail = page.getByRole("navigation", { name: "Display pages" });
  await expect(pagesRail).toBeVisible();
  await expect(pagesRail.getByRole("heading", { name: "Pages" })).toBeVisible();
  await expect(pagesRail.getByRole("button", { name: "My musical study" })).toBeVisible();
  await expect(page.locator(".workbook-reading-workspace .workbook-reading-pages")).toHaveCount(0);
  expect(
    await pagesRail.evaluate((element) =>
      element.parentElement?.classList.contains("workbook-reading-layout"),
    ),
  ).toBe(true);
  await expect(
    display.getByRole("table", { name: /Guitar tablature system/ }).first(),
  ).toBeVisible();
  await expect(display.getByRole("cell", { name: "7", exact: true })).toBeVisible();
  await expect(display.getByText(/Study chord/)).toBeVisible();
  await expect(page.getByRole("toolbar", { name: "Workbook editing tools" })).toBeHidden();
  await expect(display.locator("input, textarea, button, [contenteditable=true]")).toHaveCount(0);
  await page.getByRole("button", { name: "Focus page" }).click();
  await expect(page.getByRole("complementary", { name: "Workbook library" })).toBeHidden();
  await expectNoHorizontalOverflow(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Workbook page document" })).toBeVisible();
  await expect(page.getByLabel("Page title")).toHaveValue("My musical study");
  await expect(
    page
      .locator('[data-block-type="guitar-tab"]')
      .last()
      .getByRole("gridcell", { name: /String 6, position 1, Fret 7/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Show navigation" }).click();
  await page
    .getByRole("searchbox", { name: "Search Workbooks and Pages" })
    .fill("no matching title");
  await expect(page.getByText("No matching Workbooks.")).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("F4A opens an exact saved page from the private library search", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.once("dialog", (dialog) => dialog.accept("Notebook search study"));
  await page.getByRole("button", { name: "New Workbook" }).click();
  await page.getByLabel("Page title").fill("Aural cadence reference");
  await page.getByLabel("Page title").blur();
  await expect(page.locator(".workbook-status")).toContainText("Saved", { timeout: 10_000 });
  await page.once("dialog", (dialog) => dialog.accept("Different notebook"));
  await page.getByRole("button", { name: "New Workbook" }).click();
  const library = page.getByRole("complementary", { name: "Workbook library" });
  await library.getByRole("searchbox").fill("aural cadence");
  const results = library.getByRole("region", { name: "Matching pages" });
  await expect(results.getByRole("heading", { name: "Matching pages (1)" })).toBeVisible();
  await results.getByRole("button", { name: /Aural cadence reference/ }).click();
  await expect(page.getByLabel("Page title")).toHaveValue("Aural cadence reference");
  await expect(
    library.getByRole("button", { name: "Notebook search study", exact: true }),
  ).toHaveAttribute("aria-current", "true");
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "Display", exact: true }).click();
  await expect(page.getByRole("article", { name: "Workbook page display" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("F4A-R1 shows the notebook shelf above the editor and highlights musical focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.once("dialog", (dialog) => dialog.accept("Shelf notebook"));
  await page.getByRole("button", { name: "New Workbook" }).click();
  const shelf = page.getByRole("complementary", { name: "Workbook library" });
  await expect(shelf.getByRole("heading", { name: "Workbook shelf", exact: true })).toHaveCount(0);
  await expect(shelf.getByRole("searchbox", { name: "Search Workbooks and Pages" })).toBeVisible();
  await expect(shelf.getByRole("button", { name: "Shelf notebook", exact: true })).toBeVisible();
  const editor = page.getByRole("textbox", { name: "Workbook page document" });
  await expect(editor).toBeVisible();
  expect((await shelf.boundingBox())!.y).toBeLessThan((await editor.boundingBox())!.y);
  const editorTop = () => editor.evaluate((node) => node.getBoundingClientRect().top + scrollY);
  const expandedTop = await editorTop();
  await page.getByRole("button", { name: "Hide library" }).click();
  await expect(shelf).toBeHidden();
  await expect.poll(editorTop).toBeLessThan(expandedTop);
  await page.getByRole("button", { name: "Show library" }).click();
  await expect(shelf).toBeVisible();
  await page.getByRole("button", { name: "Insert tablature" }).click();
  await page.getByRole("button", { name: "Insert chord diagram" }).click();
  const tab = page.locator('[data-block-type="guitar-tab"]').last();
  const chord = page.locator('[data-block-type="chord-diagram"]').last();
  const tabCell = tab.getByRole("gridcell", { name: /^String 6, position 1,/ });
  const activeColor = await page.locator(".app-shell").evaluate((element) => {
    const color = getComputedStyle(element).getPropertyValue("--sa-discovery").trim();
    return color ? "rgb(120, 191, 176)" : "rgb(46, 196, 182)";
  });
  await tabCell.focus();
  await expect(tab).toHaveCSS("border-top-color", activeColor);
  await expect(tab).toHaveCSS("border-left-color", activeColor);
  await chord.getByLabel("Chord name").focus();
  await expect(chord).toHaveCSS("border-top-color", activeColor);
  await expect(chord).toHaveCSS("border-left-color", activeColor);
  await expect(tab).not.toHaveCSS("border-left-color", activeColor);
  await chord.getByRole("button", { name: "Return to document" }).click();
  await expect(chord).not.toHaveCSS("border-left-color", activeColor);
  // F4E: the shelf and editor must remain usable at intermediate and narrow widths.
  const matrix = [
    { width: 1440, height: 900 },
    { width: 1024, height: 768 },
    { width: 820, height: 1180 },
    { width: 740, height: 390 },
    { width: 390, height: 844 },
    { width: 320, height: 700 },
  ];
  for (const viewport of matrix) {
    await page.setViewportSize(viewport);
    await expect(shelf).toBeVisible();
    await expect(editor).toBeVisible();
    expect((await shelf.boundingBox())!.y).toBeLessThan((await editor.boundingBox())!.y);
    await expectNoHorizontalOverflow(page);
  }
  await expect(page.locator(".workbook-status")).toContainText("Saved", { timeout: 10_000 });
  await page.getByRole("button", { name: "Display", exact: true }).click();
  const display = page.getByRole("article", { name: "Workbook page display" });
  await expect(display).toBeVisible();
  for (const viewport of matrix) {
    await page.setViewportSize(viewport);
    await expect(shelf).toBeVisible();
    await expect(display).toBeVisible();
    await expectNoHorizontalOverflow(page);
  }
});

test("All Pages files a shared original and an independent variation in a practice Workbook", async ({
  page,
}) => {
  test.setTimeout(90_000);
  for (const name of ["Weekly practice", "First songs"]) {
    page.once("dialog", (dialog) => dialog.accept(name));
    await page.getByRole("button", { name: "New Workbook", exact: true }).click();
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  }

  const saveTitle = async (value: string) => {
    const field = page.getByLabel("Page title", { exact: true });
    const persisted = page.waitForResponse(
      (response) => response.url().includes("/rpc/save_player_workbook_page_v1") && response.ok(),
    );
    await field.fill(value);
    await field.blur();
    await persisted;
    await expect(page.locator(".workbook-status")).toContainText("Saved");
  };
  await saveTitle("First melody");
  await page.getByRole("link", { name: "All Pages", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search Pages" }).fill("First melody");
  await page
    .getByRole("list", { name: "Available Pages" })
    .getByRole("button", { name: /First melody/ })
    .click();
  const filing = page.getByRole("region", { name: "Organize this Page" });
  await filing.getByRole("button", { name: "Add link to Workbook", exact: true }).click();
  await filing.getByLabel("Destination Workbook").selectOption({ label: "Weekly practice" });
  await filing.getByRole("button", { name: "Add link", exact: true }).click();
  await expect(filing.getByRole("status")).toContainText("Page linked to Weekly practice.");
  await filing.getByRole("button", { name: "Make a variation", exact: true }).click();
  await filing.getByLabel("Destination Workbook").selectOption({ label: "Weekly practice" });
  await filing.getByLabel("Variation title").fill("My four-note answer");
  await filing.getByRole("button", { name: "Create variation" }).click();
  await expect(filing.getByRole("link", { name: "Open My four-note answer" })).toBeVisible();

  await filing.locator("summary").click();
  await filing.getByRole("link", { name: "Weekly practice", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Weekly practice", exact: true })).toBeVisible();
  const destinationUrl = page.url();
  const links = page.getByRole("region", { name: "Linked Pages" });
  await expect(links.getByRole("link", { name: "First melody", exact: true })).toBeVisible();
  await expect(page.locator(".workbook-page-label")).toHaveText([
    "First page",
    "My four-note answer",
  ]);
  await page.getByRole("button", { name: "My four-note answer", exact: true }).click();
  await page.getByRole("button", { name: "Page actions" }).click();
  await page.getByRole("button", { name: "Move page earlier" }).click();
  await expect(page.locator(".workbook-page-label")).toHaveText([
    "My four-note answer",
    "First page",
  ]);

  await links.getByRole("link", { name: "First melody", exact: true }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await saveTitle("Frère Jacques opening");
  await page.goto(destinationUrl);
  await expect(page.locator(".workbook-page-label")).toHaveText([
    "My four-note answer",
    "First page",
  ]);
  await links.getByRole("link", { name: "Frère Jacques opening", exact: true }).click();
  await filing.locator("summary").click();
  await filing.getByRole("button", { name: "Remove link from Weekly practice" }).click();
  await expect(filing.getByRole("status")).toContainText("Link removed from Weekly practice.");
  await page.reload();
  await expect(page.getByRole("article", { name: "Workbook page display" })).toBeVisible();
  await expect(filing.locator("summary")).toContainText("1 Workbook");
  await page.goto(destinationUrl);
  await expect(page.getByRole("heading", { name: "Weekly practice", exact: true })).toBeVisible();
  await expect(links).toHaveCount(0);
  await expect(page.locator(".workbook-page-label")).toHaveText([
    "My four-note answer",
    "First page",
  ]);
});
