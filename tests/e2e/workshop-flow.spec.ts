import { expect, test } from "@playwright/test";
import { expectAccessible, expectNoHorizontalOverflow } from "./helpers/accessibility";
import { completeGuestOnboarding } from "./helpers/player-flow";

test("the Workshop gives Workbook navigation and the current stage their own space", async ({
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
    const navigator = workshop.getByRole("navigation", { name: "Workbook navigation" });
    if (width === 1440) {
      const topNav = page.getByRole("navigation", { name: "Application navigation" });
      await expect(topNav).toBeVisible();
      const header = await workshop.locator("header").first().boundingBox();
      const banner = await scene.boundingBox();
      const pane = await navigator.boundingBox();
      const stages = await workshop
        .getByRole("navigation", { name: "Workshop stages" })
        .boundingBox();
      expect(banner!.width).toBeGreaterThanOrEqual(header!.width * 0.95);
      expect(pane!.x + pane!.width).toBeLessThanOrEqual(stages!.x + 1);
    } else {
      const toggle = navigator.getByRole("button", { name: /^Workbooks/ });
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      await toggle.click();
      await expect(navigator.getByRole("link", { name: "Open starter Workbook" })).toBeVisible();
    }
    await expectNoHorizontalOverflow(page);
  }
});

test("a visitor can read the prepared Frère Jacques Workbook and play its reference", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workshop");
  const navigator = page.getByRole("navigation", { name: "Workbook navigation" });
  await navigator.getByRole("link", { name: "Open starter Workbook" }).click();
  await expect(page).toHaveURL(/\/workbooks\/frere-jacques\/listen$/);
  const audio = page.locator("main audio");
  await expect(audio).toHaveAttribute("src", "/audio/first-notes/melody.mp3");
  await audio.evaluate(async (player: HTMLAudioElement) => {
    player.muted = true;
    await player.play();
  });
  await expect
    .poll(() => audio.evaluate((player: HTMLAudioElement) => player.currentTime))
    .toBeGreaterThan(0);
  await audio.evaluate((player: HTMLAudioElement) => player.pause());
  await page
    .getByRole("link", { name: /Try a different ending/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/workbooks\/frere-jacques\/experiment$/);
  await page
    .getByRole("link", { name: /Write your answer/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/workbooks\/frere-jacques\/compose$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Write your answer" })).toBeVisible();
});

test("a personal copy keeps the starter Workbook recording", async ({ page }) => {
  await page.goto("/onboarding");
  await expect(page.getByRole("heading", { name: "Set your starting point." })).toBeVisible();
  await page.goto("/workbooks/frere-jacques/listen");
  await page.getByRole("button", { name: "Save this page to a workbook" }).click();
  const save = page.getByRole("form", { name: "Save page to a workbook" });
  await save.getByRole("combobox").selectOption("quick-notes");
  await save.getByLabel("Page title").fill("My listening notes");
  await save.getByRole("button", { name: "Save as new page" }).click();
  await page.getByRole("link", { name: "Open saved page" }).click();
  const display = page.getByRole("article", { name: "Workbook page display" });
  if (!(await display.isVisible()))
    await page.getByRole("button", { name: "Display", exact: true }).click();
  await expect(display.locator("audio")).toHaveAttribute("src", "/audio/first-notes/melody.mp3");
});

test("a musical experiment carries into a saved, editable Workshop Page", async ({ page }) => {
  await page.goto("/onboarding");
  await expect(page.getByRole("heading", { name: "Set your starting point." })).toBeVisible();
  const skip = page.getByRole("button", { name: "Skip setup and play" });
  if (await skip.isVisible()) {
    await skip.click();
    await expect(page.getByText("PLAYER READY")).toBeVisible();
  } else {
    await completeGuestOnboarding(page);
  }
  await page.goto("/workshop");
  const workshop = page.getByRole("article", { name: "Workshop", exact: true });
  await expect(workshop.getByRole("heading", { name: "Hear the opening" })).toBeVisible();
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

test("a guided Quest clear persists on the skill map and reopens the same Journey", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await completeGuestOnboarding(page);
  await page.goto("/learn/paths");
  await expect(page.getByText("0 of 6 Objectives cleared")).toBeVisible();
  const firstStep = page.getByRole("article", { name: "Change one note" });
  await firstStep.getByRole("link", { name: /^Open Objective/ }).click();
  await expect(page).toHaveURL(/\/quest\/[0-9a-f-]{36}$/);
  const questUrl = page.url();
  await expect(page.getByRole("heading", { name: "With your guitar" })).toBeVisible();
  await page.getByRole("button", { name: "Start Practice" }).click();
  await expect(page).toHaveURL(questUrl);

  // The persisted Session clock determines eligibility; advancing browser time would not.
  const timer = page.getByText("ACTIVE TIME", { exact: true }).locator("..").locator("strong");
  await expect
    .poll(
      async () => {
        const [minutes, seconds] = (await timer.innerText()).split(":").map(Number);
        return minutes * 60 + seconds;
      },
      { timeout: 80_000, intervals: [1000] },
    )
    .toBeGreaterThanOrEqual(61);
  await page.getByRole("button", { name: "End Session" }).click();
  await page.getByRole("button", { name: "Check my practice" }).click();
  const observations = page.getByLabel("Self-reported observation");
  await expect(observations).toHaveCount(2);
  for (const observation of await observations.all()) await observation.selectOption("true");
  await page.getByRole("button", { name: "Record Result" }).click();
  await expect(page.getByLabel("Final Result")).toContainText("CLEARED");
  await page
    .getByRole("navigation", { name: "Learning Path Objectives" })
    .getByRole("link", { name: "Triad Navigator" })
    .click();
  await expect(page.getByText("1 of 6 Objectives cleared")).toBeVisible();
  await page.reload();
  await expect(page.getByText("1 of 6 Objectives cleared")).toBeVisible();
  await firstStep.getByRole("link", { name: /^Revisit Objective/ }).click();
  await expect(page).toHaveURL(questUrl);
});

test("the guided reference plays the selected tab and survives a Workbook save", async ({
  page,
  isMobile,
}) => {
  await completeGuestOnboarding(page);
  await page.goto("/learn/paths");
  await page
    .getByRole("article", { name: "Change one note" })
    .getByRole("link", { name: /Open Objective/ })
    .click();
  const music = page.getByRole("region", { name: "Listening and tablature" });
  const recording = page.getByRole("region", { name: "Objective recording" });
  const player = recording.locator("audio");
  await expect(player).toBeVisible();
  const questUrl = page.url();
  const viewports = isMobile
    ? [
        [320, 700],
        [390, 844],
      ]
    : [
        [320, 700],
        [1024, 768],
        [1366, 768],
        [390, 844],
      ];
  for (const [width, height] of viewports) {
    await page.setViewportSize({ width, height });
    await page.goto(questUrl);
    const stages = page.getByRole("navigation", { name: "Objective stages" });
    const objectives = page.getByRole("navigation", { name: "Learning Path Objectives" });
    await expect(stages).toBeVisible();
    await expect(objectives).toBeVisible();
    const stageRow = (await stages.boundingBox())!;
    expect((await objectives.boundingBox())!.y).toBeGreaterThanOrEqual(
      stageRow.y + stageRow.height,
    );
    for (const stage of await stages.getByRole("button").all()) {
      expect(Math.abs((await stage.boundingBox())!.y - stageRow.y)).toBeLessThan(3);
    }
    const tab = await music.getByRole("table").first().boundingBox();
    const audio = await player.boundingBox();
    expect(audio!.y).toBeGreaterThan(tab!.y + tab!.height);
    await expectNoHorizontalOverflow(page);
    await player.scrollIntoViewIfNeeded();
    await expect(player).toBeInViewport({ ratio: 1 });
    // An on-screen box can still have its play button covered by fixed navigation.
    await expect
      .poll(() =>
        player.evaluate((audio) => {
          const { left, top, height } = audio.getBoundingClientRect();
          const target = document.elementFromPoint(left + 20, top + height / 2);
          return target === audio || audio.contains(target);
        }),
      )
      .toBe(true);
    await expect(page.locator("main audio")).toHaveCount(1);
  }
  const source = "/audio/triad-navigator/build-two-triads.mp3";
  await expect(player).toHaveAttribute("src", source);
  await expect(music.getByText(/Read the numbered columns/)).toBeVisible();
  await expect(music.getByRole("table").first().getByRole("rowheader")).toHaveCount(6);
  await recording.getByLabel("Loop recording").check();
  await expect(player).toHaveJSProperty("loop", true);
  await player.evaluate(async (audio: HTMLAudioElement) => {
    audio.muted = true;
    await audio.play();
  });
  await expect
    .poll(() => player.evaluate((audio: HTMLAudioElement) => audio.currentTime))
    .toBeGreaterThan(0);
  await recording.getByRole("button", { name: /Frère Jacques/ }).click();
  await expect(player).toHaveAttribute("src", "/audio/first-notes/melody.mp3");
  await music.getByRole("heading", { name: "Guitar tab" }).scrollIntoViewIfNeeded();
  await expect(music.getByRole("heading", { name: "Guitar tab" })).toBeInViewport({ ratio: 1 });
  await expect(music.getByRole("table").first()).toBeInViewport();
  const melody = music.getByRole("rowheader", { name: "String 1, E4" }).locator("..");
  await expect(melody.getByRole("cell")).toHaveText(["0", "2", "4", "0"]);
  await recording.getByRole("button", { name: "Objective example" }).click();
  await music.getByRole("button", { name: "Save this example to a workbook" }).click();
  const form = music.getByRole("form", { name: "Save example to a workbook" });
  await form.getByRole("combobox").selectOption("quick-notes");
  await form.getByLabel("Page title").fill("My major and minor comparison");
  await form.getByRole("button", { name: "Save as new page" }).click();
  await music.getByRole("link", { name: "Open saved page" }).click();
  const display = page.getByRole("article", { name: "Workbook page display" });
  if (!(await display.isVisible()))
    await page.getByRole("button", { name: "Display", exact: true }).click();
  await expect(display.locator("audio")).toHaveAttribute("src", source);
  await expect(display.getByRole("table").first()).toBeVisible();
});

test("the guided reference panel makes room for the editor and keeps Quest notes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await completeGuestOnboarding(page);
  await page.goto("/learn/paths");
  await page
    .getByRole("article", { name: "Change one note" })
    .getByRole("link", { name: /Open Objective/ })
    .click();
  await page
    .getByRole("region", { name: "Objective recording" })
    .getByRole("button", { name: /Frère Jacques/ })
    .click();
  await page.setViewportSize({ width: 390, height: 844 });
  const stages = page.getByRole("navigation", { name: "Objective stages" });
  await stages.getByRole("button", { name: /Explore/ }).click();
  const toggle = page.getByRole("button", { name: /(show|hide) notes and references/i });
  const panel = page.getByRole("complementary", { name: "Notes and references" });
  const canvas = page.getByRole("region", { name: "Objective workspace", exact: true });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(panel.getByRole("button", { name: "Notes", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await panel.getByRole("button", { name: "Reference", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(panel.getByRole("button", { name: /Frère Jacques/ })).toBeVisible();
  await expect(panel.locator("audio")).toHaveAttribute("src", "/audio/first-notes/melody.mp3");
  const openWidth = (await canvas.boundingBox())!.width;
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect
    .poll(async () => (await canvas.boundingBox())!.width)
    .toBeGreaterThan(openWidth + 160);
  await toggle.click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await page.setViewportSize({ width: 1440, height: 900 });
  await panel.getByRole("button", { name: "Notes", exact: true }).click();
  const note = "The third moves one fret while the two outer notes stay still.";
  await panel.getByLabel("Practice note", { exact: true }).fill(note);
  await toggle.click();
  await toggle.click();
  await expect(panel.getByLabel("Practice note", { exact: true })).toHaveValue(note);
  // The page creation succeeds here. Retrying a failed Quest link must reuse that page.
  await page.route(
    "**/rest/v1/rpc/attach_player_workbook_context_v1",
    (route) =>
      route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({ code: "P0001", message: "Test interrupted link" }),
      }),
    { times: 1 },
  );
  await panel.getByRole("button", { name: "Save as Quick Note" }).click();
  await expect(panel.getByText(/Objective link could not be confirmed/)).toBeVisible();
  await panel.getByRole("button", { name: "Check save and link" }).click();
  await expect(panel.getByText("Saved in Quick Notes.")).toBeVisible();
  await stages.getByRole("button", { name: /Craft/ }).click();
  await panel.getByRole("button", { name: "Notes", exact: true }).click();
  await expect(panel.getByRole("link", { name: note })).toBeVisible();
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await panel.getByRole("button", { name: "Notes", exact: true }).click();
  await expect(panel.getByRole("link", { name: note })).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await panel.getByRole("button", { name: "Reference", exact: true }).click();
  await panel.getByRole("button", { name: /Frère Jacques/ }).click();
  await expect(panel.locator("audio")).toHaveAttribute("src", "/audio/first-notes/melody.mp3");
  await expectNoHorizontalOverflow(page);
  await page.goto("/learn/paths");
  await expect(page.getByText("0 of 6 Objectives cleared")).toBeVisible();
});

test("an Explore bookmark follows its components into Craft without replacing the composition", async ({
  page,
  isMobile,
}) => {
  if (!isMobile) await page.setViewportSize({ width: 1440, height: 900 });
  await completeGuestOnboarding(page);
  const writes: string[] = [];
  page.on("request", (request) => {
    const op = new URL(request.url()).pathname.split("/").at(-1) ?? "";
    if (/^create_player_workbook/.test(op)) writes.push(op);
  });
  await page.goto("/learn/paths");
  await page
    .getByRole("article", { name: "Change one note" })
    .getByRole("link", { name: /Open Objective/ })
    .click();
  const stages = page.getByRole("navigation", { name: "Objective stages" });
  await stages.getByRole("button", { name: /Explore/ }).click();
  const canvas = page.getByRole("region", { name: "Objective workspace", exact: true });
  const saveName = "My guide to the third";
  await canvas.getByRole("button", { name: "Save activity to Workbook" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Page title")).not.toHaveValue("");
  const bookName = await dialog.getByLabel("Workbook name").inputValue();
  expect(bookName).toContain("Change one note");
  expect(writes).toHaveLength(0);
  await dialog.getByLabel("Page title").fill(saveName);
  await dialog.getByLabel("Tags").fill("listening-test, intervals");
  await dialog.getByRole("button", { name: "Save page", exact: true }).click();
  await dialog.getByRole("button", { name: "Done", exact: true }).click();
  await expect(dialog).toHaveCount(0);

  async function openComponent(stage: "Explore" | "Craft", component: string) {
    const rail = page.getByRole("region", { name: stage + " the Objective", exact: true });
    await expect(rail).toBeVisible();
    const reveal = rail.getByRole("button", { name: "Show components" });
    if (await reveal.isVisible()) await reveal.click();
    const toggle = rail.getByRole("button", { name: component, exact: true });
    if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
    return rail;
  }

  await openComponent("Explore", "String Set");
  await page.getByRole("button", { name: "Add page to String Set", exact: true }).click();
  await expect(
    dialog.getByRole("combobox", { name: "Workbook", exact: true }).locator("option:checked"),
  ).toHaveText(bookName);
  await dialog.getByRole("button", { name: "Link existing page" }).click();
  await dialog.getByRole("button", { name: new RegExp(saveName) }).click();
  await dialog.getByRole("button", { name: "Link page", exact: true }).click();
  await dialog.getByRole("button", { name: "Done", exact: true }).click();
  await expect(dialog).toHaveCount(0);

  await stages.getByRole("button", { name: /Craft/ }).click();
  await canvas.getByRole("button", { name: "New Composition" }).click();
  await expect(
    canvas
      .getByRole("combobox", { name: "Composition destination", exact: true })
      .locator("option:checked"),
  ).toHaveText(bookName);
  await canvas.getByLabel("Composition title").fill("My four bars");
  await canvas.getByRole("button", { name: "Create composition", exact: true }).click();
  const editor = canvas.getByLabel("Workbook page document");
  await expect(editor).toBeVisible();
  await editor.press("ControlOrMeta+End");
  const savedComposition = page.waitForResponse(
    (response) =>
      response.url().endsWith("/rpc/save_player_workbook_page_v1") &&
      (response.request().postData() ?? "").includes("Start with a major triad."),
  );
  await page.keyboard.insertText("Start with a major triad.");
  const rail = await openComponent("Craft", "String Set");
  await rail.getByRole("button", { name: saveName, exact: true }).click();
  const reference = page.getByRole("region", { name: "Explore page reference" });
  await expect(reference.getByText(saveName, { exact: true }).first()).toBeVisible();
  await expect(editor).toContainText("Start with a major triad.");
  await expect(reference.locator('[contenteditable="true"]')).toHaveCount(0);
  expect((await savedComposition).ok()).toBe(true);
  await page.reload();
  const skill = await openComponent("Craft", "Triad Construction");
  await skill.getByRole("button", { name: saveName, exact: true }).click();
  await expect(reference).toBeVisible();
  await expect(editor).toContainText("Start with a major triad.");

  await page.goto("/workbooks");
  await page.getByRole("searchbox", { name: "Search Workbooks and Pages" }).fill("listening-test");
  await expect(
    page.getByRole("region", { name: "Matching pages" }).getByText(saveName),
  ).toBeVisible();
});

test("First Notes is discoverable, responsive and lets a guest resume an out-of-order Quest", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/learn/paths");
  const picker = page.getByRole("navigation", { name: "Choose a Learning Path" });
  await expect(picker.getByRole("link", { name: /Triad Navigator/ })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await picker.getByRole("link", { name: /Play Your First Melody/ }).click();
  await expect(page).toHaveURL(/\/learn\/paths\/first-notes$/);
  await expect(
    page.getByRole("heading", { name: "Play Your First Melody", level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Primary navigation" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Open navigation menu" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open Training" })).toHaveAttribute(
    "href",
    "/training",
  );
  await expect(page.getByRole("link", { name: "Sign in to an existing Player" })).toHaveAttribute(
    "href",
    "/profile?account=signin&next=%2Flearn%2Fpaths%2Ffirst-notes",
  );
  await expectNoHorizontalOverflow(page);

  await page.setViewportSize({ width: 320, height: 700 });
  await expectNoHorizontalOverflow(page);
  await expectAccessible(page, "First Notes Learning Path");
  const melody = page.getByRole("article", { name: "Connect Your Notes" });
  await melody.getByRole("link", { name: "Set up a Player: Connect Your Notes" }).click();
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === "/onboarding" &&
      url.searchParams.get("next") === "/learn/paths/first-notes#play-frere-jacques",
  );
  await completeGuestOnboarding(page);
  await page.getByRole("link", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/\/learn\/paths\/first-notes#play-frere-jacques$/);
  await expect(page.getByText("0 of 4 Objectives cleared")).toBeVisible();
  await melody.getByRole("link", { name: "Open Objective: Connect Your Notes" }).click();
  await expect(page).toHaveURL(/\/quest\/[0-9a-f-]{36}$/);
  const journey = page.url();
  await expect(
    page.getByRole("heading", { name: "Play the opening of Frère Jacques" }),
  ).toBeVisible();
  const recording = page.getByRole("region", { name: "Objective recording" }).locator("audio");
  await expect(recording).toHaveAttribute("src", "/audio/first-notes/melody.mp3");
  await recording.evaluate(async (player: HTMLAudioElement) => {
    player.muted = true;
    await player.play();
  });
  await expect
    .poll(() => recording.evaluate((player: HTMLAudioElement) => player.currentTime))
    .toBeGreaterThan(0);
  const stages = page.getByRole("navigation", { name: "Objective stages" });
  await stages.getByRole("button", { name: /Explore/ }).click();
  await expect(page.getByRole("heading", { name: "Try it on your guitar" })).toBeVisible();
  await stages.getByRole("button", { name: /Craft/ }).click();
  await expect(page.getByRole("heading", { name: "Make it your own" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page
    .getByRole("navigation", { name: "Learning Path Objectives" })
    .getByRole("link", { name: "Play Your First Melody path overview", exact: true })
    .click();
  await expect(page).toHaveURL(/\/learn\/paths\/first-notes#play-frere-jacques$/);
  await expect(melody.getByText("In progress")).toBeVisible();
  await melody.getByRole("link", { name: "Resume Objective: Connect Your Notes" }).click();
  await expect(page).toHaveURL(journey);
});
test("an introductory Objective records a real clear in Map and opens the next Objective", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await completeGuestOnboarding(page);
  const path = "/learn/paths/first-notes";
  await page.goto(`${path}/objectives/your-first-clean-notes`);
  await expect(
    page.getByRole("heading", { name: "Your First Clean Notes", level: 1 }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/quest\/[0-9a-f-]{36}$/);
  const firstObjectiveUrl = page.url();
  const objectiveNav = page.getByRole("navigation", { name: "Learning Path Objectives" });
  const stages = page.getByRole("navigation", { name: "Objective stages" });
  await expect(stages.getByRole("button", { name: "Map", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    stages.getByRole("button", { name: "Explore", exact: true }),
  ).toHaveAccessibleDescription(/optional|recommended/);
  await expect(
    stages.getByRole("button", { name: "Craft", exact: true }),
  ).toHaveAccessibleDescription("optional");
  await expect(
    page.getByRole("heading", { name: "Play your first note", exact: true }),
  ).toBeVisible();
  const workspace = page.getByRole("region", { name: "Objective workspace", exact: true });
  const preparation = workspace.getByRole("button", { name: "Prepare Your Hands", exact: true });
  await preparation.click();
  const hands = page.getByRole("dialog", { name: "Prepare Your Hands", exact: true });
  await expect(hands.getByRole("link", { name: "Open Full Page" })).toHaveAttribute(
    "href",
    "/learn/get-ready-to-play#prepare-your-hands",
  );
  await page.keyboard.press("Escape");
  await expect(hands).toBeHidden();
  await expect(preparation).toBeFocused();
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath("objective-map.png"), animations: "disabled" });
  await workspace
    .getByRole("heading", { name: "Play your first note", exact: true })
    .evaluate((heading) => {
      const top = heading.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: Math.max(0, top - 85), behavior: "instant" });
    });
  await page.screenshot({
    path: testInfo.outputPath("objective-lesson.png"),
    animations: "disabled",
  });
  await workspace.getByRole("button", { name: "Start Practice", exact: true }).click();
  await expect(page).toHaveURL(firstObjectiveUrl);
  const timer = workspace.getByText("ACTIVE TIME", { exact: true }).locator("..").locator("strong");
  await expect
    .poll(
      async () => {
        const [minutes, seconds] = (await timer.innerText()).split(":").map(Number);
        return minutes * 60 + seconds;
      },
      { timeout: 80_000, intervals: [1000] },
    )
    .toBeGreaterThanOrEqual(61);
  await workspace.getByRole("button", { name: "End Session" }).click();
  await workspace.getByRole("button", { name: "Check my practice" }).click();
  const observations = workspace.getByLabel("Self-reported observation");
  await expect(observations).toHaveCount(2);
  for (const observation of await observations.all()) await observation.selectOption("true");
  await workspace.getByRole("button", { name: "Record Result" }).click();
  await expect(workspace.getByLabel("Final Result")).toContainText("CLEARED");
  await expect(objectiveNav.getByText("1 of 4 complete")).toBeVisible();
  await page
    .getByRole("navigation", { name: "Objective navigation", exact: true })
    .getByRole("link", { name: "Next Objective" })
    .click();
  await expect(page.getByRole("heading", { name: "Find a Steady Pulse", level: 1 })).toBeVisible();
  await expect(page).toHaveURL(/\/quest\/[0-9a-f-]{36}$/);

  await page.goto(`${path}/objectives/make-the-phrase-your-own`);
  await expect(
    page.getByRole("heading", { name: "Play Your First Melody", level: 1 }),
  ).toBeVisible();
  await expect(workspace.getByRole("button", { name: "Start Practice" })).toHaveCount(0);
  await expect(
    stages.getByRole("button", { name: "Craft", exact: true }),
  ).toHaveAccessibleDescription("required");
  await workspace.getByRole("button", { name: "Complete this Objective in Craft" }).click();
  await expect(workspace.getByRole("button", { name: "Start Practice" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expectAccessible(page, "Required Craft Objective");
  await page.goto(`${path}/objectives/your-first-clean-notes`);
  await expect(page).toHaveURL(firstObjectiveUrl);
  await expect(objectiveNav.getByText("1 of 4 complete")).toBeVisible();
  const information = page.getByRole("complementary", { name: "Workspace information" });
  const activity = information.locator("summary").filter({ hasText: /^Practice Activity/ });
  await expect(activity.locator("small")).toHaveText("1 Session");
  await activity.click();
  const recent = information.getByRole("region", { name: "Recent Sessions" });
  await expect(recent.getByText(/Session result: Cleared/)).toBeVisible();
});

test("Workshop Codex references toggle without leaving the active stage", async ({ page }) => {
  await page.goto("/workshop?skill=interval_recognition");
  const workshop = page.getByRole("article", { name: "Workshop", exact: true });
  const reference = workshop.getByRole("button", {
    name: "Open Codex Peek for Interval Recognition",
  });
  const dialog = page.getByRole("dialog", { name: "Interval Recognition" });
  const stages = workshop.getByRole("navigation", { name: "Workshop stages" });
  for (const stage of ["Map", "Explore", "Craft"]) {
    if (stage !== "Map") {
      await stages.getByRole("button", { name: stage, exact: true }).click();
      const summary = workshop.getByText("Reference · Interval Recognition", { exact: true });
      if ((await summary.locator("..").getAttribute("open")) === null) await summary.click();
    }
    await reference.click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "In this Workshop" })).toBeVisible();
    const fullEntry = dialog.getByRole("link", { name: "Open Full Codex Entry" });
    await expect(fullEntry).toHaveAttribute("href", "/codex/skills/interval_recognition");
    if ((page.viewportSize()?.width ?? 1280) < 768) {
      const close = dialog.getByRole("button", { name: "Close Codex Peek" });
      await expect(close).toBeFocused();
      await page.keyboard.press("Shift+Tab");
      await expect(fullEntry).toBeFocused();
      const active = dialog.getByRole("button", { name: "Interval Recognition" });
      await expect(active).toHaveAttribute("aria-expanded", "true");
      await active.click();
    } else {
      await expect(reference).toHaveAttribute("aria-expanded", "true");
      await reference.press("Enter");
    }
    await expect(dialog).toHaveCount(0);
    await expect(reference).toBeFocused();
    await expect(reference).toHaveAttribute("aria-expanded", "false");
    await expect(stages.getByRole("button", { name: stage, exact: true })).toHaveAttribute(
      "aria-current",
      "step",
    );
    expect(new URL(page.url()).searchParams.get("skill")).toBe("interval_recognition");
  }
});
