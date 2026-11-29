import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, expectNoHorizontalOverflow } from "./helpers/accessibility";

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
