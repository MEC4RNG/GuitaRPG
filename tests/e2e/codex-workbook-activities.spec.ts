import { expect, test, type Page } from "@playwright/test";
import { completeGuestOnboarding } from "./helpers/player-flow";

const studyBook = "Codex practice studies";

const openSkill = (page: Page, slug: string) => page.goto(`/prototype/codex-v2?skill=${slug}`);
const select = (page: Page, name: string) => page.getByRole("combobox", { name, exact: true });

async function saveAndReopen(
  page: Page,
  noun: string,
  options: { createBook?: boolean; pageText: string },
) {
  await page.getByRole("button", { name: `Save this ${noun} to a workbook`, exact: true }).click();
  const form = page.getByRole("form", { name: `Save ${noun} to a workbook`, exact: true });
  const destination = form.getByRole("combobox", { name: "Workbook", exact: true });
  if (options.createBook) {
    await destination.selectOption({ label: "Create a new workbook" });
    await form.getByLabel("New workbook name").fill(studyBook);
  } else {
    await destination.selectOption({ label: studyBook });
  }
  const title = `Practice · ${noun}`;
  await form.getByLabel("Page title").fill(title);
  await form.getByRole("button", { name: "Save as new page" }).click();
  await page.getByRole("link", { name: "Open saved page" }).click();
  await expect(page.getByLabel("Page title")).toHaveValue(title);
  await page.getByRole("button", { name: "Display", exact: true }).click();
  const display = page.getByRole("article", { name: "Workbook page display" });
  await expect(display.getByRole("table")).toBeVisible();
  await expect(display).toContainText(options.pageText);
  await display.getByRole("link", { name: `Open ${noun} in the Codex` }).click();
  await expect(page).toHaveURL(/\/workbook-activity\?workbookPage=[^&]+&block=/);
  await page.reload();
  await expect(page.getByRole("button", { name: `Save this ${noun} to a workbook` })).toBeEnabled();
}

test.beforeEach(async ({ page }) => {
  await completeGuestOnboarding(page);
});

test("MUS-003 saves and reopens the three compact musical references", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  await openSkill(page, "scale_degree_recognition");
  const degree = page
    .getByRole("group", { name: "C major scale degrees" })
    .getByRole("button", { name: /B\s*7/ });
  await degree.click();
  await saveAndReopen(page, "scale degree", {
    createBook: true,
    pageText: "C major · degree 7 (B)",
  });
  await expect(degree).toHaveAttribute("aria-pressed", "true");

  await openSkill(page, "triad_construction");
  const voicing = page.getByRole("button", { name: /F major.*inversion/ });
  await voicing.click();
  await saveAndReopen(page, "triad voicing", { pageText: "F major · First inversion" });
  await expect(voicing).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("img", { name: /F major First inversion/ })).toHaveAccessibleName(
    /string 3 fret 2 A3, string 2 fret 1 C4, string 1 fret 1 F4/,
  );

  await openSkill(page, "subdivision_control");
  await page.getByRole("button", { name: "Triplet", exact: true }).click();
  const tempo = page.getByRole("slider", { name: "Tempo in beats per minute" });
  await tempo.press("End");
  await expect(tempo).toHaveValue("180");
  await saveAndReopen(page, "rhythm grid", { pageText: "4/4 triplet grid · 180 BPM" });
  await expect(tempo).toHaveValue("180");
  await expect(page.getByRole("button", { name: "Triplet", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("button", { name: /Play metronome/ })).toBeVisible();

  const savedUrl = new URL(page.url());
  const visitor = await browser.newContext({ baseURL: savedUrl.origin });
  try {
    const outside = await visitor.newPage();
    await outside.goto(savedUrl.toString());
    await expect(
      outside.getByRole("heading", { name: "Saved exercise unavailable" }),
    ).toBeVisible();
    await expect(outside.getByRole("slider", { name: "Tempo in beats per minute" })).toHaveCount(0);
  } finally {
    await visitor.close();
  }
  savedUrl.searchParams.set("block", "missing-block");
  await page.goto(savedUrl.toString());
  await expect(page.getByRole("heading", { name: "Saved exercise unavailable" })).toBeVisible();
});

test("MUS-003 saves and reopens physical locations in each fretboard tool", async ({ page }) => {
  test.setTimeout(120_000);
  await openSkill(page, "note_location");
  await select(page, "Guitar tuning").selectOption("dadgad");
  await page.locator('[data-fret-position="s2-f5"]').click();
  await saveAndReopen(page, "note map", { createBook: true, pageText: "D4 on string 2, fret 5" });
  await expect(select(page, "Guitar tuning")).toHaveValue("dadgad");
  await expect(page.locator(".cv2-reference-detail")).toContainText(
    "Selected D4 on string 2, fret 5",
  );

  await openSkill(page, "scale_mapping");
  await select(page, "Tonic").selectOption("F♯");
  await select(page, "Guitar tuning").selectOption("dadgad");
  await page.locator('[data-fret-position="s1-f3"]').click();
  await saveAndReopen(page, "scale map", { pageText: "E♯4 on string 1, fret 3" });
  await expect(select(page, "Tonic")).toHaveValue("F♯");
  await expect(page.locator(".cv2-reference-detail")).toContainText(
    "Selected E♯4 at string 1, fret 3",
  );

  await openSkill(page, "interval_recognition");
  await select(page, "Ascending interval").selectOption("d5");
  await page.locator('[data-fret-position="s3-f5"]').click();
  await page.locator('[data-fret-position="s2-f7"]').click();
  await saveAndReopen(page, "interval exercise", { pageText: "G♭4 on string 2, fret 7" });
  await expect(select(page, "Ascending interval")).toHaveValue("d5");
  await expect(page.locator(".cv2-fretboard-interactive")).toContainText("G♭4 at string 2, fret 7");
});

test("MUS-003 saves and reopens a chord inversion, voice-leading path, and one-bar pattern", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openSkill(page, "chord_inversion_navigation");
  await select(page, "Chord inversion").selectOption("first");
  const voicing = await select(page, "Chord voicing").inputValue();
  await saveAndReopen(page, "chord voicing", { createBook: true, pageText: "First inversion" });
  await expect(select(page, "Chord voicing")).toHaveValue(voicing);
  await expect(page.locator(".cv2-chord-card")).toContainText("E4 · G4 · C5");

  await openSkill(page, "voice_leading");
  await select(page, "Harmonic progression").selectOption("c_f_g_c");
  await page.getByRole("button", { name: "Suggest smaller pitch movement" }).click();
  const voices = await Promise.all(
    [1, 2, 3, 4].map((i) => select(page, `Chord ${i} voicing`).inputValue()),
  );
  await saveAndReopen(page, "voice-leading progression", { pageText: "Voicings in playing order" });
  await expect(select(page, "Harmonic progression")).toHaveValue("c_f_g_c");
  for (const [i, voice] of voices.entries()) {
    await expect(select(page, `Chord ${i + 1} voicing`)).toHaveValue(voice);
  }

  await openSkill(page, "arpeggio_sequencing");
  await select(page, "Arpeggio source mode").selectOption("fretboard");
  await select(page, "Arpeggio fret range").selectOption("0-24");
  await page
    .getByRole("button", { name: "Assign C4, degree 1, string 5, fret 15", exact: true })
    .click();
  await select(page, "Beat 2, part 1").selectOption("rest");
  const tempo = page.getByRole("spinbutton", { name: "Arpeggio tempo BPM" });
  await tempo.fill("117");
  await tempo.blur();
  await saveAndReopen(page, "arpeggio pattern", { pageText: "117 BPM" });
  await expect(tempo).toHaveValue("117");
  await expect(select(page, "Beat 1, part 1")).toHaveValue("s5-f15");
  await expect(select(page, "Beat 2, part 1")).toHaveValue("rest");
});
