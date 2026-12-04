import { expect, test } from "@playwright/test";
import { expectAccessible, expectNoHorizontalOverflow } from "./helpers/accessibility";
import { completeGuestOnboarding } from "./helpers/player-flow";

test("new and duplicate pages from a component editor remain its Craft references", async ({
  page,
}) => {
  await completeGuestOnboarding(page);
  await page.goto("/learn/paths");
  await page
    .getByRole("article", { name: "Change one note" })
    .getByRole("link", { name: /Open Objective/ })
    .click();
  const stages = page.getByRole("navigation", { name: "Objective stages" });
  await stages.getByRole("button", { name: /Explore/ }).click();
  async function selectStringSet(stage: "Explore" | "Craft") {
    const rail = page.getByRole("region", { name: stage + " the Objective" });
    await expect(rail).toBeVisible();
    const show = rail.getByRole("button", { name: "Show components" });
    if (await show.isVisible()) await show.click();
    const component = rail.getByRole("button", { name: "String Set", exact: true });
    if ((await component.getAttribute("aria-expanded")) !== "true") await component.click();
    return rail;
  }
  const rail = await selectStringSet("Explore");
  await rail.getByRole("button", { name: "Add page to String Set" }).click();
  const dialog = page.getByRole("dialog", { name: "Add page to String Set" });
  await dialog.getByLabel("Page title").fill("My string pairs");
  await dialog.getByRole("button", { name: "Save page", exact: true }).click();
  await dialog.getByRole("button", { name: "Done" }).click();
  await rail.getByRole("button", { name: "My string pairs", exact: true }).click();
  const editor = page.locator(".explore-editor");
  const add = editor.getByRole("button", { name: "+ New page", exact: true });
  let creates = 0;
  page.on("request", (req) => {
    if (req.url().endsWith("/rpc/create_player_workbook_page_v1")) creates++;
  });
  // Creating the child succeeds on the server before its first link request fails.
  await page.route(
    "**/rest/v1/rpc/attach_player_workbook_context_v1",
    (route) =>
      route.fulfill({
        status: 503,
        contentType: "application/json",
        body: '{"message":"Test interrupted link"}',
      }),
    { times: 1 },
  );
  if (!(await add.isVisible())) await editor.getByRole("button", { name: "Page actions" }).click();
  await add.click();
  await expect(
    editor.getByRole("status").filter({ hasText: "Page could not be created." }),
  ).toBeVisible();
  if (!(await add.isVisible())) await editor.getByRole("button", { name: "Page actions" }).click();
  await add.click();
  await expect(editor.getByLabel("Page title")).toHaveValue("Page 2");
  await expect(editor.getByRole("button", { name: "Lesson details" })).toHaveCount(0);
  expect(creates).toBe(1);
  const duplicate = editor.getByRole("button", { name: "Duplicate page" });
  if (!(await duplicate.isVisible()))
    await editor.getByRole("button", { name: /Page actions/i }).click();
  await duplicate.click();
  await expect(editor.getByLabel("Page title")).toHaveValue("Page 2 copy");
  const pages = rail.getByRole("list", { name: "Pages for String Set" });
  await expect(pages.getByRole("button")).toHaveCount(3);
  await expect(pages.getByRole("button", { name: "Page 2 copy", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await pages.getByRole("button", { name: "My string pairs", exact: true }).click();
  await expect(editor.getByLabel("Page title")).toHaveValue("My string pairs");
  await stages.getByRole("button", { name: /Craft/ }).click();
  const craft = await selectStringSet("Craft");
  const references = craft.getByRole("list", { name: "Pages for String Set" });
  for (const title of ["Page 2", "Page 2 copy"]) {
    await references.getByRole("button", { name: title, exact: true }).click();
    await expect(
      page
        .getByRole("region", { name: "Explore page reference" })
        .getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
  }
  await expect(page.getByRole("heading", { name: "No Objective composition yet" })).toBeVisible();
});

test("the open triad lesson puts its editable page and tools at the top of Explore", async ({
  page,
  isMobile,
}) => {
  await page.setViewportSize(isMobile ? { width: 390, height: 844 } : { width: 1440, height: 900 });
  await completeGuestOnboarding(page);
  await page.goto("/learn/paths");
  await page
    .getByRole("article", { name: "Change one note" })
    .getByRole("link", { name: /Open Objective/ })
    .click();
  await page
    .getByRole("navigation", { name: "Objective stages" })
    .getByRole("button", { name: /Explore/ })
    .click();
  const rail = page.getByRole("region", { name: "Explore the Objective" });
  await expect(rail).toBeVisible();
  const show = rail.getByRole("button", { name: "Show components" });
  if (await show.isVisible()) await show.click();
  await rail.getByLabel("Learning activity").selectOption("triad.theory.f1");
  const title = "Find the three chord tones";
  const activity = page.locator(".atlas-lesson");
  await expect(activity.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await activity.getByRole("button", { name: "Save lesson to Workbook" }).click();
  const canvas = page.getByRole("region", { name: "Objective workspace", exact: true });
  const editor = canvas.locator(".explore-editor");
  const paperTitle = editor.getByLabel("Page title");
  const body = editor.getByRole("textbox", { name: "Workbook page document" });
  await expect(paperTitle).toHaveValue(title);
  await expect(editor.getByText("Triad Construction Practice", { exact: true })).toBeVisible();
  await expect(body).toContainText("Spell and compare");
  const details = editor.getByRole("button", { name: "Lesson details" });
  const titleHeadings = editor.getByRole("heading", { name: title, exact: true });
  const source = body.getByText("Codex lesson source: triad.theory.f1", { exact: true });
  await expect(titleHeadings).toHaveCount(1);
  await expect(details).toHaveAttribute("aria-expanded", "false");
  await expect(source).toBeHidden();
  let edits = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/rpc/save_player_workbook_page_v1")) edits++;
  });
  await details.focus();
  await details.press("Enter");
  await expect(details).toHaveAttribute("aria-expanded", "true");
  await expect(titleHeadings).toHaveCount(2);
  await expect(source).toBeVisible();
  await details.press("Space");
  await expect(details).toHaveAttribute("aria-expanded", "false");
  await expect(source).toBeHidden();
  await expect(editor.locator(".workbook-status")).toHaveText("Saved");
  const top = (await canvas.boundingBox())!.y;
  expect((await paperTitle.boundingBox())!.y - top).toBeLessThan(isMobile ? 160 : 110);
  expect((await body.boundingBox())!.y - top).toBeLessThan(isMobile ? 300 : 210);
  await expectNoHorizontalOverflow(page);
  const actions = editor.getByRole("button", { name: "Page actions" });
  await actions.click();
  await expect(editor.getByRole("link", { name: "Open Full Editor" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(actions).toBeFocused();
  const toolbar = editor.getByRole("toolbar", { name: "Workbook editing tools" });
  await expect(toolbar.getByRole("button", { name: "Insert tablature" })).toBeVisible();
  await expect(toolbar.getByRole("button", { name: "Insert chord diagram" })).toBeVisible();
  expect(edits).toBe(0);
  await body.press("ControlOrMeta+End");
  const bold = toolbar.getByRole("button", { name: "Bold", exact: true });
  await bold.click();
  const note = "I kept C and G while changing the third.";
  const save = page.waitForResponse(
    (response) =>
      response.url().endsWith("/rpc/save_player_workbook_page_v1") &&
      (response.request().postData() ?? "").includes(note),
  );
  await page.keyboard.insertText(note);
  expect((await save).ok()).toBe(true);
  await expect(body.locator("strong").filter({ hasText: note })).toBeVisible();
  // Audit the whole page from its resting position, with its navigation below the sticky header.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expectAccessible(page, "Open Explore Workbook page");
  await editor.getByRole("button", { name: "Return to activity" }).click();
  await expect(activity.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await activity.getByRole("button", { name: "Open saved lesson page" }).click();
  await expect(details).toHaveAttribute("aria-expanded", "false");
  await expect(source).toBeHidden();
  await expect(body.locator("strong").filter({ hasText: note })).toBeVisible();
});
