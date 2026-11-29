import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, expectNoHorizontalOverflow } from "./helpers/accessibility";

import { completeGuestOnboarding } from "./helpers/player-flow";

const skillPath = "/prototype/codex-v2?skill=arpeggio_sequencing";
const builderPath = "/prototype/codex-v2/advanced-arpeggio-builder";
type Position = readonly [stringNumber: number, fret: number];

const ascent: Position[] = [
  [5, 15],
  [4, 14],
  [3, 12],
  [2, 13],
  [1, 12],
  [1, 15],
];
const sweep = [...ascent, ...ascent.slice(0, -1).reverse()];

function note(page: Page, [stringNumber, fret]: Position) {
  return page
    .getByRole("region", { name: "Builder fretboard" })
    .getByRole("button", { name: new RegExp(`string ${stringNumber}, fret ${fret}\\b`, "i") });
}

async function expectTab(page: Page, steps: Position[]) {
  const rows = page.getByRole("table", { name: /tablature/i }).locator("tbody tr");
  await expect(rows).toHaveCount(6);
  for (let index = 0; index < 6; index++) {
    const cells = rows.nth(index).getByRole("cell");
    await expect(cells).toHaveCount(steps.length);
    // Check every string/step intersection, including silence on the other five strings.
    const frets = (await cells.allTextContents()).map((cell) =>
      /^\d+$/.test(cell.trim()) ? Number(cell.trim()) : null,
    );
    expect(frets).toEqual(steps.map(([string, fret]) => (string === index + 1 ? fret : null)));
  }
}

test("MUS-001 opens beside the sequencer and plays the exact 11-note sweep", async ({ page }) => {
  await page.goto(skillPath);
  await expect(page.getByRole("heading", { name: /Arpeggio sequencer ·/i })).toBeVisible();
  await page.getByRole("link", { name: "Advanced Arpeggio Builder" }).click();
  await expect(page).toHaveURL(new RegExp(`${builderPath}$`));
  await expect(page.getByRole("heading", { name: "Advanced Arpeggio Builder" })).toBeVisible();
  await page.getByLabel("Builder fret range").selectOption("0-24");
  await page.getByRole("button", { name: "Sequence builder", exact: true }).click();
  for (const position of sweep) await note(page, position).click();
  await expectTab(page, sweep);

  await page.getByRole("combobox", { name: /subdivision/i }).selectOption("triplet");
  const bpm = page.getByRole("spinbutton", { name: /tempo/i });
  await bpm.fill("160");
  await bpm.press("Tab");
  await page.getByRole("button", { name: "Play sequence" }).click();
  await expect(page.getByText("Phrase complete.")).toBeVisible();
  await page.getByRole("checkbox", { name: /loop/i }).check();
  await page.getByRole("button", { name: "Play sequence" }).click();
  await expect(page.getByText("Looping phrase.")).toBeVisible();
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.getByRole("button", { name: "Play sequence" })).toBeEnabled();

  await page.getByRole("link", { name: "Arpeggio Sequencing", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Arpeggio sequencer ·/i })).toBeVisible();
});

test("MUS-001 retains exact positions through shape and phrase edits, filters and tuning changes", async ({
  page,
}) => {
  await page.goto(builderPath);
  await page.getByRole("button", { name: "Shape builder" }).click();
  await page.getByLabel("Builder fret range").selectOption("0-17");
  const c: Position = [5, 15];
  const unison: Position = [4, 10];
  const fifth: Position = [5, 10];
  const shape = page.getByRole("list", { name: "Selected shape positions" });
  await note(page, fifth).focus();
  await page.keyboard.press("ArrowRight");
  await expect(note(page, c)).toBeFocused();
  await page.keyboard.press("Enter");
  await note(page, unison).click();
  await expect(shape.getByRole("listitem")).toHaveCount(2);
  await expect(shape).toContainText("C4 · string 5, fret 15");
  await expect(shape).toContainText("C4 · string 4, fret 10");
  await note(page, c).click();
  await expect(note(page, c)).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(note(page, c)).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Sequence builder" }).click();
  for (const position of [c, c, unison, fifth]) await note(page, position).click();
  await expectTab(page, [c, c, unison, fifth]);
  await page.getByRole("button", { name: "Isolate degree 1, C" }).click();
  await expect(note(page, fifth)).toHaveCount(0);
  await expectTab(page, [c, c, unison, fifth]);
  await page.getByRole("button", { name: /^Edit step 3,/ }).click();
  await page.getByRole("button", { name: "Move earlier" }).click();
  await page.getByRole("button", { name: "Duplicate step" }).click();
  await expectTab(page, [c, unison, unison, c, fifth]);
  await page.getByRole("button", { name: "Remove step" }).click();
  await page.getByRole("button", { name: "Reverse", exact: true }).click();
  await expectTab(page, [fifth, c, unison, c]);
  await page.getByRole("button", { name: "Clear sequence" }).click();
  await expect(page.getByRole("button", { name: "Play sequence" })).toBeDisabled();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expectTab(page, [fifth, c, unison, c]);

  await page.getByLabel("Builder tuning").selectOption("dadgad");
  await expect(page.getByRole("table", { name: "Builder tablature" })).toHaveCount(0);
  await page.getByLabel("Builder chord root").selectOption("D");
  await page.getByLabel("Builder chord quality").selectOption("minor7");
  await expect(note(page, [1, 0])).toHaveAccessibleName(/D4, degree 1/);
  await expect(page.getByRole("button", { name: "Isolate degree ♭7, C" })).toBeVisible();
  await page.getByLabel("Builder chord root").selectOption("C");
  await page.getByLabel("Builder chord quality").selectOption("major");
  await page.getByLabel("Builder tuning").selectOption("standard");
  await expectTab(page, [fifth, c, unison, c]);
});

test("MUS-001 keeps the map and a long tab usable in portrait, landscape and desktop layouts", async ({
  page,
}) => {
  await page.goto(builderPath);
  await page.getByRole("button", { name: "Try C-major sweep" }).click();
  await expectTab(page, sweep);
  await page.getByLabel("Builder fret range").selectOption("0-24");
  for (const viewport of [
    { width: 320, height: 700 },
    { width: 740, height: 390 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await expectNoHorizontalOverflow(page);
    const lastFret = note(page, [1, 24]);
    const lastStep = page.getByRole("button", { name: /^Edit step 11,/ });
    await lastFret.scrollIntoViewIfNeeded();
    await expect(lastFret).toBeInViewport();
    await lastStep.scrollIntoViewIfNeeded();
    await expect(lastStep).toBeInViewport();
    if (viewport.width === 320) {
      for (const name of ["Builder fretboard", "Sequence steps and tablature"]) {
        const localScroll = await page.getByRole("region", { name }).evaluate((element) => ({
          fits: element.scrollWidth <= element.clientWidth,
          offset: element.scrollLeft,
        }));
        expect(localScroll.fits).toBe(false);
        expect(localScroll.offset).toBeGreaterThan(0);
      }
    }
  }
  await expectAccessible(page, "Advanced Arpeggio Builder with populated tablature");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByRole("button", { name: "Try C-major sweep" })).toBeVisible();
});

test("MUS-002 saves a playable phrase in a new Workbook and a variation in an existing one", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  await page.goto(builderPath);
  await page.getByLabel("Builder chord root").selectOption("D");
  await page.getByLabel("Builder chord quality").selectOption("minor7");
  await page.getByLabel("Builder tuning").selectOption("dadgad");
  await page.getByLabel("Builder fret range").selectOption("0-24");
  // Two ways of playing D3, a repeated strike, and two frets on the A string.
  const phrase: Position[] = [
    [6, 12],
    [5, 5],
    [5, 5],
    [5, 8],
    [6, 12],
  ];
  for (const position of phrase) await note(page, position).click();
  await page.getByLabel("Builder subdivision").selectOption("triplet");
  const tempo = page.getByRole("spinbutton", { name: /tempo/i });
  await tempo.fill("108");
  await tempo.blur();
  const loop = page.getByRole("checkbox", { name: /loop/i });
  await loop.check();

  const startSave = page.getByRole("button", {
    name: "Save this arpeggio to a workbook",
    exact: true,
  });
  const submit = page.getByRole("button", { name: "Save as new page", exact: true });
  const savedPage = page.getByRole("link", { name: "Open saved page" });
  const reopen = page.getByRole("link", { name: "Open in Advanced Arpeggio Builder" });
  await startSave.click();
  const newTab = page.context().waitForEvent("page");
  await page.getByRole("link", { name: "Player setup in a new tab" }).click();
  const setupPage = await newTab;
  await setupPage.waitForURL("**/onboarding?next=/workbooks");
  await completeGuestOnboarding(setupPage);
  await setupPage.close();
  await page.getByRole("button", { name: "Load workbooks" }).click();
  await expectTab(page, phrase);
  await page
    .getByRole("combobox", { name: "Workbook", exact: true })
    .selectOption({ label: "Create a new workbook" });
  await page.getByLabel("New workbook name").fill("Sweep practice");
  await page.getByLabel("Page title").fill("D minor 7 in DADGAD");
  await submit.click();
  await savedPage.click();
  await expect(page.getByLabel("Page title")).toHaveValue("D minor 7 in DADGAD");
  const firstPage = page.url();
  const editor = page.getByRole("textbox", { name: "Workbook page document" });
  await expectTab(page, phrase);
  await editor.locator("p").last().click();
  await page.keyboard.type("Keep the two D fingerings distinct.");
  await expect(reopen).toBeVisible();
  await page.reload();
  await expect(editor).toContainText("Keep the two D fingerings distinct.");
  await page.getByRole("button", { name: "Display", exact: true }).click();
  await expectTab(page, phrase);
  await reopen.click();
  await expect(page).toHaveURL(/advanced-arpeggio-builder\?workbookPage=/);
  await page.reload();
  await expectTab(page, phrase);
  await expect(page.getByLabel("Builder chord root")).toHaveValue("D");
  await expect(page.getByLabel("Builder chord quality")).toHaveValue("minor7");
  await expect(page.getByLabel("Builder tuning")).toHaveValue("dadgad");
  await expect(page.getByLabel("Builder subdivision")).toHaveValue("triplet");
  await expect(tempo).toHaveValue("108");
  await expect(loop).toBeChecked();
  await page.getByRole("button", { name: "Play sequence" }).click();
  await expect(page.getByText("Looping phrase.")).toBeVisible();
  await page.getByRole("button", { name: "Stop", exact: true }).click();

  // A separate Player cannot load the saved fingering by reusing its URL.
  const privateUrl = page.url();
  const otherPlayer = await browser.newContext({ baseURL: new URL(privateUrl).origin });
  try {
    const otherPage = await otherPlayer.newPage();
    await completeGuestOnboarding(otherPage);
    await otherPage.goto(privateUrl);
    await expect(
      otherPage.getByRole("heading", { name: "Saved arpeggio unavailable" }),
    ).toBeVisible();
    await expect(otherPage.getByRole("table", { name: "Builder tablature" })).toHaveCount(0);
  } finally {
    await otherPlayer.close();
  }

  await page.getByRole("button", { name: "Reverse", exact: true }).click();
  await startSave.click();
  await page
    .getByRole("combobox", { name: "Workbook", exact: true })
    .selectOption({ label: "Sweep practice" });
  await page.getByLabel("Page title").fill("Reverse picking");
  let createCount = 0;
  await page.route("**/rest/v1/rpc/create_player_workbook_page_v1", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    createCount++;
    const committed = await route.fetch();
    expect(committed.ok()).toBe(true);
    await route.abort("failed");
  });
  await submit.click();
  const checkSave = page.getByRole("button", { name: "Check saved page" });
  await expect(checkSave).toBeVisible();
  await page.getByRole("button", { name: "Shape builder" }).click();
  await page.getByRole("button", { name: "Sequence builder" }).click();
  await checkSave.click();
  await savedPage.click();
  expect(createCount).toBe(1);
  await expect(page.getByLabel("Page title")).toHaveValue("Reverse picking");
  expect(page.url()).not.toBe(firstPage);
  await reopen.click();
  await expect(page).toHaveURL(/advanced-arpeggio-builder\?workbookPage=/);
  await expectTab(page, [...phrase].reverse());
  await page.goto(firstPage);
  await reopen.click();
  await expect(page).toHaveURL(/advanced-arpeggio-builder\?workbookPage=/);
  await expectTab(page, phrase);
});

test("MUS-002 handles an unavailable saved page and lets the Player start a new phrase", async ({
  page,
}) => {
  await page.goto(builderPath + "?workbookPage=invalid");
  await expect(page.getByRole("heading", { name: "Saved arpeggio unavailable" })).toBeVisible();
  await page.getByRole("link", { name: "Start a new arpeggio" }).click();
  await expect(page.getByRole("heading", { name: "Advanced Arpeggio Builder" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Save this arpeggio to a workbook", exact: true }),
  ).toBeDisabled();
});
