import { expect, test } from "@playwright/test";
import { completeGuestOnboarding } from "./helpers/player-flow";

test("new and duplicate pages from a component editor remain its Craft references", async ({
  page,
}) => {
  await completeGuestOnboarding(page);
  await page.goto("/learn/paths");
  await page
    .getByRole("article", { name: "Change one note" })
    .getByRole("button", { name: /Open Quest/ })
    .click();
  const stages = page.getByRole("navigation", { name: "Quest Journey stages" });
  await stages.getByRole("button", { name: /Explore/ }).click();
  async function selectStringSet(stage: "Explore" | "Craft") {
    const rail = page.getByRole("region", { name: stage + " the Quest" });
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
  await add.click();
  await expect(
    editor.getByRole("status").filter({ hasText: "Page could not be created." }),
  ).toBeVisible();
  await add.click();
  await expect(editor.getByLabel("Page title")).toHaveValue("Page 2");
  expect(creates).toBe(1);
  const duplicate = editor.getByRole("button", { name: "Duplicate page" });
  if (!(await duplicate.isVisible()))
    await editor.getByRole("button", { name: /Page actions/i }).click();
  await duplicate.click();
  await expect(editor.getByLabel("Page title")).toHaveValue("Page 2 copy");
  await expect(
    rail.getByRole("list", { name: "Pages for String Set" }).getByRole("button"),
  ).toHaveCount(3);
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
  await expect(page.getByRole("heading", { name: "No Quest composition yet" })).toBeVisible();
});
