import { expect, test } from "@playwright/test";

import { expectAccessible, expectNoHorizontalOverflow } from "./helpers/accessibility";
import { completeGuestOnboarding } from "./helpers/player-flow";

test("draft, Save Quest, Start Quest, stages, and Practice share one durable Quest", async ({
  page,
}) => {
  await completeGuestOnboarding(page);
  await page.goto("/generate");
  await page.getByRole("button", { name: "Generate Quest" }).click();
  await expect(page.getByRole("button", { name: "Start Practice" })).toHaveCount(0);
  const title = await page.locator("#generated-quest-title").innerText();
  async function inspectGeneratedReference(label: string) {
    const control = page
      .locator("dt", { hasText: label })
      .locator("..")
      .getByRole("button", { name: /^Open Codex Peek for / })
      .first();
    await expect(control).toBeVisible();
    await control.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Close Codex Peek" }).last().click();
    await expect(control).toBeFocused();
  }
  // Quick Quests intentionally have no secondary or required Skill roles; those roles are
  // covered by the deterministic resolver suite and use this same reusable control.
  for (const label of ["Concepts", "Constraints"]) {
    await inspectGeneratedReference(label);
  }
  const generatedReference = page.getByRole("button", { name: /^Open Codex Peek for / }).first();
  await generatedReference.click();
  const peek = page.getByRole("dialog", { name: /.+/ });
  await expect(peek).toBeVisible();
  const peekVisuals = await peek.evaluate((element) => {
    const styles = getComputedStyle(element);
    return {
      backgroundColor: styles.backgroundColor,
      opacity: styles.opacity,
      borderLeftColor: styles.borderLeftColor,
      borderTopColor: styles.borderTopColor,
    };
  });
  expect(peekVisuals.backgroundColor).toBe("rgb(28, 27, 23)");
  expect(peekVisuals.opacity).toBe("1");
  expect(
    (page.viewportSize()?.width ?? 1280) < 768
      ? peekVisuals.borderTopColor
      : peekVisuals.borderLeftColor,
  ).toBe("rgb(214, 168, 75)");
  await expect(peek.getByRole("heading", { name: "Definition" })).toBeVisible();
  await expect(peek.getByRole("heading", { name: "In this Quest" })).toBeVisible();
  await expect(peek.getByRole("link", { name: "Open Full Codex Entry" })).not.toHaveAttribute(
    "target",
    "_blank",
  );
  if ((page.viewportSize()?.width ?? 1280) < 768) {
    await expect(peek).toHaveAttribute("aria-modal", "true");
  } else {
    await expect(peek).not.toHaveAttribute("aria-modal", "true");
  }
  await page.keyboard.press("Escape");
  await expect(peek).toHaveCount(0);
  await expect(generatedReference).toBeFocused();
  await expect(page.locator("#generated-quest-title")).toHaveText(title);

  const constraintReference = page
    .locator("dt", { hasText: "Constraints" })
    .locator("..")
    .getByRole("button", { name: /^Open Codex Peek for / })
    .first();
  const firstReferenceName = await generatedReference.innerText();
  const constraintName = await constraintReference.innerText();
  await expect(generatedReference).toHaveAttribute("aria-expanded", "false");
  await generatedReference.click();
  if ((page.viewportSize()?.width ?? 1280) < 768) {
    const references = peek.getByRole("group", { name: "Codex references" });
    const firstReference = references.getByRole("button", { name: firstReferenceName });
    const constraint = references.getByRole("button", { name: constraintName });
    await expect(firstReference).toHaveAttribute("aria-expanded", "true");
    await firstReference.click();
    await expect(peek).toHaveCount(0);
    await expect(generatedReference).toBeFocused();
    await generatedReference.click();
    await constraint.click();
    await expect(peek).toHaveAccessibleName(constraintName);
    await expect(firstReference).toHaveAttribute("aria-expanded", "false");
    await expect(constraint).toHaveAttribute("aria-expanded", "true");
    await constraint.click();
  } else {
    await expect(generatedReference).toHaveAttribute("aria-expanded", "true");
    await generatedReference.press("Enter");
    await expect(peek).toHaveCount(0);
    await expect(generatedReference).toBeFocused();
    await generatedReference.click();
    await constraintReference.press("Enter");
    await expect(peek).toHaveAccessibleName(constraintName);
    await expect(generatedReference).toHaveAttribute("aria-expanded", "false");
    await expect(constraintReference).toHaveAttribute("aria-expanded", "true");
    await constraintReference.focus();
    await page.keyboard.press("Escape");
  }
  await expect(peek).toHaveCount(0);
  await expect(constraintReference).toBeFocused();
  await expect(constraintReference).toHaveAttribute("aria-expanded", "false");

  await page.goto("/character");
  await page.goBack();
  await expect(page.locator("#generated-quest-title")).toHaveText(title);

  await page.getByRole("button", { name: "Save Quest" }).click();
  await expect(page.getByRole("button", { name: "Quest saved" })).toBeVisible();
  await page.getByRole("button", { name: "Start Quest" }).click();

  await expect(page).toHaveURL(/\/quest\/[0-9a-f-]+$/);
  const questId = new URL(page.url()).pathname.split("/").at(-1)!;
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  const overview = page.locator(".journey-header__status-strip");
  await expect(overview).toBeVisible();
  await expect(overview.locator(".journey-header__stat")).toHaveCount(5);
  await expect(page.locator(".journey-header__meta")).toHaveCount(0);
  await expect(page.locator(".journey-header__stat--status")).toHaveAttribute(
    "data-lifecycle",
    "ACTIVE",
  );
  const header = page.locator(".journey-header");
  await expect(header.locator(".journey-header__topics")).toHaveCount(0);
  await expect(overview).toBeVisible();
  expect(
    await overview.evaluate((strip) => {
      const card = strip.closest("header")!.getBoundingClientRect();
      const rect = strip.getBoundingClientRect();
      return (
        rect.left >= card.left &&
        rect.right <= card.right &&
        strip.scrollWidth <= strip.clientWidth + 1
      );
    }),
  ).toBe(true);
  const mapRail = page.getByRole("region", { name: "Map the Quest", exact: true });
  const topics = mapRail.locator('button[aria-controls^="component-"]');
  async function openComponents() {
    const show = page.getByRole("button", { name: "Show components", exact: true });
    if (await show.isVisible()) await show.click();
  }
  async function openMapReferences() {
    const show = page.getByRole("button", { name: "Show Quest references", exact: true });
    if (await show.isVisible()) await show.click();
  }
  await openComponents();
  await expect(page.getByText("In progress", { exact: true })).toBeVisible();
  const primaryTopic = topics.first();
  await expect(primaryTopic).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".map-topic__summary")).toBeVisible();
  await expect(page.getByRole("heading", { name: "What it is" })).toHaveCount(0);
  const mapReference = page
    .locator("#map-topic-title")
    .getByRole("button", { name: /^Open Codex Peek for / });
  await expect(mapReference).toHaveCSS("cursor", "pointer");
  await mapReference.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(mapReference).toBeFocused();
  await expect(primaryTopic).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".mec-stage", { hasText: "Map" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await openMapReferences();
  await expect(page.getByRole("heading", { name: "Linked pages" })).toBeVisible();
  await page.getByRole("link", { name: "Open or link a Workbook" }).click();
  await expect(page).toHaveURL(/\/workbooks\?quest=[0-9a-f-]+&stage=MAP&relationship=REFERENCE/);
  await expect(page.locator(".workbook-context")).toBeVisible();
  await page.getByRole("button", { name: "Quick Note" }).click();
  await expect(page.getByRole("button", { name: "Link current page" })).toBeEnabled();
  await page.getByRole("button", { name: "Link current page" }).click();
  await expect(page.getByText("Page linked to this Quest Journey.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Return to Journey" }).click();
  await expect(page).toHaveURL(`/quest/${questId}`);
  await expect(mapRail).toBeVisible();
  await openMapReferences();
  await page.getByRole("button", { name: /^Preview Quick Notes ·/ }).click();
  const linkedPage = page.getByRole("region", { name: "Explore page reference" });
  await expect(linkedPage.getByRole("article", { name: "Workbook page display" })).toBeVisible();
  await expect(linkedPage.getByRole("link", { name: "Open Full Workbook editor" })).toHaveAttribute(
    "href",
    /\/workbooks\?quest=[0-9a-f-]+&stage=MAP&relationship=REFERENCE&page=[0-9a-f-]+/,
  );
  await expect(page).toHaveURL(`/quest/${questId}`);
  await linkedPage.getByRole("button", { name: "Close page reference" }).click();
  await openComponents();
  const anotherTopic = topics.nth(1);
  await anotherTopic.click();
  await expect(anotherTopic).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".mec-stage", { hasText: "Map" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("heading", { name: "How to explore" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Beginner" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.getByRole("tab", { name: "Intermediate" }).click();
  await expect(page.getByRole("tab", { name: "Intermediate" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.locator(".map-topic__level-actions button")).toBeEnabled();
  await expectAccessible(page, "Quest Journey Map");

  await primaryTopic.click();
  await page.locator(".map-topic__level-actions button").click();
  const exploreRail = page.getByRole("region", { name: "Explore the Quest", exact: true });
  await expect(exploreRail).toBeVisible();
  await openComponents();
  await expect(exploreRail.getByLabel("Activity level")).toBeVisible();
  await expect(exploreRail.getByLabel("Learning activity")).toBeVisible();
  await expect(page.locator(".journey-tempo")).toHaveCount(0);
  const primaryModule = exploreRail.locator('button[aria-controls^="component-"]').first();
  await expect(primaryModule).toHaveAttribute("aria-expanded", "true");
  await expect(primaryModule).toHaveCSS("cursor", "pointer");
  await exploreRail.getByRole("button", { name: /^Add page to / }).click();
  const dialog = page.getByRole("dialog", { name: /^Add page to / });
  await dialog.getByRole("button", { name: "Link existing page" }).click();
  await expect(dialog.getByRole("searchbox")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await primaryModule.click();
  await expect(primaryModule).toHaveAttribute("aria-expanded", "false");
  await primaryModule.click();
  await expect(primaryModule).toHaveAttribute("aria-expanded", "true");
  await expect(exploreRail.getByText("No linked pages yet.")).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expectAccessible(page, "Quest Journey Explore");
  await page.reload();
  await expect(exploreRail).toBeVisible();
  const mobileCodex = page
    .getByRole("navigation", { name: "Mobile navigation" })
    .getByRole("link", { name: "Codex", exact: true });
  if (await mobileCodex.isVisible()) {
    await mobileCodex.click();
    await expect(page).toHaveURL(/\/codex$/);
    await page.goBack();
    await expect(page).toHaveURL(`/quest/${questId}`);
    await expect(exploreRail).toBeVisible();
    await expect(page.locator(".journey-header__stat--status")).toHaveAttribute(
      "data-lifecycle",
      "ACTIVE",
    );
  }
  await page
    .getByRole("navigation", { name: "Quest Journey stages" })
    .getByRole("button", { name: "Craft Create", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Create something using what you discovered" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "No Quest composition yet" })).toBeVisible();
  await expectAccessible(page, "Quest Journey Craft");

  await page.goto("/prototype/studio-atlas/home");
  const recentQuest = page
    .getByRole("region", { name: "Recent Quests" })
    .getByRole("link")
    .filter({ hasText: title });
  await expect(recentQuest).toHaveAttribute("href", `/quest/${questId}`);
  const craftMarker = recentQuest.locator(".atlas-stage-marker[data-stage='CRAFT']");
  await expect(craftMarker).toHaveText("Craft");
  await expect(
    craftMarker.locator("svg.atlas-stage-icon[aria-hidden='true'][focusable='false']"),
  ).toBeVisible();
  const craftArt = recentQuest.locator("picture img");
  await expect(craftArt).toHaveAttribute("alt", "");
  await craftArt.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      craftArt.evaluate((image: HTMLImageElement) =>
        image.complete && image.naturalWidth > 0 ? new URL(image.currentSrc).pathname : "",
      ),
    )
    .toMatch(/^\/images\/studio-atlas\/stages\/craft-(?:compact|wide)\.webp$/);
  await recentQuest.click();
  await expect(page).toHaveURL(`/quest/${questId}`);
  const stages = page.getByRole("navigation", { name: "Quest Journey stages" });
  await expect(stages.getByRole("button", { name: /^Craft/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.locator(".mec-stage", { hasText: "Map" }).click();
  await expect(mapRail).toBeVisible();
  await openComponents();
  await expect(primaryTopic).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole("button", { name: "Start Practice" }).click();
  await expect(page).toHaveURL(/\/session\/[0-9a-f-]+$/);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText("ACTIVE", { exact: true })).toBeVisible();
  const sessionReference = page.getByRole("button", { name: /^Open Codex Peek for / }).first();
  await sessionReference.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sessionReference).toBeFocused();
  await expect(page.getByText("ACTIVE", { exact: true })).toBeVisible();

  await page.goto(`/quest/${questId}`);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(mapRail).toBeVisible();
  await openComponents();
  await expect(primaryTopic).toBeVisible();
  await expect(page.getByRole("link", { name: "Session Workbook" })).toBeVisible();
});
