import { expect, test } from "@playwright/test";

import { expectAccessible, expectNoHorizontalOverflow } from "./helpers/accessibility";
import { completeGuestOnboarding, generateAndStartPractice } from "./helpers/player-flow";

test("public and guest entry states meet the automated WCAG 2.2 AA gate", async ({ page }) => {
  for (const [path, heading] of [
    ["/", "TURN PRACTICE INTO A QUEST."],
    ["/codex", "Musical reference"],
    ["/codex/concepts/dorian", "Dorian"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await expectAccessible(page, path);
  }

  await page.goto("/profile");
  const linkedEmail = page.getByLabel("Linked email");
  await expect(linkedEmail).toBeVisible();
  await linkedEmail.focus();
  await expect(linkedEmail).toBeFocused();
  await expectAccessible(page, "/profile account access");
});

test("desktop navigation exposes natural names with presentation-only uppercase", async ({
  page,
}) => {
  await page.goto("/");

  await expect(
    page.getByRole("link", { name: "Sound Uncharted home, Practice operating system" }),
  ).toBeVisible();
  for (const name of ["Play", "Development", "Learn", "System"] as const) {
    const heading = page.getByRole("heading", { name, exact: true });
    await expect(heading).toBeVisible();
    await expect(heading).toHaveCSS("text-transform", "uppercase");
  }
  await expect(page.getByText("Practice OS", { exact: true })).toHaveAttribute(
    "aria-hidden",
    "true",
  );
});

test("Skills pairs each musical domain with its own responsive illustration", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/skills");
  const domains = [
    ["Technique", "technique"],
    ["Fretboard", "fretboard"],
    ["Harmony & Theory", "harmony_theory"],
    ["Rhythm", "rhythm"],
    ["Ear & Musicianship", "ear_musicianship"],
    ["Creativity & Expression", "creativity_expression"],
  ];
  for (const [name, slug] of domains) {
    const group = page.getByRole("region", { name, exact: true });
    const image = group.locator("img.atlas-domain-art");
    await expect(group.getByRole("heading", { name, exact: true })).toBeVisible();
    await expect(image).toHaveAttribute("alt", "");
    await expect(image).toHaveAttribute("src", `/images/studio-atlas/domains/${slug}.webp`);
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        image.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0),
      )
      .toBe(true);
    const selectedPath = await image.evaluate(
      (node: HTMLImageElement) => new URL(node.currentSrc).pathname,
    );
    expect(selectedPath).toBe(`/images/studio-atlas/domains/${slug}-640.webp`);
  }
  await expectNoHorizontalOverflow(page);
});

test("authenticated practice surfaces meet the automated WCAG gate", async ({ page }) => {
  await page.goto("/onboarding");
  await expect(page.getByRole("heading", { name: "Set your starting point." })).toBeVisible({
    timeout: 15_000,
  });
  await expectAccessible(page, "/onboarding");
  await completeGuestOnboarding(page);

  for (const path of [
    "/character",
    "/skills",
    "/generate",
    "/training",
    "/profile",
    "/history",
  ] as const) {
    await page.goto(path);
    await page.locator("main").waitFor();
    await expectAccessible(page, path);
  }

  await page.goto("/profile");
  const deleteTrigger = page.getByRole("button", { name: "Delete this Player" });
  await deleteTrigger.click();
  await expect(
    page.getByRole("heading", { name: "Permanently delete this Player?" }),
  ).toBeFocused();
  await expectAccessible(page, "deletion confirmation");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(deleteTrigger).toBeFocused();

  const sessionId = await generateAndStartPractice(page);
  await expectAccessible(page, "active Session");
  await page.getByRole("button", { name: "+1 rep" }).click();
  await page.getByRole("button", { name: "End Session" }).click();
  await page.getByRole("link", { name: "Record Result" }).click();
  await expectAccessible(page, "Result entry");
  await page.getByLabel("Challenge fit").selectOption("GOOD_CHALLENGE");
  await page.getByLabel("Notes").fill("UX-005 accessibility flow");
  await page.getByRole("button", { name: "Record Result" }).click();
  await expect(page.getByLabel("Final Result")).toBeVisible();
  await expectAccessible(page, "Result complete");
  await page.goto(`/history/${sessionId}`);
  await expectAccessible(page, "History detail");
});

test("Studio Atlas preview has readable responsive components and keyboard dialog recovery", async ({
  page,
}) => {
  test.setTimeout(90_000);
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 820, height: 1180 },
    { width: 390, height: 844 },
    { width: 320, height: 700 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/prototype/studio-atlas");
    await expect(
      page.getByRole("heading", { name: "A world of musical discovery." }),
    ).toBeVisible();
    await expect(page.locator(".sa-domain")).toHaveCount(6);
    await expect(page.locator(".sa-cover-item")).toHaveCount(3);
    await expect(page.getByRole("button", { name: "Unavailable", exact: true })).toBeDisabled();
    const trigger = page.getByRole("button", { name: "Preview contextual panel" });
    expect((await trigger.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await expectAccessible(page, `Studio Atlas ${viewport.width}`);
    await expectNoHorizontalOverflow(page);
    await trigger.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Scale-Degree Recognition" });
    await expect(dialog).toBeVisible();
    await expectAccessible(page, "Studio Atlas contextual panel");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    const toggle = page.getByRole("button", { name: "Dark reading surface" });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".sa-reading")).not.toHaveClass(/sa-reading--paper/);
    await expectAccessible(page, "Studio Atlas dark reading surface");
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".studio-atlas")).toHaveCSS("--sa-motion", /^0(?:ms|s)$/);
  await expect(page.getByRole("button", { name: "Preview contextual panel" })).toHaveCSS(
    "transition-duration",
    /^0s(?:, 0s)*$/,
  );
});

test("F2 guest-free dashboard and compact navigation are accessible", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  let signups = 0;
  const dailyArtworkRequests: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes("/auth/v1/signup")) signups += 1;
    if (request.url().includes("/images/studio-atlas/dashboard/daily-waypoint-")) {
      dailyArtworkRequests.push(request.url());
    }
  });
  await page.goto("/prototype/studio-atlas/home");
  await expect(page.getByRole("link", { name: "Start playing" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "Your progress" })).toHaveCount(0);
  expect(signups).toBe(0);
  await expect(page.locator(".sa-visitor-feature")).toHaveCount(6);
  await expect(page.getByRole("link", { name: "Create your Player" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recent Quests" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Boredom Buster" })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Explore Sound Uncharted" })).toHaveCount(0);
  const sidebar = page.getByRole("complementary", { name: "Primary navigation" });
  await expect(sidebar.getByRole("link", { name: "Workbooks" })).toBeVisible();
  await expect(sidebar.getByRole("link", { name: "Home", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  const collapse = sidebar.getByRole("button", { name: "Collapse sidebar" });
  await collapse.click();
  await expect(sidebar.getByRole("button", { name: "Expand sidebar" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(sidebar.getByRole("link", { name: "Workbooks" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expectAccessible(page, "F2 compact desktop shell");
  await sidebar.getByRole("button", { name: "Expand sidebar" }).click();
  await expectAccessible(page, "F2 expanded desktop shell");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(sidebar).toBeHidden();
  await expectNoHorizontalOverflow(page);
  await expectAccessible(page, "F2 mobile landing");
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  const menu = page.getByRole("dialog", { name: "Navigation menu" });
  await expect(menu.getByRole("link", { name: "Workbooks" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  expect(dailyArtworkRequests).toEqual([]);
});

test("visitor landing loads the composition for each screen and keeps its actions reachable", async ({
  page,
}) => {
  for (const [width, height, image] of [
    [320, 700, "ridge-portrait.webp"],
    [390, 844, "ridge-portrait.webp"],
    [820, 1000, "ridge-medium.webp"],
    [1440, 900, "ridge-wide.webp"],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/prototype/studio-atlas/home");
    const landing = page.locator(".sa-landing-hero");
    const art = landing.locator("picture img");
    await expect(art).toHaveAttribute("alt", "");
    await expect
      .poll(() =>
        art.evaluate((node: HTMLImageElement) =>
          node.complete && node.naturalWidth > 0 ? new URL(node.currentSrc).pathname : null,
        ),
      )
      .toBe(`/images/studio-atlas/landing/${image}`);
    const start = landing.getByRole("link", { name: "Start playing" });
    await expect(start).toHaveAttribute("href", "/onboarding");
    await expect(start).toBeInViewport({ ratio: 1 });
    const signIn = landing.getByRole("link", { name: "Sign in to an existing Player" });
    await expect(signIn).toHaveAttribute("href", "/profile?account=signin");
    await start.focus();
    await page.keyboard.press("Tab");
    await expect(signIn).toBeFocused();
    await expectNoHorizontalOverflow(page);
  }
});

test("F2 dashboard uses real guest data and prioritizes an open Session", async ({ page }) => {
  test.setTimeout(90_000);
  await completeGuestOnboarding(page);
  await page.goto("/prototype/studio-atlas/home");
  const home = page.locator(".sa-home");
  await expect(home.getByRole("heading", { name: "Build on a skill you know" })).toBeVisible({
    timeout: 20_000,
  });
  await expect(home.getByRole("link", { name: "Explore your Skills" })).toHaveAttribute(
    "href",
    "/skills",
  );
  await expect(home.getByRole("heading", { name: "Your progress" })).toHaveCount(0);
  const daily = home.getByRole("region", { name: "Boredom Buster" });
  await expect(daily).toHaveCount(0);
  await expectAccessible(page, "New learner Home");
  await home.getByRole("button", { name: "Show full dashboard" }).click();
  await expect(home.getByRole("heading", { name: "Your progress" })).toBeVisible({
    timeout: 20_000,
  });
  const protectGuest = home.getByRole("link", { name: "Protect your progress" });
  await expect(protectGuest).toBeVisible();
  await expect(protectGuest).toHaveAttribute("href", "/profile?account=protect");
  await expect(home.getByRole("link", { name: "Sign in to an existing Player" })).toHaveAttribute(
    "href",
    "/profile?account=signin",
  );
  await expect(home.getByRole("heading", { name: "Character Level 1" })).toBeVisible();
  await expect(home.getByText("0 practice XP", { exact: true })).toBeVisible();
  await expect(home.getByRole("heading", { name: "Recent Workbooks" })).toBeVisible();
  await expect(home.getByRole("heading", { name: "Recent Quests" })).toBeVisible();
  const waypoint = daily.locator("img");
  await waypoint.scrollIntoViewIfNeeded();
  await expect(waypoint).toHaveAttribute("alt", "");
  await expect
    .poll(() =>
      waypoint.evaluate((image: HTMLImageElement) =>
        image.complete && image.naturalWidth > 0 ? new URL(image.currentSrc).pathname : null,
      ),
    )
    .toMatch(/^\/images\/studio-atlas\/dashboard\/daily-waypoint-(480|960)\.webp$/);
  await expect(daily.getByRole("link", { name: "Explore today's challenge" })).toHaveAttribute(
    "href",
    "/generate?daily=1",
  );
  await expect(home.getByRole("link", { name: "Read Codex entry" })).toHaveAttribute(
    "href",
    /^\/codex\/(skills|concepts)\//,
  );
  await expect(home.getByRole("heading", { name: "Practice setup" })).toBeVisible();
  await expect(home.getByRole("heading", { name: "Learning path" })).toBeVisible();
  await expect(home.locator(".sa-visitor-feature")).toHaveCount(0);
  await expect(home.getByRole("link", { name: "Quick Quest", exact: true })).toBeVisible();
  await expectAccessible(page, "F2 new Player");
  const sessionId = await generateAndStartPractice(page);
  await page.goto("/prototype/studio-atlas/home");
  await expect(home.getByRole("link", { name: "Resume Session" })).toHaveAttribute(
    "href",
    `/session/${sessionId}`,
    { timeout: 20_000 },
  );
  await expect(home.getByRole("link", { name: "Quick Quest", exact: true })).toHaveCount(0);
  await expect(daily.getByText(/current Session/i)).toBeVisible();
  await expect(home.getByRole("link", { name: "Explore today\'s challenge" })).toHaveCount(0);
  await expect(home.locator(".sa-home-quest-card").first()).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expectNoHorizontalOverflow(page);
  await expectAccessible(page, "F2 active Session dashboard");
  await home.getByRole("link", { name: "Resume Session" }).click();
  await expect(page).toHaveURL(new RegExp(`/session/${sessionId}$`));
});

test("F2-R1 daily challenge uses explicit generation and preserves an existing draft", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await completeGuestOnboarding(page);
  await page.goto("/generate?daily=1");
  await expect(page.getByRole("heading", { name: "Boredom Buster" })).toBeVisible();
  const dailyChoice = page.locator('.atlas-discovery-option[data-current="true"]');
  await expect(dailyChoice.getByRole("heading", { name: "Daily challenge" })).toBeVisible();
  await expect(dailyChoice.locator("img")).toHaveAttribute("src", /discovery\/canyon-480\.webp$/);
  await expect(page.locator("#generated-quest-title")).toHaveCount(0);
  await page.getByRole("button", { name: "Generate Quest" }).click();
  const title = page.locator("#generated-quest-title");
  await expect(title).toBeVisible();
  const generated = await title.innerText();
  await page.reload();
  await expect(title).toHaveText(generated);
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "Generate Another" }).click();
  await expect(title).toHaveText(generated);
  await expectAccessible(page, "F2-R1 daily challenge");
});

test("F3B discovery, real Quest reveal, filtering and lifecycle actions work at desktop and phone widths", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await completeGuestOnboarding(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/generate");
  const discovery = page.locator(".atlas-discovery");
  await expect(discovery.getByRole("heading", { name: "Quick Quest", exact: true })).toBeVisible();
  for (const [title, scene] of [
    ["Quick Quest", "ridge"],
    ["Recommended Training", "archive"],
    ["Boredom Buster", "canyon"],
  ]) {
    const art = discovery
      .getByRole("article")
      .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
      .locator("img");
    await art.scrollIntoViewIfNeeded();
    await expect(art).toHaveAttribute("alt", "");
    await expect
      .poll(() =>
        art.evaluate((image: HTMLImageElement) =>
          image.complete && image.naturalWidth ? new URL(image.currentSrc).pathname : "",
        ),
      )
      .toMatch(new RegExp(`/discovery/${scene}-(480|960)\\.webp$`));
  }
  await expect(discovery.getByRole("link", { name: "Explore Training" })).toHaveAttribute(
    "href",
    "/training",
  );
  await expect(discovery.getByRole("link", { name: "Open daily challenge" })).toHaveAttribute(
    "href",
    "/generate?daily=1",
  );
  await expectAccessible(page, "F3B discovery");
  await page.getByRole("button", { name: "Generate Quest" }).click();
  const reveal = page.locator(".generate-preview");
  const title = page.locator("#generated-quest-title");
  await expect(title).toBeVisible();
  const generatedTitle = await title.innerText();
  await expect(reveal.getByRole("heading", { name: "Objective", exact: true })).toBeVisible();
  await expect(reveal.getByRole("heading", { name: "Quest ingredients" })).toBeVisible();
  const generatedIdentity = reveal.locator(".atlas-quest-identity");
  await expect(generatedIdentity).toBeVisible();
  const domainSlug = (await generatedIdentity.getAttribute("data-domain"))!;
  const domainName = await generatedIdentity.locator("strong").innerText();
  await reveal.getByText(/^Success criteria/).click();
  expect(await reveal.locator(".atlas-quest-criteria li").count()).toBeGreaterThan(0);
  await expect(page.getByRole("button", { name: "Start Practice", exact: true })).toHaveCount(0);
  await expectAccessible(page, "F3B Quest reveal");
  await expectNoHorizontalOverflow(page);
  await page.setViewportSize({ width: 320, height: 700 });
  await expectNoHorizontalOverflow(page);
  await expectAccessible(page, "F3B narrow reveal");
  await page.getByRole("button", { name: "Save Quest", exact: true }).click();
  await page.getByRole("link", { name: "View Saved Quests", exact: true }).click();
  const library = page.locator(".atlas-quest-library");
  const card = library.locator(".quest-library-card");
  await expect(card).toHaveCount(1);
  await expect(card.getByRole("heading", { name: generatedTitle, exact: true })).toBeVisible();
  await expect(card).toHaveAttribute("data-lifecycle", "SAVED");
  const banner = card.locator(".atlas-quest-identity");
  await expect(banner).toHaveAttribute("data-domain", domainSlug);
  await expect(banner.getByText(domainName, { exact: true })).toBeVisible();
  const artwork = banner.locator("img.atlas-domain-art");
  const domainArtPath = `/images/studio-atlas/domains/${domainSlug}.webp`;
  await expect(artwork).toHaveAttribute("alt", "");
  await expect(artwork).toHaveAttribute("src", domainArtPath);
  await artwork.scrollIntoViewIfNeeded();
  await expect(artwork).toBeVisible();
  await expect
    .poll(() => artwork.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
  const mapMarker = card.locator(".atlas-stage-marker[data-stage='MAP']");
  await expect(mapMarker).toHaveText("Map");
  await expect(
    mapMarker.locator("svg.atlas-stage-icon[aria-hidden='true'][focusable='false']"),
  ).toBeVisible();
  await expectAccessible(page, "F3B narrow Quest library");
  await expectNoHorizontalOverflow(page);
  await library.getByLabel("Search loaded Quests").fill("zz-unmatched-musical-title");
  await expect(library.getByRole("heading", { name: "No matching loaded Quests" })).toBeVisible();
  await expect(card).toHaveCount(0);
  await library.getByRole("button", { name: "Clear filters" }).click();
  await expect(card).toHaveCount(1);
  await library.getByLabel("Lifecycle").selectOption("ACTIVE");
  await expect(card).toHaveCount(0);
  await library.getByLabel("Lifecycle").selectOption("SAVED");
  await expect(card).toHaveCount(1);
  await library.getByLabel("Musical domain").selectOption(domainSlug);
  await expect(card).toHaveCount(1);
  await library.getByRole("button", { name: "Clear filters" }).click();
  await card.getByRole("button", { name: /^Archive / }).click();
  await expect(card).toHaveAttribute("data-lifecycle", "ARCHIVED");
  await expect(card.getByRole("button", { name: "Start Practice", exact: true })).toHaveCount(0);
  await card.getByRole("button", { name: /^Restore / }).click();
  await expect(card).toHaveAttribute("data-lifecycle", "SAVED");
  await page.setViewportSize({ width: 1440, height: 900 });
  await expectAccessible(page, "F3B desktop library");
  await expectNoHorizontalOverflow(page);
  await card.getByRole("link", { name: "Open Quest", exact: true }).click();
  await expect(page).toHaveURL(/\/workshop\?quest=[0-9a-f-]+$/);
  await expect(page.getByRole("heading", { name: generatedTitle, exact: true })).toBeVisible();
  const journeyHeader = page.locator(".journey-header");
  await expect(journeyHeader.getByText(domainName, { exact: true })).toBeVisible();
  const journeyArt = journeyHeader.locator("img.atlas-domain-art");
  await expect(journeyArt).toHaveAttribute("src", domainArtPath);
  await expect(journeyArt).toBeVisible();

  await page.setViewportSize({ width: 320, height: 700 });
  const components = page.getByRole("region", { name: "Map the Quest", exact: true });
  await expect(journeyHeader.locator(".journey-header__topics")).toHaveCount(0);
  await components.getByRole("button", { name: "Show components" }).click();
  const lastTopic = components.locator('button[aria-controls^="component-"]').last();
  await lastTopic.focus();
  await page.keyboard.press("Enter");
  await expect(lastTopic).toBeFocused();
  await expect(lastTopic).toHaveAttribute("aria-expanded", "true");
  await expectNoHorizontalOverflow(page);

  const stages = page.getByRole("navigation", { name: "Quest Journey stages" });
  for (const name of ["Map", "Explore", "Craft"]) {
    const button = stages.getByRole("button", { name: new RegExp(`\\b${name}\\b`, "i") });
    await expect(button.locator("svg.atlas-stage-icon[aria-hidden='true']")).toBeVisible();
    await expect(button).toHaveAttribute("aria-pressed", String(name === "Map"));
  }
  const craft = stages.getByRole("button", { name: /Craft/i });
  await craft.click();
  await expect(craft).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(stages.getByRole("button", { pressed: true })).toHaveAccessibleName(/Craft/i);
  await expect(journeyHeader.locator(".journey-header__stat--stage dd")).toHaveText("Craft");
  const information = page.getByRole("complementary", { name: "Workspace information" });
  const activity = information.locator("summary").filter({ hasText: /^Practice Activity/ });
  await expect(activity).toContainText("0 Sessions");
  await activity.press("Enter");
  await expect(
    information
      .getByRole("region", { name: "Recent Sessions" })
      .getByText("No Sessions yet. This is activity history, not a measure of ability."),
  ).toBeVisible();
});

test("browsing keeps the desktop rail and Learning pages use the header menu", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/codex");
  const side = page.getByRole("complementary", { name: "Primary navigation" });
  const codex = side.getByRole("link", { name: "Codex", exact: true });
  await expect(codex).toBeVisible();
  await expect(codex).toHaveAttribute("aria-current", "page");
  await page.goto("/learn/first-notes");
  await expect(side).toBeHidden();
  const links = page.getByRole("navigation", { name: "Application navigation" });
  await expect(links.getByRole("link", { name: "Learning Paths", exact: true })).toBeVisible();
  const trigger = page.getByRole("button", { name: "Open navigation menu" });
  await trigger.click();
  const menu = page.getByRole("dialog", { name: "Navigation menu" });
  await expect(menu.getByRole("link", { name: "Workshop", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await links.getByRole("link", { name: "Learning Paths", exact: true }).click();
  await expect(page).toHaveURL(/\/learn\/paths$/);
  await expect(side).toBeHidden();
  await expect(trigger).toBeVisible();
  await expect(links.getByRole("link", { name: "Learning Paths", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("First notes lets a new guitarist hear and follow a phrase without starting a Session", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes("/rest/v1/"))
      writes.push(request.url());
  });
  await page.goto("/learn/first-notes");
  await expect(page.getByRole("heading", { name: "Play your first note" })).toBeVisible();
  await page.getByRole("link", { name: "Try a fretted note" }).click();
  await expect(page.getByRole("heading", { name: "Make the note go higher" })).toBeVisible();
  await page.getByRole("link", { name: "Try a short melody" }).click();
  await expect(
    page.getByRole("heading", { name: "Play the opening of Frère Jacques" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "First melody", exact: true })).toHaveAttribute(
    "aria-current",
    "step",
  );
  await expect(page.locator("audio")).toHaveAttribute("src", "/audio/first-notes/melody.mp3");
  await expectNoHorizontalOverflow(page);
  await expectAccessible(page, "One-string melody");
  expect(writes).toEqual([]);
});

test("Learning Paths preserves a visitor's chosen Skill through onboarding and Objective resume", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/learn/paths");
  await expect(page.getByRole("heading", { name: "Triad Navigator" })).toBeVisible();
  const index = page.getByRole("navigation", { name: "Skills on this path" });
  await index.getByRole("link", { name: "Objective 2, Find C three ways" }).click();
  const step = page.getByRole("article", { name: "Find C three ways" });
  const setup = step.getByRole("link", { name: "Set up a Player to play Find C three ways" });
  await expect(setup).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expectAccessible(page, "Visitor learning map");
  await setup.click();
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === "/onboarding" &&
      url.searchParams.get("next") === "/learn/paths#find-three-inversions",
  );
  await completeGuestOnboarding(page);
  await page.getByRole("link", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/\/learn\/paths#find-three-inversions$/);
  await expect(page.getByText("0 of 6 Objectives cleared")).toBeVisible();
  await step.getByRole("link", { name: "Open Objective: Find C three ways" }).click();
  await expect(page).toHaveURL(/\/quest\/[0-9a-f-]+$/);
  await expect(page.getByRole("heading", { name: "With your guitar" })).toBeVisible();
  const saved = page.url();
  await page.goto("/learn/paths");
  await expect(step.getByText("In progress")).toBeVisible();
  await expect(page.getByText("0 of 6 Objectives cleared")).toBeVisible();
  await step.getByRole("link", { name: "Resume Objective: Find C three ways" }).click();
  await expect(page).toHaveURL(saved);
});
