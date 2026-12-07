import { expect, test } from "@playwright/test";

import { expectAccessible, expectNoHorizontalOverflow } from "./helpers/accessibility";

test("core public surfaces fit small phone, tablet, and mobile WebKit", async ({
  page,
}, testInfo) => {
  for (const path of ["/", "/profile", "/onboarding", "/generate", "/codex"] as const) {
    await page.goto(path);
    if (path === "/generate") {
      // Onboarding may have already established a guest identity. Wait for
      // either the ready Generate control or the redirected setup surface.
      const ready = page.getByRole("button", { name: "Generate Quest", exact: true });
      const setup = page.getByRole("heading", { name: "Set your starting point." });
      const retry = page.getByRole("button", { name: "Retry Player setup" });
      await expect(ready.or(setup).or(retry)).toBeVisible({ timeout: 30_000 });
      if (await ready.isVisible()) await expect(ready).toBeEnabled();
    }
    await page.locator("main").waitFor();
    await expectNoHorizontalOverflow(page);
  }

  const controls = page.locator(
    "button:visible, input:visible, select:visible, a.action-button:visible, a.nav-link:visible",
  );
  const count = Math.min(await controls.count(), 20);
  for (let index = 0; index < count; index += 1) {
    const control = controls.nth(index);
    const box = await control.boundingBox();
    if (!box || Math.max(box.width, box.height) >= 44) continue;

    const identity = await control.evaluate((element) => ({
      tag: element.tagName.toLowerCase(),
      accessibleName: element.getAttribute("aria-label") ?? "",
      text: element.textContent?.trim() ?? "",
      computedMinHeight: getComputedStyle(element).minHeight,
      touchTargetToken: getComputedStyle(element).getPropertyValue("--touch-target-min"),
    }));
    throw new Error(
      `Touch target below 44px: route=${page.url()} project=${testInfo.project.name} ` +
        `tag=${identity.tag} accessibleName=${JSON.stringify(identity.accessibleName)} ` +
        `text=${JSON.stringify(identity.text)} width=${box.width} height=${box.height} ` +
        `computedMinHeight=${identity.computedMinHeight} ` +
        `touchTargetToken=${JSON.stringify(identity.touchTargetToken)}`,
    );
  }
});

test("Get Ready to Play is a public and keyboard-accessible guitar reference", async ({ page }) => {
  const response = await page.goto("/learn/get-ready-to-play");
  expect(response?.status()).toBe(200);
  const guide = page.getByRole("article", { name: "Get Ready to Play" });
  const topics = guide.getByRole("navigation", { name: "Get Ready to Play topics" });
  await expect(topics.getByRole("link")).toHaveText([
    "Get to Know Your Guitar",
    "Get Comfortable",
    "Tune Your Guitar",
    "Prepare Your Hands",
    "Read Guitar Tablature",
    "Use a Metronome",
  ]);
  await expect(guide.getByRole("link", { name: "Play Your First Melody" })).toHaveAttribute(
    "href",
    "/learn/paths/first-notes",
  );
  await expect(guide.getByRole("link", { name: "Standard Tuning in the Codex" })).toHaveAttribute(
    "href",
    "/codex/contexts/standard_tuning",
  );

  const tabTopic = topics.getByRole("link", { name: "Read Guitar Tablature" });
  await tabTopic.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/learn\/get-ready-to-play#read-guitar-tablature$/);
  const tablature = guide.getByRole("region", { name: "Read Guitar Tablature", exact: true });
  const highE = tablature.getByRole("row", { name: /String 1, E4/ });
  await expect(highE.getByRole("cell")).toHaveText(["0", "2", "4", "0"]);
  const firstFret = highE.getByRole("cell").first().locator("span");
  await expect(firstFret).toHaveCSS("color", "rgb(214, 175, 112)");
  await expect(firstFret).toHaveCSS("background-color", "rgb(23, 30, 35)");
  await expect(tablature.locator("audio[controls]")).toHaveAttribute(
    "src",
    "/audio/first-notes/melody.mp3",
  );
  const comfort = guide.getByRole("region", { name: "Get Comfortable", exact: true });
  await expect(comfort.getByRole("heading", { name: "Develop good habits early" })).toBeVisible();
  await expect(
    comfort.locator("#seated-and-standing-with-a-strap").getByRole("listitem"),
  ).toHaveCount(5);
  await expect(comfort.locator("#seated-without-a-strap").getByRole("listitem")).toHaveCount(3);
  const metronomeTopic = topics.getByRole("link", { name: "Use a Metronome" });
  await metronomeTopic.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/learn\/get-ready-to-play#use-a-metronome$/);
  await expect(guide.getByRole("heading", { name: "Find a comfortable pulse" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expectAccessible(page, "Get Ready to Play");
});

test("representative content reflows at effective 200 percent zoom", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 900 });
  await page.addStyleTag({ content: "html { zoom: 2; }" });
  for (const path of ["/", "/codex/concepts/dorian"] as const) {
    await page.goto(path);
    await page.addStyleTag({ content: "html { zoom: 2; }" });
    await page.locator("main").waitFor();
    await expectNoHorizontalOverflow(page);
  }
});

test("MEC-R13 mobile Codex is a persistent one-tap library destination", async ({ page }) => {
  for (const viewport of [
    { width: 320, height: 720 },
    { width: 390, height: 844 },
    { width: 740, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Mobile navigation" });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole("link")).toHaveCount(5);
    const codex = nav.getByRole("link", { name: "Codex", exact: true });
    await expect(codex).toHaveAttribute("href", "/codex");
    for (const link of await nav.getByRole("link").all()) {
      const box = await link.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
    await expectNoHorizontalOverflow(page);
    await codex.click();
    await expect(page).toHaveURL(/\/codex$/);
    await expect(page.getByRole("heading", { name: "Musical reference" })).toBeVisible();
    await expect(codex).toHaveAttribute("aria-current", "page");
    await page.goto("/codex/concepts/dorian");
    await expect(codex).toHaveAttribute("aria-current", "page");
    await expectNoHorizontalOverflow(page);
    await page.goto("/profile");
    await expect(codex).toBeVisible();
    await expect(codex).not.toHaveAttribute("aria-current", "page");
    await codex.click();
    await expect(page).toHaveURL(/\/codex$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/profile$/);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator(".mobile-nav")).toBeHidden();
  await expect(
    page
      .getByRole("complementary", { name: "Primary navigation" })
      .getByRole("link", { name: "Codex", exact: true }),
  ).toBeVisible();
});

test("learning navigation keeps the same destinations on desktop and phone", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/prototype/studio-atlas/home");
  const groups = ["Develop", "Play", "Tools", "Account"];
  const rail = page.locator("#primary-sidebar-links");
  await expect(rail.getByRole("heading")).toHaveText(groups);
  await expect(rail.getByRole("link").first()).toHaveAccessibleName("Home");
  const fullRoutes = await rail
    .getByRole("link")
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
  await expect(rail.getByRole("group", { name: "Play", exact: true }).getByRole("link")).toHaveText(
    ["Quest Library", "Quest Generator", "Character"],
  );
  await expect(
    rail
      .getByRole("group", { name: "Tools", exact: true })
      .getByRole("link", { name: "Arpeggio Builder" }),
  ).toHaveAttribute("href", "/prototype/codex-v2/advanced-arpeggio-builder");
  await page.setViewportSize({ width: 320, height: 720 });
  const bar = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(bar.getByRole("link")).toHaveText([
    "Home",
    "Training",
    "Codex",
    "Quests",
    "Workbooks",
  ]);
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  const menu = page.getByRole("dialog", { name: "Navigation menu" });
  await expect(menu.getByRole("heading")).toHaveText(groups);
  await expect(menu.getByRole("link").first()).toBeFocused();
  expect(
    await menu
      .getByRole("link")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
  ).toEqual(fullRoutes);
  await expectNoHorizontalOverflow(page);
  await menu.getByRole("link", { name: "Workbooks", exact: true }).click();
  await expect(page).toHaveURL(/\/workbooks$/);
  await expect(menu).toBeHidden();
});
