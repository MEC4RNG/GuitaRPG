import { expect, test } from "@playwright/test";
import { expectAccessible, expectNoHorizontalOverflow } from "./helpers/accessibility";
import { completeGuestOnboarding } from "./helpers/player-flow";

test("the standalone Workshop header serves the right illustration and keeps the stages in view", async ({
  page,
}) => {
  for (const [width, height, crop] of [
    [390, 844, "compact"],
    [1440, 900, "wide"],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/workshop");
    const workshop = page.getByRole("article", { name: "Workshop", exact: true });
    const scene = workshop.locator("header picture img");
    await expect(scene).toHaveAttribute("alt", "");
    await expect
      .poll(() =>
        scene.evaluate((image: HTMLImageElement) =>
          image.complete && image.naturalWidth ? new URL(image.currentSrc).pathname : null,
        ),
      )
      .toBe(`/images/studio-atlas/workshop/studio-${crop}.webp`);
    await expect(workshop.getByRole("navigation", { name: "Workshop stages" })).toBeInViewport({
      ratio: 1,
    });
    await expect(workshop.getByRole("link", { name: "All Pages", exact: true })).toHaveAttribute(
      "href",
      "/workbooks?view=pages",
    );
    await expectNoHorizontalOverflow(page);
  }
});

test("a musical experiment carries into a saved, editable Workshop Page", async ({ page }) => {
  await completeGuestOnboarding(page);
  await page.goto("/workshop");
  const workshop = page.getByRole("article", { name: "Workshop", exact: true });
  await expect(workshop.getByRole("heading", { name: "Frère Jacques" })).toBeVisible();
  const stages = workshop.getByRole("navigation", { name: "Workshop stages" });
  for (const stage of ["Map", "Explore", "Craft"]) {
    const image = stages.getByRole("button", { name: stage, exact: true }).locator("picture img");
    await expect(image).toHaveAttribute("alt", "");
    await expect
      .poll(() =>
        image.evaluate((img: HTMLImageElement) =>
          img.complete && img.naturalWidth > 0 ? new URL(img.currentSrc).pathname : "",
        ),
      )
      .toMatch(new RegExp(`/stages/${stage.toLowerCase()}-(compact|wide)\\.webp$`));
  }
  await expect(workshop.getByRole("link", { name: "All Pages", exact: true })).toHaveAttribute(
    "href",
    "/workbooks?view=pages",
  );
  await workshop.getByRole("button", { name: "Explore this idea" }).click();
  await workshop.getByLabel("Final note").selectOption("2");
  await workshop.getByLabel("What did you notice?").fill("That ending asks for an answer.");
  await workshop.getByRole("button", { name: "Take this idea to Craft" }).click();
  await expect(workshop.getByText("That ending asks for an answer.")).toBeVisible();
  await workshop.getByLabel("Beat 1").selectOption("4");
  await workshop.getByLabel("Composition notes").fill("Answer on the open string.");
  await page.reload();
  await expect(workshop.getByLabel("Composition notes")).toHaveValue("Answer on the open string.");
  await expect(workshop.getByLabel("Beat 1")).toHaveValue("4");
  await expectNoHorizontalOverflow(page);
  await expectAccessible(page, "Workshop composition draft");
  await workshop.getByRole("button", { name: "Save this composition to a workbook" }).click();
  const save = workshop.getByRole("form", { name: "Save composition to a workbook" });
  await save.getByRole("combobox").selectOption("quick-notes");
  await save.getByLabel("Page title").fill("Frère Jacques answer");
  await save.getByRole("button", { name: "Save as new page" }).click();
  await expect(page).toHaveURL(/draft=[0-9a-f-]+/);
  const editor = workshop.getByRole("region", { name: "Craft Page editor" });
  await expect(editor.getByLabel("Page title")).toHaveValue("Frère Jacques answer");
  await editor.getByLabel("Page title").fill("My variation");
  await expect(editor.getByRole("status").filter({ hasText: /^Saved/ })).toBeVisible();
  await page.reload();
  await expect(editor.getByLabel("Page title")).toHaveValue("My variation");
  await editor.getByRole("button", { name: "Start another answer" }).click();
  await expect(page).not.toHaveURL(/draft=/);
  await expect(workshop.getByLabel("Composition notes")).toBeVisible();
});
