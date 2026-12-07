import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, expectNoHorizontalOverflow } from "./helpers/accessibility";
import { completeGuestOnboarding } from "./helpers/player-flow";
import { generateQuickQuest } from "../../lib/quest/generator";

async function expectNoPracticeSessions(page: Page) {
  const information = page.getByRole("complementary", { name: "Workspace information" });
  const activity = information.locator("summary").filter({ hasText: /^Practice Activity/ });
  await expect(activity).toContainText("0 Sessions");
  const sessions = information.getByRole("region", { name: "Recent Sessions" });
  if (!(await sessions.isVisible())) await activity.click();
  await expect(
    sessions.getByText("No Sessions yet. This is activity history, not a measure of ability."),
  ).toBeVisible();
}

test("CODEX-V2-A isolated preview keeps navigation and dictionary in place", async ({ page }) => {
  await page.goto("/prototype/codex-v2");
  await expect(page.getByRole("heading", { name: "Explore the musical library." })).toBeVisible();
  await expect(page.locator(".cv2-card")).toHaveCount(13);
  await expect(page.getByText("Design review only")).toBeVisible();

  await page.getByRole("button", { name: "Explore this Skill" }).first().click();
  await expect(page.getByRole("heading", { name: "Scale-Degree Recognition" })).toBeVisible();
  const define = page.getByRole("button", { name: "Define Tonic" });
  await define.click();
  await expect(page.getByRole("dialog", { name: "Tonic" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Related Codex entry" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(define).toBeFocused();

  await define.click();
  await page.getByRole("button", { name: "Read full dictionary entry" }).click();
  await expect(page.getByRole("heading", { name: "Music Dictionary" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tonic" })).toBeVisible();

  await page.getByRole("button", { name: "Codex Library" }).click();
  await page.getByLabel("Learning material").selectOption("intermediate");
  await expect(page.locator(".cv2-card")).toHaveCount(13);
  await page.getByLabel("Search Skills").fill("triad");
  await expect(page.locator(".cv2-card")).toHaveCount(1);
  await expectAccessible(page, "Codex V2 library preview");
  await expectNoHorizontalOverflow(page);
});

test("MEC-R12 restores safe Codex Lesson and How to Explore Workbook actions", async ({ page }) => {
  await page.goto("/prototype/codex-v2?skill=note_location");
  await page.getByRole("button", { name: "Lessons", exact: true }).click();
  const lesson = page.locator(".cv2-modules .cv2-module").first();
  await lesson.locator("summary").click();
  await expect(lesson.getByRole("link", { name: /Open in Workshop/ })).toHaveAttribute(
    "href",
    /\/workshop\?codex_module=nl\.[a-z]+\.[fia]1/,
  );

  await page.getByRole("button", { name: "How to Explore" }).click();
  const explore = page.locator(".cv2-explore-module").first();
  await explore.locator("summary").click();
  await expect(explore.getByRole("link", { name: /Open in Workshop/ })).toHaveAttribute(
    "href",
    /\/workshop\?codex_module=nl\.[a-z]+\.[fia]1/,
  );
  await expectNoHorizontalOverflow(page);
});

test("MEC-R12 explicitly creates a private Codex lesson page only after confirmation", async ({
  page,
}) => {
  await completeGuestOnboarding(page);
  await page.goto("/prototype/codex-v2?skill=scale_degree_recognition");
  await page.getByRole("button", { name: "Lessons", exact: true }).click();
  const lesson = page.locator(".cv2-modules .cv2-module").first();
  await lesson.locator("summary").click();
  await lesson.getByRole("link", { name: /Open in Workshop/ }).click();
  await expect(page).toHaveURL(/\/workshop\?codex_module=sdr\.aural\.f1/);
  await expect(page.getByText("Hear the tonal home", { exact: true }).first()).toBeVisible();
  // Existing saved links still open the original lesson filing screen.
  const workbook = await page.context().newPage();
  await workbook.goto("/workbooks?codex_module=sdr.aural.f1");
  await expect(workbook.locator("#workbook-lesson-title")).toHaveText("Hear the tonal home");
  await expect(workbook.getByRole("button", { name: /^Open existing:/ })).toHaveCount(0);

  await workbook.getByRole("button", { name: "Create new Workbook from lesson" }).click();
  await expect(workbook.locator(".workbook-library__message")).toContainText(
    "Lesson page created in your Workbook.",
  );
  await expect(workbook.getByLabel("Page title")).toHaveValue("Hear the tonal home");
  await expect(workbook.getByRole("textbox", { name: "Workbook page document" })).toContainText(
    "Find home",
  );
  await workbook.reload();
  await expect(workbook.getByRole("button", { name: /^Open existing:/ })).toHaveCount(1);
  await workbook.getByRole("button", { name: /^Open existing:/ }).click();
  await expect(workbook.getByRole("textbox", { name: "Workbook page document" })).toContainText(
    "Find home",
  );
  await expectNoHorizontalOverflow(workbook);
  await workbook.close();
});

test("MEC-R12 rejects unknown Codex workbook source IDs", async ({ page }) => {
  const response = await page.request.get("/workbooks?codex_module=not-a-real-module");
  expect(response.status()).toBe(404);
});

test("R9-R1 browser Back and Forward restore Library, Skill, and Dictionary views", async ({
  page,
}) => {
  await page.goto("/prototype/codex-v2");
  await page
    .locator(".cv2-card")
    .filter({ hasText: "Note Location" })
    .getByRole("button", { name: /Explore this Skill/ })
    .click();
  await expect(page).toHaveURL(/\/prototype\/codex-v2\?skill=note_location$/);
  await expect(page.getByRole("heading", { name: "Note Location" })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/prototype\/codex-v2$/);
  await expect(page.locator(".cv2-card")).toHaveCount(13);
  await page.goForward();
  await expect(page.getByRole("heading", { name: "Note Location" })).toBeVisible();

  await page.getByRole("button", { name: "← Library" }).click();
  await expect(page).toHaveURL(/\/prototype\/codex-v2$/);
  await page.getByRole("button", { name: "Music Dictionary" }).click();
  await expect(page).toHaveURL(/\?dictionary=1$/);
  await page.getByRole("button", { name: "Tonic", exact: true }).click();
  await expect(page).toHaveURL(/dictionary=1&term=vocab%3Atonic$/);
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Music Dictionary" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tonic" })).toHaveCount(0);
  await page.goBack();
  await expect(page.locator(".cv2-card")).toHaveCount(13);

  await page.goto("/prototype/codex-v2?skill=scale_mapping");
  await expect(page.getByRole("heading", { name: "Scale Mapping" })).toBeVisible();
  await page.getByRole("button", { name: "← Library" }).click();
  await expect(page.locator(".cv2-card")).toHaveCount(13);
  await expect(page).toHaveURL(/\/prototype\/codex-v2$/);
});

test("R9-R1 mobile landscape shows open strings and frets 1–12 without scrolling", async ({
  page,
}) => {
  for (const width of [844, 740, 568]) {
    await page.setViewportSize({ width, height: width === 568 ? 320 : 390 });
    await page.goto("/prototype/codex-v2");
    await page
      .locator(".cv2-card")
      .filter({ hasText: "Note Location" })
      .getByRole("button", { name: /Explore this Skill/ })
      .click();
    const fretboard = page.locator(".cv2-fretboard-interactive");
    const scroller = fretboard.locator(".cv2-fretboard-scroll");
    await expect(scroller).toBeVisible();
    const geometry = await scroller.evaluate((node) => {
      const finalFret = node.querySelector("thead th:last-child");
      if (!finalFret) throw new Error("Missing fret 12 column");
      const bounds = node.getBoundingClientRect();
      const last = finalFret.getBoundingClientRect();
      return {
        scrollWidth: node.scrollWidth,
        clientWidth: node.clientWidth,
        lastRight: last.right,
        scrollerRight: bounds.right,
      };
    });
    expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.clientWidth + 2);
    expect(geometry.lastRight).toBeLessThanOrEqual(geometry.scrollerRight + 2);
    await expect(scroller.locator("thead th:last-child")).toHaveText("12");
    await expect(fretboard.locator(".cv2-fretboard-cell")).toHaveCount(78);
    await expectNoHorizontalOverflow(page);
  }

  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/prototype/codex-v2");
  await page
    .locator(".cv2-card")
    .filter({ hasText: "Note Location" })
    .getByRole("button", { name: /Explore this Skill/ })
    .click();
  const scroller = page.locator(".cv2-fretboard-scroll");
  const portrait = await scroller.evaluate((node) => ({
    scrollWidth: node.scrollWidth,
    clientWidth: node.clientWidth,
  }));
  expect(portrait.scrollWidth).toBeGreaterThan(portrait.clientWidth);
  await expectNoHorizontalOverflow(page);
});

test("CODEX-V2-A-R6 expands interval and arpeggio curricula without changing layout", async ({
  page,
}) => {
  await page.goto("/prototype/codex-v2");
  await expect(page.locator(".cv2-card")).toHaveCount(13);

  await page
    .locator(".cv2-card")
    .filter({ hasText: "Interval Recognition" })
    .getByRole("button", { name: /Explore this Skill/ })
    .click();
  await expect(page.getByRole("heading", { name: "Interval Recognition" })).toBeVisible();
  await page.getByRole("button", { name: "Lessons", exact: true }).click();
  await expect(page.getByText("12 draft instructional modules")).toBeVisible();
  await expect(page.locator(".cv2-availability-note")).toContainText(
    "All 4 applications include foundational lessons",
  );
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("combobox", { name: "Musical application" }).selectOption("theory");
  const inverseLesson = page.locator(".cv2-modules .cv2-module").first();
  await expect(inverseLesson.locator("summary")).toContainText(
    "Invert and extend intervals without losing quality",
  );
  await inverseLesson.locator("summary").click();
  await expect(inverseLesson).toContainText("major tenth");

  await page.getByRole("button", { name: "How to Explore" }).click();
  await expect(page.locator(".cv2-explore-module")).toHaveCount(1);
  const activity = page.locator(".cv2-explore-module").first();
  await activity.locator("summary").click();
  await expect(activity).toContainText("Check yourself");
  await page.getByRole("button", { name: "Connections" }).click();
  await expect(page.locator(".cv2-connections li")).toHaveCount(4);

  await page
    .getByRole("button", { name: /Library/ })
    .first()
    .click();
  await page
    .locator(".cv2-card")
    .filter({ hasText: "Arpeggio Sequencing" })
    .getByRole("button", { name: /Explore this Skill/ })
    .click();
  await expect(page.getByRole("heading", { name: "Arpeggio Sequencing" })).toBeVisible();
  await page.getByRole("button", { name: "Lessons", exact: true }).click();
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("combobox", { name: "Musical application" }).selectOption("harmony");
  await expect(page.locator(".cv2-modules summary")).toContainText(
    "Expand from triads to seventh-chord arpeggios",
  );
  await expectNoHorizontalOverflow(page);
});

test("CODEX-V2-A-R7 expands Note Location and Voice Leading without redesign", async ({ page }) => {
  await page.goto("/prototype/codex-v2");
  await expect(page.locator(".cv2-card")).toHaveCount(13);

  await page
    .locator(".cv2-card")
    .filter({ hasText: "Note Location" })
    .getByRole("button", { name: /Explore this Skill/ })
    .click();
  await expect(page.getByRole("heading", { name: "Note Location" })).toBeVisible();
  await expect(page.locator(".cv2-overview-grid")).toBeVisible();
  await page.getByRole("button", { name: "Lessons", exact: true }).click();
  await expect(page.getByText("12 draft instructional modules")).toBeVisible();
  await expect(page.locator(".cv2-availability-note")).toContainText(
    "All 4 applications include foundational lessons",
  );
  await page.getByRole("button", { name: "Intermediate", exact: true }).click();
  await page.getByRole("combobox", { name: "Musical application" }).selectOption("tuning");
  const tuningLesson = page.locator(".cv2-modules .cv2-module").first();
  await expect(tuningLesson.locator("summary")).toContainText("Update your note map in DADGAD");
  await tuningLesson.locator("summary").click();
  await expect(tuningLesson).toContainText("string 2 fret 3");
  await page.getByRole("button", { name: "How to Explore" }).click();
  await expect(page.locator(".cv2-explore-module")).toHaveCount(1);
  await page.getByRole("button", { name: "Connections" }).click();
  await expect(page.locator(".cv2-connections li")).toHaveCount(4);

  await page
    .getByRole("button", { name: /Library/ })
    .first()
    .click();
  await page
    .locator(".cv2-card")
    .filter({ hasText: "Voice Leading" })
    .getByRole("button", { name: /Explore this Skill/ })
    .click();
  await expect(page.getByRole("heading", { name: "Voice Leading" })).toBeVisible();
  await page.getByRole("button", { name: "Lessons", exact: true }).click();
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("combobox", { name: "Musical application" }).selectOption("aural");
  const suspensionLesson = page.locator(".cv2-modules .cv2-module").first();
  await expect(suspensionLesson.locator("summary")).toContainText(
    "Hear a prepared 4-to-3 resolution",
  );
  await suspensionLesson.locator("summary").click();
  await expect(suspensionLesson).toContainText("C4→B3");
  await expectNoHorizontalOverflow(page);
});

test("CODEX-V2-A-R8 expands Scale Mapping and Chord Inversion Navigation without redesign", async ({
  page,
}) => {
  await page.goto("/prototype/codex-v2");
  await expect(page.locator(".cv2-card")).toHaveCount(13);

  await page
    .locator(".cv2-card")
    .filter({ hasText: "Scale Mapping" })
    .getByRole("button", { name: /Explore this Skill/ })
    .click();
  await expect(page.getByRole("heading", { name: "Scale Mapping" })).toBeVisible();
  await page.getByRole("button", { name: "Lessons", exact: true }).click();
  await expect(page.getByText("12 draft instructional modules")).toBeVisible();
  await expect(page.locator(".cv2-availability-note")).toContainText(
    "All 4 applications include foundational lessons",
  );
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("combobox", { name: "Musical application" }).selectOption("fretboard");
  const minorScale = page.locator(".cv2-modules .cv2-module").first();
  await expect(minorScale.locator("summary")).toContainText("Re-map A natural and harmonic minor");
  await minorScale.locator("summary").click();
  await expect(minorScale).toContainText("G♯");
  await page.getByRole("button", { name: "How to Explore" }).click();
  const explore = page.locator(".cv2-explore-module").first();
  await expect(explore.locator(".cv2-module-chevron")).toBeVisible();
  await explore.locator("summary").click();
  await expect(explore).toHaveAttribute("open");
  await page.getByRole("button", { name: "Connections" }).click();
  await expect(page.locator(".cv2-connections li")).toHaveCount(4);

  await page
    .getByRole("button", { name: /Library/ })
    .first()
    .click();
  await page
    .locator(".cv2-card")
    .filter({ hasText: "Chord Inversion Navigation" })
    .getByRole("button", { name: /Explore this Skill/ })
    .click();
  await expect(page.getByRole("heading", { name: "Chord Inversion Navigation" })).toBeVisible();
  await page.getByRole("button", { name: "Lessons", exact: true }).click();
  await page.getByRole("button", { name: "Intermediate", exact: true }).click();
  await page.getByRole("combobox", { name: "Musical application" }).selectOption("fretboard");
  const inversions = page.locator(".cv2-modules .cv2-module").first();
  await expect(inversions.locator("summary")).toContainText(
    "Compare C major across a single upper-string group",
  );
  await inversions.locator("summary").click();
  await expect(inversions).toContainText("9–8–8");
  await page.getByRole("button", { name: "Connections" }).click();
  await expect(page.locator(".cv2-connections li")).toHaveCount(4);
  await expectNoHorizontalOverflow(page);
});

test("CODEX-V2-A-R9 finds real pitches across standard tuning and DADGAD", async ({ page }) => {
  await page.goto("/prototype/codex-v2");
  await page
    .locator(".cv2-card")
    .filter({ hasText: "Note Location" })
    .getByRole("button", { name: /Explore this Skill/ })
    .click();

  const fretboard = page.locator(".cv2-fretboard-interactive");
  await expect(fretboard).toBeVisible();
  await expect(fretboard.locator(".cv2-fretboard-cell")).toHaveCount(78);
  await expect(fretboard.locator(".cv2-reference-detail")).toContainText("C occurs at");
  const firstC = fretboard.getByRole("button", {
    name: "String 2, fret 1, C4",
  });
  await expect(firstC).toHaveClass(/is-highlight/);
  await firstC.focus();
  await page.keyboard.press("ArrowRight");
  const sharp = fretboard.getByRole("button", { name: "String 2, fret 2, C♯4" });
  await expect(sharp).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(fretboard.getByRole("combobox", { name: "Find note" })).toHaveValue("C♯");
  await expect(fretboard.locator(".cv2-reference-detail")).toContainText(
    "Selected C♯4 on string 2, fret 2",
  );

  await fretboard.getByRole("combobox", { name: "Find note" }).selectOption("C");
  await fretboard.getByRole("combobox", { name: "Guitar tuning" }).selectOption("dadgad");
  await expect(fretboard.getByRole("button", { name: "String 2, fret 3, C4" })).toHaveClass(
    /is-highlight/,
  );
  await expect(fretboard.locator(".cv2-fretboard-table")).toContainText("2 · A3");
  await expectNoHorizontalOverflow(page);
});

test("CODEX-V2-A-R9 spells and locates scale degrees across keys and tunings", async ({ page }) => {
  await page.goto("/prototype/codex-v2");
  await page
    .locator(".cv2-card")
    .filter({ hasText: "Scale Mapping" })
    .getByRole("button", { name: /Explore this Skill/ })
    .click();
  const fretboard = page.locator(".cv2-fretboard-interactive");
  await expect(fretboard).toBeVisible();
  await expect(fretboard.locator(".cv2-fretboard-degree-line")).toContainText(
    "C · D · E · F · G · A · B",
  );
  await fretboard.getByRole("combobox", { name: "Tonic" }).selectOption("G");
  await expect(fretboard.locator(".cv2-fretboard-degree-line")).toContainText("F♯");
  await fretboard.getByRole("button", { name: "String 1, fret 2, F♯4, scale degree 7" }).click();
  await expect(fretboard.locator(".cv2-reference-detail")).toContainText("Degree 7: F♯");

  await fretboard.getByRole("combobox", { name: "Tonic" }).selectOption("C♯");
  await expect(fretboard.locator(".cv2-fretboard-degree-line")).toContainText("E♯");
  await expect(fretboard.locator(".cv2-fretboard-degree-line")).toContainText("B♯");
  await fretboard.getByRole("combobox", { name: "Tonic" }).selectOption("A");
  await fretboard.getByRole("combobox", { name: "Scale type" }).selectOption("harmonic_minor");
  await expect(fretboard.locator(".cv2-fretboard-degree-line")).toContainText(
    "A · B · C · D · E · F · G♯",
  );
  await expectNoHorizontalOverflow(page);
});

test("CODEX-V2-A-R9 distinguishes interval spelling and exact sounding octave", async ({
  page,
}) => {
  await page.goto("/prototype/codex-v2");
  await page
    .locator(".cv2-card")
    .filter({ hasText: "Interval Recognition" })
    .getByRole("button", { name: /Explore this Skill/ })
    .click();
  const fretboard = page.locator(".cv2-fretboard-interactive");
  await expect(fretboard).toBeVisible();
  await expect(fretboard.locator(".cv2-reference-detail")).toContainText(
    "C4 + major third (4 semitones) = E4",
  );
  const interval = fretboard.getByRole("combobox", { name: "Ascending interval" });
  await interval.selectOption("A4");
  await expect(fretboard.locator(".cv2-reference-detail")).toContainText("F♯4");
  await interval.selectOption("d5");
  await expect(fretboard.locator(".cv2-reference-detail")).toContainText("G♭4");
  await expect(fretboard.locator(".cv2-fretboard-cell.is-destination").first()).toHaveAttribute(
    "aria-label",
    /G♭4.*exact interval destination/,
  );
  await interval.selectOption("P8");
  await fretboard.getByRole("button", { name: "String 5, fret 3, C3" }).click();
  await expect(fretboard.locator(".cv2-reference-detail")).toContainText(
    "C3 + perfect octave (12 semitones) = C4",
  );
  await expect(fretboard.locator(".cv2-fretboard-cell.is-destination")).not.toHaveCount(0);
  await expectNoHorizontalOverflow(page);
});

test("CODEX-V2-A-R9 keeps phone-width overflow within the fretboard and supports touch", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/prototype/codex-v2");
  await page
    .locator(".cv2-card")
    .filter({ hasText: "Note Location" })
    .getByRole("button", { name: /Explore this Skill/ })
    .click();
  const scroller = page.locator(".cv2-fretboard-scroll");
  await expect(scroller).toBeVisible();
  const sizing = await scroller.evaluate((node) => ({
    scrollWidth: node.scrollWidth,
    clientWidth: node.clientWidth,
  }));
  expect(sizing.scrollWidth).toBeGreaterThan(sizing.clientWidth);
  await expectNoHorizontalOverflow(page);
  await page.locator(".cv2-fretboard-cell.is-highlight").first().click();
  await expect(page.locator(".cv2-reference-detail")).toContainText("Selected");
});

test("R10 chord inversions come from actual sounding bass and correct guitar frets", async ({
  page,
}) => {
  await page.goto("/prototype/codex-v2?skill=chord_inversion_navigation");
  await expect(page.getByRole("heading", { name: "Chord Inversion Navigation" })).toBeVisible();

  const explorer = page.locator(".cv2-chord-engine");
  await expect(explorer.getByRole("heading", { name: "Chord inversion explorer" })).toBeVisible();
  await expect(explorer.getByRole("combobox", { name: "Chord root" })).toHaveValue("C");
  await expect(explorer.getByRole("combobox", { name: "Chord quality" })).toHaveValue("major");
  await expect(explorer.locator(".cv2-chord-tone-line")).toContainText("C (root)");
  await expect(explorer.locator(".cv2-chord-tone-line")).toContainText("E (third)");
  await expect(explorer.locator(".cv2-chord-card")).toContainText("C4 · E4 · G4");
  await expect(explorer.locator(".cv2-chord-card svg")).toHaveAccessibleName(/Root position/);

  await explorer.getByRole("combobox", { name: "Chord inversion" }).selectOption("first");
  await expect(explorer.locator(".cv2-chord-card")).toContainText("First inversion");
  await expect(explorer.locator(".cv2-chord-card")).toContainText("E4 · G4 · C5");
  await explorer.getByRole("combobox", { name: "Chord inversion" }).selectOption("second");
  await expect(explorer.locator(".cv2-chord-card")).toContainText("G3 · C4 · E4");

  await explorer.getByRole("combobox", { name: "Chord quality" }).selectOption("minor");
  await expect(explorer.locator(".cv2-chord-tone-line")).toContainText("E♭ (third)");
  await explorer.getByRole("combobox", { name: "Chord root" }).selectOption("C♯");
  await explorer.getByRole("combobox", { name: "Chord quality" }).selectOption("major");
  await expect(explorer.locator(".cv2-chord-tone-line")).toContainText("E♯ (third)");
  await explorer.getByRole("combobox", { name: "Chord guitar tuning" }).selectOption("dadgad");
  await explorer.getByRole("combobox", { name: "Three-string group" }).selectOption("3-5");
  await expect(explorer.locator(".cv2-chord-card")).toHaveCount(1);
  await explorer.getByRole("button", { name: "Hear arpeggio" }).click();
  await expect(explorer.getByRole("status").last()).toContainText(/Played|Audio is unavailable/);
  await expectNoHorizontalOverflow(page);
});

test("R10 voice leading visualizes semitone movement and suggests a connected path", async ({
  page,
}) => {
  await page.goto("/prototype/codex-v2?skill=voice_leading");
  await expect(page.getByRole("heading", { name: "Voice Leading" })).toBeVisible();

  const explorer = page.locator(".cv2-chord-engine");
  await expect(explorer.getByRole("heading", { name: "Voice-leading explorer" })).toBeVisible();
  await expect(explorer.locator(".cv2-chord-card")).toHaveCount(4);
  await expect(explorer.locator(".cv2-chord-motion-total")).toContainText(
    "Total three-voice movement: 9 semitones",
  );
  await expect(explorer.locator(".cv2-chord-motion-table")).toContainText("G4 → A4");
  await expect(explorer.locator(".cv2-chord-motion-table")).toContainText("Up 2 semitones");
  await expect(explorer.locator(".cv2-chord-motion-table")).toContainText("Down 3 semitones");

  await explorer.getByRole("button", { name: "Suggest smaller pitch movement" }).click();
  const optimizedTotal = await explorer.locator(".cv2-chord-motion-total strong").innerText();
  expect(Number(optimizedTotal.replace(/[^0-9]/g, ""))).toBeLessThanOrEqual(9);
  await expect(explorer.getByRole("combobox", { name: "Chord 1 voicing" })).toBeVisible();
  await explorer.getByRole("button", { name: "Restore lesson example" }).click();
  await expect(explorer.locator(".cv2-chord-motion-total")).toContainText("9 semitones");
  await explorer.getByRole("combobox", { name: "Harmonic progression" }).selectOption("c_f_g_c");
  await expect(explorer.locator(".cv2-chord-card")).toHaveCount(4);
  await explorer.getByRole("combobox", { name: "Three-string group" }).selectOption("2-4");
  await expect(explorer.locator(".cv2-chord-motion-table tbody tr")).toHaveCount(3);
  await explorer.getByRole("button", { name: "Hear progression" }).click();
  await expect(explorer.getByRole("status").last()).toContainText(/Played|Audio is unavailable/);
  await expectNoHorizontalOverflow(page);
});

test("R10 chord tool stays inside the phone viewport and retains scroll-free controls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/prototype/codex-v2?skill=voice_leading");
  const explorer = page.locator(".cv2-chord-engine");
  await expect(explorer).toBeVisible();
  await expect(explorer.locator(".cv2-chord-card")).toHaveCount(4);
  await expectNoHorizontalOverflow(page);
  await explorer.getByRole("combobox", { name: "Harmonic progression" }).selectOption("g_em_c_d");
  await expect(explorer.locator(".cv2-chord-card")).toHaveCount(4);
  await explorer.getByRole("button", { name: "Suggest smaller pitch movement" }).click();
  await expectNoHorizontalOverflow(page);
  await page.setViewportSize({ width: 740, height: 390 });
  await expectNoHorizontalOverflow(page);
});

test("R11 arpeggio source uses real chord-tone pitches and editable quarter/eighth patterns", async ({
  page,
}) => {
  await page.goto("/prototype/codex-v2?skill=arpeggio_sequencing");
  await expect(page.getByRole("heading", { name: "Arpeggio Sequencing" })).toBeVisible();
  const sequencer = page.locator(".cv2-arpeggio-engine");
  await expect(sequencer.getByRole("heading", { name: /Arpeggio sequencer/ })).toBeVisible();
  await expect(sequencer.locator(".cv2-arpeggio-source")).toContainText("C4 · E4 · G4");
  await expect(sequencer.locator(".cv2-arpeggio-beats select")).toHaveCount(4);
  await expect(sequencer.getByRole("combobox", { name: "Beat 1, part 1" })).toHaveValue("root");
  await expect(sequencer.getByRole("combobox", { name: "Beat 2, part 1" })).toHaveValue("third");
  await expect(sequencer.getByRole("combobox", { name: "Beat 3, part 1" })).toHaveValue("fifth");
  await expect(sequencer.locator(".cv2-arpeggio-status")).toContainText(
    "4 sounding attacks, 0 rests",
  );

  await sequencer.getByRole("combobox", { name: "Arpeggio subdivision" }).selectOption("eighth");
  await expect(sequencer.locator(".cv2-arpeggio-beats select")).toHaveCount(8);
  await sequencer.getByRole("combobox", { name: "Arpeggio preset" }).selectOption("space");
  await expect(sequencer.locator(".cv2-arpeggio-status")).toContainText("rests");
  await sequencer.getByRole("combobox", { name: "Beat 2, part 2" }).selectOption("rest");
  await expect(sequencer.getByRole("combobox", { name: "Arpeggio preset" })).toHaveValue("custom");

  await sequencer.getByRole("combobox", { name: "Arpeggio inversion" }).selectOption("first");
  await expect(sequencer.locator(".cv2-arpeggio-source")).toContainText("E4 · G4 · C5");
  await sequencer.getByRole("combobox", { name: "Arpeggio preset" }).selectOption("arch");
  await expect(sequencer.locator(".cv2-arpeggio-beat").first()).toContainText("C5");
  await sequencer.getByRole("combobox", { name: "Arpeggio quality" }).selectOption("minor");
  await expect(sequencer.locator(".cv2-arpeggio-source")).toContainText("E♭");
  await sequencer.getByRole("combobox", { name: "Arpeggio root" }).selectOption("C♯");
  await sequencer.getByRole("combobox", { name: "Arpeggio quality" }).selectOption("major");
  await expect(sequencer.locator(".cv2-arpeggio-source")).toContainText("E♯");
  await expectNoHorizontalOverflow(page);
});

test("R11 metrical subdivisions keep a 4/4 quarter-note pulse and a controllable bar", async ({
  page,
}) => {
  await page.goto("/prototype/codex-v2?skill=arpeggio_sequencing");
  const sequencer = page.locator(".cv2-arpeggio-engine");
  await sequencer.getByRole("combobox", { name: "Arpeggio subdivision" }).selectOption("triplet");
  await expect(sequencer.locator(".cv2-arpeggio-beats select")).toHaveCount(12);
  await expect(sequencer.locator(".cv2-arpeggio-beat").first()).toContainText("trip");
  await expect(sequencer.locator(".cv2-arpeggio-status")).toContainText("12 sounding attacks");
  await sequencer.getByRole("combobox", { name: "Arpeggio subdivision" }).selectOption("sixteenth");
  await expect(sequencer.locator(".cv2-arpeggio-beats select")).toHaveCount(16);
  await expect(sequencer.locator(".cv2-arpeggio-beat").first()).toContainText("&");
  await sequencer.getByRole("spinbutton", { name: "Arpeggio tempo BPM" }).fill("120");
  await expect(sequencer.getByRole("spinbutton", { name: "Arpeggio tempo BPM" })).toHaveValue(
    "120",
  );
  await expect(sequencer.locator(".cv2-arpeggio-status")).toContainText("2.00 seconds");
  await sequencer.getByRole("checkbox", { name: "Repeat bar until stopped" }).check();
  await sequencer.getByRole("button", { name: "Play bar" }).click();
  await expect(sequencer.locator(".cv2-arpeggio-status")).toContainText(
    /Playing|Audio is unavailable/,
  );
  const stop = sequencer.getByRole("button", { name: /Stop/ });
  if (await stop.isEnabled()) {
    await stop.click();
    await expect(sequencer.locator(".cv2-arpeggio-status")).toContainText("Stopped");
  }
  await sequencer.getByRole("checkbox", { name: "Repeat bar until stopped" }).uncheck();
  await expect(sequencer.getByRole("button", { name: "Play bar" })).toBeEnabled();
  await expectNoHorizontalOverflow(page);
});

test("R11 arpeggio editor stays inside portrait and mobile-landscape Codex widths", async ({
  page,
}) => {
  for (const viewport of [
    { width: 320, height: 720 },
    { width: 740, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/prototype/codex-v2?skill=arpeggio_sequencing");
    const sequencer = page.locator(".cv2-arpeggio-engine");
    await expect(sequencer).toBeVisible();
    await sequencer
      .getByRole("combobox", { name: "Arpeggio subdivision" })
      .selectOption("sixteenth");
    await expect(sequencer.locator(".cv2-arpeggio-beats select")).toHaveCount(16);
    await sequencer.getByRole("combobox", { name: "Arpeggio tuning" }).selectOption("dadgad");
    await sequencer.getByRole("combobox", { name: "Arpeggio string group" }).selectOption("3-5");
    await expect(sequencer.locator(".cv2-arpeggio-source")).toBeVisible();
    await expectNoHorizontalOverflow(page);
  }
});

test("CODEX-V2-A preserves published V1 Skill routes", async ({ page }) => {
  await page.goto("/codex/skills/triad_construction");
  await expect(page.getByRole("heading", { name: "Triad Construction" })).toBeVisible();
  await expect(page.getByText(/trainable ability/i)).toBeVisible();
});

test("CODEX-V2-A-R1 restores the interactive triad reference and complete educational sections", async ({
  page,
}) => {
  await page.goto("/prototype/codex-v2");
  await page
    .locator(".cv2-card")
    .filter({ hasText: "Triad Construction" })
    .getByRole("button", { name: /Explore this Skill/ })
    .click();

  await expect(page.getByRole("heading", { name: "Triad Construction" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Explore the musical library." })).toHaveCount(0);
  await expect(page.locator(".cv2-fret-svg")).toBeVisible();
  await expect(page.locator(".cv2-reference-stack .cv2-reference-detail")).toContainText(
    "C4 · E4 · G4",
  );
  await page.getByRole("button", { name: "C minor" }).click();
  await expect(page.locator(".cv2-reference-stack .cv2-reference-detail")).toContainText(
    "C4 · E♭4 · G4",
  );
  await page.getByRole("button", { name: /F major.*inversion/ }).click();
  await expect(page.locator(".cv2-reference-stack .cv2-reference-detail")).toContainText(
    "A3 · C4 · F4",
  );
  await expect(page.locator(".cv2-reference-stack .cv2-reference-detail")).toContainText(
    "First inversion",
  );

  await page.getByRole("button", { name: "Applications" }).click();
  await expect(page.locator(".cv2-application-grid button")).toHaveCount(4);
  await expect(page.locator(".cv2-application-grid")).toContainText("Spell the three chord tones");

  await page.getByRole("button", { name: "Connections" }).click();
  await expect(page.locator(".cv2-connections li")).toHaveCount(7);
  await expect(page.locator(".cv2-connections")).toContainText("Knowing a few note locations");

  await page.getByRole("button", { name: "How to Explore" }).click();
  await expect(page.getByRole("heading", { name: "How to Explore" })).toBeVisible();
  await expect(page.locator(".cv2-explore-grid .cv2-exercise")).toHaveCount(4);
  const activity = page.locator(".cv2-explore-grid .cv2-explore-module").first();
  const disclosure = activity.locator("summary");
  await expect(page.locator(".cv2-explore-grid .cv2-explore-module")).toHaveCount(4);
  await expect(activity.locator(".cv2-module-chevron")).toBeVisible();
  await expect(activity).not.toHaveAttribute("open");
  await expect(activity.getByText("Check yourself:")).toBeHidden();
  await disclosure.click();
  await expect(activity).toHaveAttribute("open");
  await expect(activity.getByText("Check yourself:")).toBeVisible();
  await disclosure.press("Enter");
  await expect(activity).not.toHaveAttribute("open");

  await page.getByRole("button", { name: "Lessons", exact: true }).click();
  await expect(page.getByText("12 draft instructional modules")).toBeVisible();
  await expectAccessible(page, "Codex V2 Triad Construction R1");
  await expectNoHorizontalOverflow(page);
});

test("CODEX-V2-A-R1 restores the subdivided metronome and readable beat grids", async ({
  page,
}) => {
  await page.goto("/prototype/codex-v2");
  await page
    .locator(".cv2-card")
    .filter({ hasText: "Subdivision Control" })
    .getByRole("button", { name: /Explore this Skill/ })
    .click();

  await expect(page.getByRole("heading", { name: "Subdivision Control" })).toBeVisible();
  await expect(page.locator(".cv2-beat-parts span")).toHaveCount(8);
  await page.getByRole("button", { name: "Triplet", exact: true }).click();
  await expect(page.locator(".cv2-beat-parts span")).toHaveCount(12);
  await page.getByRole("button", { name: "Sixteenth" }).click();
  await expect(page.locator(".cv2-beat-parts span")).toHaveCount(16);
  await page.getByRole("button", { name: "Quarter" }).click();
  await expect(page.locator(".cv2-beat-parts span")).toHaveCount(4);
  await page.getByRole("button", { name: /Play metronome/ }).click();
  await expect(page.getByRole("button", { name: /Stop metronome/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: /Stop metronome/ }).click();
  await expect(page.getByRole("button", { name: /Play metronome/ })).toHaveAttribute(
    "aria-pressed",
    "false",
  );

  await page.getByRole("button", { name: "Applications" }).click();
  await expect(page.locator(".cv2-application-grid button")).toHaveCount(5);
  await page.getByRole("button", { name: "Connections" }).click();
  await expect(page.locator(".cv2-connections li")).toHaveCount(10);
  await expectNoHorizontalOverflow(page);
});

test("CODEX-V2-A-R1 restores the C-major degree explorer and full draft dictionary", async ({
  page,
}) => {
  await page.goto("/prototype/codex-v2");
  await page
    .locator(".cv2-card")
    .filter({ hasText: "Scale-Degree Recognition" })
    .getByRole("button", { name: /Explore this Skill/ })
    .click();

  await expect(page.locator(".cv2-degree-list button")).toHaveCount(7);
  await page.locator(".cv2-degree-list button").nth(4).click();
  await expect(page.locator(".cv2-reference-detail")).toContainText("Degree 5 · G");
  await page.getByRole("button", { name: "Connections" }).click();
  await expect(page.locator(".cv2-connections li")).toHaveCount(7);
  await page
    .getByRole("button", { name: /Library/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Music Dictionary" }).click();
  await expect(page.getByText("178 preview terms")).toBeVisible();
  await page.getByLabel("Find a term").fill("tonic");
  await expect(page.getByRole("button", { name: "Tonic", exact: true })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("CODEX-V2-A-R3 enables the previously unavailable Scale-Degree lessons", async ({ page }) => {
  await page.goto("/prototype/codex-v2");
  await page
    .locator(".cv2-card")
    .filter({ hasText: "Scale-Degree Recognition" })
    .getByRole("button", { name: /Explore this Skill/ })
    .click();
  await page.getByRole("button", { name: "Lessons", exact: true }).click();
  const application = page.getByRole("combobox", { name: "Musical application" });

  await page.getByRole("button", { name: "Foundational", exact: true }).click();
  await expect(page.locator(".cv2-availability-note")).toHaveText(
    "All 5 applications include foundational lessons.",
  );
  await expect(application.locator('option[value="improvisation"]')).not.toHaveAttribute(
    "disabled",
  );
  await application.selectOption("improvisation");
  await expect(page.locator(".cv2-modules .cv2-module").first().locator("summary")).toContainText(
    "Answer the tonic with three notes",
  );

  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await expect(application).toHaveValue("improvisation");
  await application.selectOption("theory");
  const advancedTheory = page.locator(".cv2-modules .cv2-module").first();
  await expect(advancedTheory.locator("summary")).toContainText(
    "Hear temporary tonicization without losing the key",
  );
  await expect(advancedTheory.locator(".cv2-module-chevron")).toBeVisible();
  await advancedTheory.locator("summary").click();
  await expect(advancedTheory).toHaveAttribute("open");
  await expect(advancedTheory).toContainText("F♯");
  await advancedTheory.locator("summary").click();
  await expect(advancedTheory).not.toHaveAttribute("open");

  await page.getByRole("button", { name: "Applications", exact: true }).click();
  await expect(page.locator(".cv2-application-grid")).toContainText("Theory & function");
  await expectNoHorizontalOverflow(page);
});

test("CODEX-V2-A-R3 exposes newly written Triad and Subdivision lessons", async ({ page }) => {
  await page.goto("/prototype/codex-v2");
  await page
    .locator(".cv2-card")
    .filter({ hasText: "Triad Construction" })
    .getByRole("button", { name: /Explore this Skill/ })
    .click();
  await page.getByRole("button", { name: "Lessons", exact: true }).click();
  const triadApp = page.getByRole("combobox", { name: "Musical application" });
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await expect(triadApp.locator('option[value="theory"]')).not.toHaveAttribute("disabled");
  await triadApp.selectOption("theory");
  await expect(page.locator(".cv2-modules summary")).toContainText(
    "Construct diminished and augmented triads by interval",
  );
  await triadApp.selectOption("aural");
  await expect(page.locator(".cv2-modules summary")).toContainText(
    "Hear individual voices between neighboring triads",
  );
  await page.getByRole("button", { name: "Intermediate", exact: true }).click();
  await triadApp.selectOption("composition");
  await expect(page.locator(".cv2-modules summary")).toContainText(
    "Arrange four triads with a connected top voice",
  );

  await page
    .getByRole("button", { name: /Library/ })
    .first()
    .click();
  await page
    .locator(".cv2-card")
    .filter({ hasText: "Subdivision Control" })
    .getByRole("button", { name: /Explore this Skill/ })
    .click();
  await page.getByRole("button", { name: "Lessons", exact: true }).click();
  await page.getByRole("button", { name: "Intermediate", exact: true }).click();
  const rhythmApp = page.getByRole("combobox", { name: "Musical application" });
  await expect(rhythmApp.locator('option[value="composition"]')).not.toHaveAttribute("disabled");
  await rhythmApp.selectOption("composition");
  await expect(page.locator(".cv2-modules summary")).toContainText(
    "Compose a two-bar response with rests and offbeats",
  );
  await expectNoHorizontalOverflow(page);
});

test("CODEX-V2-A-R1 maintains the overview's combined width across desktop sections", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name.includes("mobile"), "Desktop width comparison");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/prototype/codex-v2");
  await page
    .locator(".cv2-card")
    .filter({ hasText: "Subdivision Control" })
    .getByRole("button", { name: /Explore this Skill/ })
    .click();

  const overview = page.locator(".cv2-overview-grid");
  await expect(overview).toBeVisible();
  const overviewWidth = await overview.evaluate((node) => node.getBoundingClientRect().width);
  expect(overviewWidth).toBeGreaterThan(700);

  for (const name of ["Lessons", "How to Explore", "Applications", "Connections"]) {
    await page.getByRole("button", { name, exact: true }).click();
    const content = page.locator(".cv2-section-frame > .cv2-reading-panel");
    await expect(content).toBeVisible();
    const width = await content.evaluate((node) => node.getBoundingClientRect().width);
    expect(Math.abs(width - overviewWidth)).toBeLessThanOrEqual(2);
  }
  await expectNoHorizontalOverflow(page);
});

test("R14 arpeggios support sevenths, arbitrary strings and exact octave choices", async ({
  page,
}) => {
  await page.goto("/prototype/codex-v2?skill=arpeggio_sequencing");
  const sequencer = page.locator(".cv2-arpeggio-engine");
  await sequencer.getByRole("combobox", { name: "Arpeggio quality" }).selectOption("major7");
  await expect(sequencer.locator(".cv2-arpeggio-source")).toContainText("7 B");
  await expect(sequencer.getByRole("combobox", { name: "Beat 4, part 1" })).toHaveValue("seventh");
  await sequencer.getByRole("combobox", { name: "Arpeggio source mode" }).selectOption("fretboard");
  for (const string of [6, 4, 3, 2, 1]) {
    await sequencer.getByRole("button", { name: `String ${string}`, exact: true }).click();
  }
  await sequencer.getByRole("combobox", { name: "Arpeggio fret range" }).selectOption("0-24");
  await sequencer
    .getByRole("button", { name: "Assign C3, degree 1, string 5, fret 3", exact: true })
    .click();
  await sequencer
    .getByRole("button", { name: "Assign C4, degree 1, string 5, fret 15", exact: true })
    .click();
  await expect(sequencer.getByRole("combobox", { name: "Beat 1, part 1" })).toHaveValue("s5-f3");
  await expect(sequencer.getByRole("combobox", { name: "Beat 2, part 1" })).toHaveValue("s5-f15");
  const tab = sequencer.getByRole("table", { name: "Arpeggio sequence tablature" });
  const stringFive = tab.getByRole("row").filter({
    has: page.getByRole("rowheader", { name: "5", exact: true }),
  });
  await expect(stringFive.getByRole("cell").nth(0)).toHaveText("3");
  await expect(stringFive.getByRole("cell").nth(1)).toHaveText("15");
  await expect(sequencer.getByRole("button", { name: "Play bar" })).toBeEnabled();
  await sequencer.getByRole("button", { name: "String 5", exact: true }).click();
  await expect(sequencer.getByRole("button", { name: "Play bar" })).toBeDisabled();
  await page.setViewportSize({ width: 320, height: 720 });
  await expectNoHorizontalOverflow(page);
});

test("R14 tempo accepts sequential digits without clamping unfinished input", async ({ page }) => {
  await page.goto("/prototype/codex-v2?skill=arpeggio_sequencing");
  const sequencer = page.locator(".cv2-arpeggio-engine");
  const tempo = sequencer.getByRole("spinbutton", { name: "Arpeggio tempo BPM" });
  const status = sequencer.locator(".cv2-arpeggio-status");
  await tempo.fill("");
  await expect(tempo).toHaveValue("");
  await tempo.pressSequentially("1");
  await expect(tempo).toHaveValue("1");
  await tempo.pressSequentially("2");
  await expect(tempo).toHaveValue("12");
  await tempo.pressSequentially("0");
  await expect(tempo).toHaveValue("120");
  await expect(status).toContainText("2.00 seconds");
  await tempo.press("Enter");
  await expect(tempo).toHaveValue("120");
  await tempo.fill("");
  await tempo.pressSequentially("75");
  await expect(tempo).toHaveValue("75");
  await expect(status).toContainText("3.20 seconds");
  await tempo.fill("201");
  await expect(tempo).toHaveValue("201");
  await expect(tempo).toHaveAttribute("aria-invalid", "true");
  await tempo.press("Tab");
  await expect(tempo).toHaveValue("75");
  await expect(tempo).toHaveAttribute("aria-invalid", "false");
  await tempo.fill("40");
  await expect(status).toContainText("6.00 seconds");
  await tempo.fill("200");
  await expect(status).toContainText("1.20 seconds");
  await tempo.press("Enter");
  await expect(tempo).toHaveValue("200");
});

test("R14 desktop arpeggio overview spans the existing content width without changing other skills", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/prototype/codex-v2?skill=arpeggio_sequencing");
  const grid = page.locator(".cv2-overview-grid");
  const reading = grid.getByRole("region", { name: "Skill overview" });
  const sequencer = grid.locator(".cv2-arpeggio-engine");
  await expect(sequencer).toBeVisible();
  const assertStack = async () => {
    const layout = await grid.boundingBox();
    const textPanel = await reading.boundingBox();
    const tool = await sequencer.boundingBox();
    expect(layout).not.toBeNull();
    expect(textPanel).not.toBeNull();
    expect(tool).not.toBeNull();
    expect(Math.abs(textPanel!.width - layout!.width)).toBeLessThan(2);
    expect(Math.abs(tool!.width - layout!.width)).toBeLessThan(2);
    expect(Math.abs(tool!.x - textPanel!.x)).toBeLessThan(2);
    expect(tool!.y).toBeGreaterThanOrEqual(textPanel!.y + textPanel!.height);
    await expectNoHorizontalOverflow(page);
  };
  await assertStack();
  for (const viewport of [
    { width: 320, height: 720 },
    { width: 740, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await assertStack();
  }

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/prototype/codex-v2?skill=triad_construction");
  const other = page.locator(".cv2-overview-grid");
  await expect(other).not.toHaveClass(/cv2-overview-grid--arpeggio/);
  const columns = await other.evaluate((element) => getComputedStyle(element).gridTemplateColumns);
  expect(columns.split(" ")).toHaveLength(2);
});

test("R14 fretboard assignment explains replacement and advances to the next step", async ({
  page,
}) => {
  await page.goto("/prototype/codex-v2?skill=arpeggio_sequencing");
  const sequencer = page.locator(".cv2-arpeggio-engine");
  const target = sequencer.getByRole("combobox", { name: "Arpeggio target step" });
  await expect(target).toHaveAccessibleDescription(/selector advances automatically/);
  await target.selectOption("1");
  await sequencer
    .getByRole("button", { name: "Assign C4, degree 1, string 3, fret 5", exact: true })
    .click();
  await expect(sequencer.getByRole("combobox", { name: "Beat 2, part 1" })).toHaveValue("s3-f5");
  await expect(target).toHaveValue("2");
  await expect(
    sequencer
      .getByRole("table", { name: "Arpeggio sequence tablature" })
      .getByRole("row")
      .nth(3)
      .getByRole("cell")
      .nth(1),
  ).toHaveText("5");
});

test("Triad Construction keeps split desktop references and a separate full-width explorer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/prototype/codex-v2?skill=triad_construction");
  const grid = page.locator(".cv2-overview-grid");
  const reference = grid.locator(".cv2-reference-stack");
  const reading = grid.getByRole("region", { name: "Skill overview" });
  await expect(reference.getByRole("button", { name: "C minor" })).toBeVisible();
  const explorer = grid.locator(".cv2-full-triad-explorer .cv2-chord-engine");
  await expect(explorer).toBeVisible();
  const layout = await grid.boundingBox();
  const intro = await reading.boundingBox();
  const quick = await reference.boundingBox();
  const full = await explorer.boundingBox();
  expect(layout).not.toBeNull();
  expect(intro).not.toBeNull();
  expect(quick).not.toBeNull();
  expect(full).not.toBeNull();
  expect(Math.abs(intro!.y - quick!.y)).toBeLessThan(2);
  expect(quick!.x).toBeGreaterThan(intro!.x);
  expect(Math.abs(full!.width - layout!.width)).toBeLessThan(2);
  expect(full!.y).toBeGreaterThanOrEqual(
    Math.max(intro!.y + intro!.height, quick!.y + quick!.height),
  );
  await explorer.getByRole("combobox", { name: "Chord root" }).selectOption("C♯");
  await expect(explorer).toContainText("E♯");
  await explorer.getByRole("combobox", { name: "Chord guitar tuning" }).selectOption("dadgad");
  await expect(explorer.locator(".cv2-chord-card")).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.setViewportSize({ width: 320, height: 720 });
  await expect(explorer).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

async function openExplorePageActions(page: Page) {
  const actions = page.locator(".explore-editor").getByRole("button", { name: "Page actions" });
  if ((await actions.getAttribute("aria-expanded")) !== "true") await actions.click();
}

async function exploreComponents(page: Page) {
  const rail = page.getByRole("region", { name: "Explore the Quest" });
  await expect(rail).toBeVisible();
  const show = rail.getByRole("button", { name: "Show components" });
  if (await show.isVisible()) await show.click();
  return rail;
}

async function expectExplorePageCount(page: Page, count: number) {
  const rail = await exploreComponents(page);
  await expect(
    rail.getByRole("list", { name: "Pages for Scale-Degree Recognition" }).getByRole("button"),
  ).toHaveCount(count);
}

test("Quest Codex lesson opens in the same tab and links the exact Explore ingredient", async ({
  page,
}) => {
  await completeGuestOnboarding(page);
  await page.goto("/generate");
  await page.getByRole("button", { name: "Generate Quest" }).click();
  await expect(page.locator("#generated-quest-title")).toBeVisible();

  // Keep the real authenticated draft envelope and use a reproducible Quick Quest
  // for this specific Skill, rather than depending on random generation.
  const fixture = Array.from({ length: 128 }, (_, seed) => generateQuickQuest({ seed })).find(
    (candidate) => candidate.quest.execution.primary_skill.slug === "scale_degree_recognition",
  );
  expect(fixture).toBeDefined();
  await page.evaluate((quest) => {
    const key = "guitarpg.quest-draft.v1";
    const draft = JSON.parse(sessionStorage.getItem(key)!);
    sessionStorage.setItem(key, JSON.stringify({ ...draft, quest }));
  }, fixture!.quest);
  await page.reload();
  await expect(page.locator("#generated-quest-title")).toHaveText(fixture!.quest.identity.title);
  await page.getByRole("button", { name: "Start Quest" }).click();
  await expect(page).toHaveURL(/\/quest\/[0-9a-f-]+$/);
  const questId = new URL(page.url()).pathname.split("/").at(-1)!;

  const mapLink = page.locator("#map-topic-title").getByRole("button");
  await expect(mapLink).toHaveCSS("cursor", "pointer");
  await mapLink.click();
  const peek = page.getByRole("dialog");
  const fullLink = peek.getByRole("link", { name: "Open Full Codex Entry" });
  const fullHref = `/prototype/codex-v2?skill=scale_degree_recognition&quest=${questId}&module=scale_degree_recognition`;
  await expect(fullLink).toHaveAttribute("href", fullHref);
  await fullLink.click();
  await expect(page).toHaveURL(new URL(fullHref, page.url()).href);
  await expect(
    page.getByRole("heading", { name: "Scale-Degree Recognition", exact: true }),
  ).toBeVisible();
  expect(page.context().pages()).toHaveLength(1);
  await page.goBack();
  await expect(page).toHaveURL(`/quest/${questId}`);
  await expect(mapLink).toBeVisible();
  await expect(peek).toBeHidden();
  await page.goForward();
  await expect(page).toHaveURL(new URL(fullHref, page.url()).href);
  await page.getByRole("button", { name: "Lessons", exact: true }).click();
  const lesson = page.locator(".cv2-modules .cv2-module").first();
  await lesson.locator("summary").click();
  const action = lesson.getByRole("link", { name: /Open in Workshop/ });
  await expect(action).toHaveAttribute(
    "href",
    `/workshop?codex_module=sdr.aural.f1&skill=scale_degree_recognition&quest=${questId}`,
  );
  await action.click();
  await page.getByRole("button", { name: "Explore this lesson in this Quest" }).click();
  await expect(
    page.getByRole("heading", { name: "Hear the tonal home", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save lesson to Workbook", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Workbook page document" })).toContainText(
    "Find home",
  );
  await page.goto(`/quest/${questId}`);
  await page.locator(".mec-stage", { hasText: "Map" }).click();
  await page.getByRole("button", { name: /Open Scale.Degree Recognition in Explore/ }).click();
  const ingredient = await exploreComponents(page);
  await expectExplorePageCount(page, 1);
  await expect(
    ingredient.getByRole("button", { name: "Hear the tonal home", exact: true }),
  ).toBeVisible();
  const add = ingredient.getByRole("button", { name: "Add page to Scale-Degree Recognition" });
  await expect(add).toHaveCSS("cursor", "pointer");
  await add.click();
  const dialog = page.getByRole("dialog", { name: "Add page to Scale-Degree Recognition" });
  await dialog.getByRole("button", { name: "Link existing page" }).click();
  await expect(dialog.getByRole("searchbox")).toBeVisible();
  await page.reload();
  await expectExplorePageCount(page, 1);
});

test("F3 Map lesson opens exact activity, saves explicitly and continues the same page in Craft", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await completeGuestOnboarding(page);
  await page.goto("/generate");
  await page.getByRole("button", { name: "Generate Quest" }).click();
  await expect(page.locator("#generated-quest-title")).toBeVisible();
  const fixture = Array.from({ length: 128 }, (_, seed) => generateQuickQuest({ seed })).find(
    (candidate) => candidate.quest.execution.primary_skill.slug === "scale_degree_recognition",
  );
  expect(fixture).toBeDefined();
  await page.evaluate((quest) => {
    const key = "guitarpg.quest-draft.v1";
    const draft = JSON.parse(sessionStorage.getItem(key)!);
    sessionStorage.setItem(key, JSON.stringify({ ...draft, quest }));
  }, fixture!.quest);
  await page.reload();
  await expect(page.locator("#generated-quest-title")).toHaveText(fixture!.quest.identity.title);
  await page.getByRole("button", { name: "Start Quest" }).click();
  await expect(page).toHaveURL(/\/quest\/[0-9a-f-]+$/);
  const lesson = page
    .locator(".map-topic__lesson-list li")
    .filter({ hasText: "Hear the tonal home" });
  await lesson.getByRole("button", { name: "Explore this lesson" }).click();
  const activity = page.locator(".atlas-lesson");
  await expect(
    activity.getByRole("heading", { name: "Hear the tonal home", exact: true }),
  ).toBeVisible();
  await expect(activity).toContainText("Self-check:");
  await expectExplorePageCount(page, 0);
  await expect(page.getByRole("textbox", { name: "Workbook page document" })).toHaveCount(0);
  await activity.getByRole("button", { name: "Save lesson to Workbook" }).click();
  await expect(page.locator(".explore-editor")).toBeVisible();
  await expect(page.getByLabel("Page title")).toHaveValue("Hear the tonal home");
  await expect(page.getByRole("textbox", { name: "Workbook page document" })).toContainText(
    "Find home",
  );
  await openExplorePageActions(page);
  const fullEditor = page
    .locator(".explore-editor")
    .getByRole("link", { name: "Open Full Editor" });
  const pageId = new URL((await fullEditor.getAttribute("href"))!, page.url()).searchParams.get(
    "page",
  );
  expect(pageId).toBeTruthy();
  const handoff = page.getByRole("button", { name: "Continue in Craft" });
  const status = page.locator(".explore-editor .workbook-status");
  // Hold the real save request until the navigation guards have been verified.
  // This makes the pending state deterministic even on fast CI runners.
  let releaseSave = () => {};
  const saveGate = new Promise<void>((resolve) => {
    releaseSave = resolve;
  });
  const saveRoute = "**/rest/v1/rpc/save_player_workbook_page_v1";
  await page.route(saveRoute, async (route) => {
    await saveGate;
    await route.continue();
  });
  try {
    await page.getByLabel("Page title").fill("My tonal home study");
    await expect(status).toHaveText("Unsaved changes");
    await openExplorePageActions(page);
    await expect(handoff).toBeDisabled();
    for (const stage of await page.locator(".mec-stage").all()) {
      await expect(stage).toBeDisabled();
    }
    await expect(page.getByRole("button", { name: "Start Practice", exact: true })).toBeDisabled();
    await expect(status).toHaveText("Saving", { timeout: 10_000 });
    await expect(handoff).toBeDisabled();
    await expect(page.locator(".mec-stage", { hasText: "Craft" })).toBeDisabled();
  } finally {
    releaseSave();
  }
  await expect(status).toHaveText("Saved", { timeout: 10_000 });
  await page.unroute(saveRoute);
  await expect(handoff).toBeEnabled();
  await expect(page.locator(".mec-stage", { hasText: "Craft" })).toBeEnabled();
  await handoff.click();
  await expect(page.locator(".craft-workspace")).toBeVisible();
  await expect(page.getByLabel("Page title")).toHaveValue("My tonal home study");
  const craftLink = page.getByRole("link", { name: "Open in Full Workbook Editor" });
  await expect(craftLink).toHaveAttribute("href", new RegExp(`page=${pageId}$`));
  await expect(page.getByRole("textbox", { name: "Workbook page document" })).toContainText(
    "Find home",
  );
  await expectNoPracticeSessions(page);
  await expectNoHorizontalOverflow(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await expectNoHorizontalOverflow(page);
  await page.reload();
  await expect(page.getByLabel("Page title")).toHaveValue("My tonal home study");

  // The saved Explore page and its selected activity both survive a Craft reload.
  await page.locator(".mec-stage", { hasText: "Explore" }).click();
  const picker = await exploreComponents(page);
  await expect(picker.getByLabel("Learning activity")).toHaveValue("sdr.aural.f1");
  await expect(page.getByLabel("Page title")).toHaveValue("My tonal home study");
  await page.getByRole("button", { name: "Return to activity" }).click();
  await expect(
    activity.getByRole("heading", { name: "Hear the tonal home", exact: true }),
  ).toBeVisible();
  await activity.getByRole("button", { name: "Open saved lesson page" }).click();
  await expect(page.getByLabel("Page title")).toHaveValue("My tonal home study");
  await openExplorePageActions(page);
  await expect(fullEditor).toHaveAttribute("href", new RegExp(`page=${pageId}$`));
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Return to activity" }).click();
  await expect(page.locator(".explore-editor")).toHaveCount(0);
  await expect(picker.getByLabel("Learning activity")).toBeEnabled();
  await picker.getByLabel("Activity level").selectOption("intermediate");
  await picker.getByLabel("Learning activity").selectOption("sdr.aural.i1");
  await expect(
    activity.getByRole("heading", { name: "Hear the other degrees", exact: true }),
  ).toBeVisible();
  await expectExplorePageCount(page, 1);
  await activity
    .getByLabel("Save to Workbook")
    .selectOption({ label: "Scale-Degree Recognition Practice" });
  await activity.getByRole("button", { name: "Save lesson to Workbook" }).click();
  await expect(page.locator(".explore-editor")).toBeVisible();
  await expect(page.getByLabel("Page title")).toHaveValue("Hear the other degrees");
  await expect(
    page.locator(".explore-editor").getByText("Scale-Degree Recognition Practice", { exact: true }),
  ).toBeVisible();
  await expectExplorePageCount(page, 2);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Return to activity" }).click();
  await expect(picker.getByLabel("Learning activity")).toBeEnabled();
  await page.reload();
  await expect(picker.getByLabel("Activity level")).toHaveValue("intermediate");
  await expect(picker.getByLabel("Learning activity")).toHaveValue("sdr.aural.i1");
  await expect(activity.getByRole("button", { name: "Open saved lesson page" })).toBeVisible();
  await expectAccessible(page, "F3C focused Explore");
  await expectNoHorizontalOverflow(page);

  // F3D: reuse a second Explore page directly from Craft without duplication.
  await page.locator(".mec-stage", { hasText: "Craft" }).click();
  const craft = page.locator(".craft-workspace");
  await expect(craft.getByLabel("Craft mode")).toBeVisible();
  const material = craft.locator("details").filter({
    has: page.locator("summary").filter({ hasText: "Develop material from Explore" }),
  });
  await material.locator("summary").click();
  await expect(material.getByText("Hear the other degrees", { exact: true })).toBeVisible();
  await material.getByRole("button", { name: "Develop this page" }).click();
  await expect(craft.getByLabel("Page title")).toHaveValue("Hear the other degrees");
  await expect(craft.getByText("Linked to Explore and Craft · same saved page")).toBeVisible();
  const modes = craft.getByRole("group", { name: "Craft mode" });
  await modes.getByRole("button", { name: "Display" }).click();
  await expect(craft.getByRole("article", { name: "Workbook page display" })).toBeVisible();
  await expect(craft.getByLabel("Page title")).toHaveCount(0);
  await modes.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(craft.getByLabel("Page title")).toHaveValue("Hear the other degrees");
  await craft.getByRole("button", { name: "New Composition", exact: true }).click();
  await craft.getByLabel("Composition title").fill("My melodic idea");
  await craft
    .getByLabel("Composition destination")
    .selectOption({ label: "Scale-Degree Recognition Practice" });
  await craft.getByRole("button", { name: "Create composition", exact: true }).click();
  await expect(craft.getByLabel("Page title")).toHaveValue("My melodic idea");
  await expect(
    craft.getByText("Linked to this Quest’s Craft stage", { exact: true }),
  ).toBeVisible();
  await expectAccessible(page, "F3D Craft workspace");
  await expectNoHorizontalOverflow(page);
  await craft.getByRole("button", { name: "Back to Explore" }).click();
  await expect(picker.getByLabel("Learning activity")).toHaveValue("sdr.aural.i1");
  await expectExplorePageCount(page, 2);

  // F3E: the accepted Journey must reflow as a whole, including the desktop
  // rail's intermediate widths and phone landscape. No implicit Session.
  const matrix = [
    { width: 1440, height: 900 },
    { width: 1024, height: 768 },
    { width: 820, height: 1180 },
    { width: 740, height: 390 },
    { width: 390, height: 844 },
    { width: 320, height: 700 },
  ];
  for (const viewport of matrix) {
    await page.setViewportSize(viewport);
    await expectNoHorizontalOverflow(page);
    await expect(picker.getByLabel("Learning activity")).toHaveValue("sdr.aural.i1");
  }
  await page.locator(".mec-stage", { hasText: "Map" }).click();
  const beginner = page.getByRole("tab", { name: "Beginner", exact: true });
  await expect(beginner).toBeVisible();
  await beginner.focus();
  await beginner.press("ArrowRight");
  const intermediate = page.getByRole("tab", { name: "Intermediate", exact: true });
  await expect(intermediate).toBeFocused();
  await expect(intermediate).toHaveAttribute("aria-selected", "true");
  await intermediate.press("End");
  await expect(page.getByRole("tab", { name: "Advanced", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.getByRole("tab", { name: "Advanced", exact: true }).press("Home");
  await expect(beginner).toBeFocused();
  await expect(beginner).toHaveAttribute("aria-selected", "true");
  const showReferences = page.getByRole("button", { name: "Show Quest references" });
  if (await showReferences.isVisible()) await showReferences.click();
  await expect(page.locator("#atlas-quest-inspector")).toBeVisible();
  await page.getByRole("link", { name: "Return to workspace" }).click();
  await expect(page.locator("#atlas-quest-canvas")).toBeVisible();
  for (const viewport of matrix) {
    await page.setViewportSize(viewport);
    await expectNoHorizontalOverflow(page);
  }
  await expectAccessible(page, "F3E narrow Map");
  await page.locator(".mec-stage", { hasText: "Craft" }).click();
  await expect(craft.getByRole("group", { name: "Craft mode" })).toBeVisible();
  await modes.getByRole("button", { name: "Display" }).click();
  await expect(craft.getByRole("article", { name: "Workbook page display" })).toBeVisible();
  for (const viewport of matrix) {
    await page.setViewportSize(viewport);
    await expectNoHorizontalOverflow(page);
  }
  await expectAccessible(page, "F3E narrow Craft display");
  await modes.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(craft.getByLabel("Page title")).toBeVisible();
  for (const viewport of matrix) {
    await page.setViewportSize(viewport);
    await expectNoHorizontalOverflow(page);
  }
  await expectAccessible(page, "F3E narrow Craft editor");
  await expectNoPracticeSessions(page);
});

test("F4B filters by musical domain and opens the dictionary from a Skill", async ({ page }) => {
  await page.goto("/codex");
  await page.getByRole("link", { name: /Preview Codex V2/ }).click();
  const domain = page.getByLabel("Musical domain");
  await domain.selectOption("Fretboard");
  const cards = page.locator(".cv2-card");
  await expect(cards.filter({ hasText: "Note Location" })).toBeVisible();
  expect(await cards.count()).toBeLessThan(9);
  await page.getByLabel("Search Skills").fill("note location");
  await expect(cards).toHaveCount(1);
  await cards.getByRole("button", { name: /Explore this Skill/ }).click();
  await expect(page.getByRole("heading", { name: "Note Location" })).toBeVisible();
  await page.getByRole("button", { name: "Music Dictionary", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Music Dictionary" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Note Location" })).toBeVisible();
  await page.getByRole("button", { name: "← Library" }).click();
  await expect(domain).toHaveValue("Fretboard");
  await expect(cards).toHaveCount(1);
  await page.getByRole("button", { name: "Clear Skill filters" }).click();
  await expect(cards).toHaveCount(13);
  await page.setViewportSize({ width: 390, height: 844 });
  await expectNoHorizontalOverflow(page);
  await expectAccessible(page, "F4B musical library");
});

test("F4B-R1 visitors can browse Skills and Character without invented ratings", async ({
  page,
}) => {
  await page.goto("/skills");
  await expect(
    page.getByRole("heading", { name: "Start your journey to track progression" }),
  ).toBeVisible();
  const cards = page.getByTestId("skill-row");
  await expect(cards.first()).toBeVisible();
  await expect(page.getByLabel("Assessment status")).toHaveCount(0);
  await page.getByLabel("Search Skills").fill("Note Location");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toHaveAttribute("data-tier", "unrated");
  await cards.first().locator("summary").click();
  await expect(cards.first()).toHaveAttribute("open", "");
  await expect(cards.first().getByRole("link", { name: /Read Codex reference/ })).toBeVisible();
  await expect(cards.first().getByText("Start your journey to track this Skill.")).toBeVisible();
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1024, height: 768 },
    { width: 820, height: 1180 },
    { width: 740, height: 390 },
    { width: 390, height: 844 },
    { width: 320, height: 700 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toHaveAttribute("open", "");
    await expectNoHorizontalOverflow(page);
  }
  await expectAccessible(page, "Visitor Skills");
  await page.goto("/character");
  await expect(page.getByRole("heading", { name: "Develop your musical character" })).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveCount(0);
});

test("F4C places every wide musical tool below the explanation across viewport sizes", async ({
  page,
}) => {
  const wideSkills = [
    ["subdivision_control", ".cv2-beat-grid"],
    ["note_location", ".cv2-fretboard-interactive"],
    ["scale_mapping", ".cv2-fretboard-interactive"],
    ["interval_recognition", ".cv2-fretboard-interactive"],
    ["chord_inversion_navigation", ".cv2-chord-engine"],
    ["voice_leading", ".cv2-chord-engine"],
    ["arpeggio_sequencing", ".cv2-arpeggio-engine"],
  ];
  for (const [slug, selector] of wideSkills) {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`/prototype/codex-v2?skill=${slug}`);
    const overview = page.locator(".cv2-overview-grid");
    const reading = overview.getByRole("region", { name: "Skill overview" });
    const reference = overview.locator(".cv2-wide-references");
    await expect(reference.locator(selector)).toBeVisible();
    await expect(overview.locator(selector)).toHaveCount(1);
    for (const viewport of [
      { width: 1440, height: 1000 },
      { width: 740, height: 390 },
      { width: 320, height: 720 },
    ]) {
      await page.setViewportSize(viewport);
      const frame = (await overview.boundingBox())!;
      const text = (await reading.boundingBox())!;
      const tool = (await reference.boundingBox())!;
      expect(Math.abs(text.width - frame.width)).toBeLessThan(2);
      expect(Math.abs(tool.width - frame.width)).toBeLessThan(2);
      expect(tool.y).toBeGreaterThanOrEqual(text.y + text.height);
      await expectNoHorizontalOverflow(page);
    }
  }
});

test("F4C retains the compact scale-degree reference beside its desktop explanation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/prototype/codex-v2?skill=scale_degree_recognition");
  const overview = page.locator(".cv2-overview-grid");
  const reading = overview.getByRole("region", { name: "Skill overview" });
  const reference = overview.locator(".cv2-reference-stack");
  await expect(reference.getByRole("group", { name: "C major scale degrees" })).toBeVisible();
  const text = (await reading.boundingBox())!;
  const tool = (await reference.boundingBox())!;
  expect(Math.abs(tool.y - text.y)).toBeLessThan(2);
  expect(tool.x).toBeGreaterThan(text.x);
  await expectNoHorizontalOverflow(page);
});

test("F4D browses and saves Quest lessons directly from Codex Peek", async ({ page }) => {
  test.setTimeout(90_000);
  await completeGuestOnboarding(page);
  await page.goto("/generate");
  await page.getByRole("button", { name: "Generate Quest" }).click();
  await expect(page.locator("#generated-quest-title")).toBeVisible();
  const fixture = Array.from({ length: 128 }, (_, seed) => generateQuickQuest({ seed })).find(
    (candidate) => candidate.quest.execution.primary_skill.slug === "scale_degree_recognition",
  );
  expect(fixture).toBeDefined();
  await page.evaluate((quest) => {
    const key = "guitarpg.quest-draft.v1";
    const draft = JSON.parse(sessionStorage.getItem(key)!);
    sessionStorage.setItem(key, JSON.stringify({ ...draft, quest }));
  }, fixture!.quest);
  await page.reload();
  await expect(page.locator("#generated-quest-title")).toHaveText(fixture!.quest.identity.title);
  await page.getByRole("button", { name: "Start Quest" }).click();
  await expect(page).toHaveURL(/\/quest\/[0-9a-f-]+$/);
  const questUrl = page.url();
  const peek = page.getByRole("dialog");
  const openMapPeek = async () => {
    await page.locator("#map-topic-title").getByRole("button").click();
    await peek.getByRole("button", { name: "How to Explore" }).click();
  };
  await openMapPeek();
  await peek.getByLabel("Learning level").selectOption("intermediate");
  await peek.getByLabel("Learning activity").selectOption("sdr.aural.i1");
  await expect(peek.getByRole("heading", { name: "Hear the other degrees" })).toBeVisible();
  await expect(peek).toContainText("Self-check:");
  // F4E: preserve the selected lesson through desktop, tablet and phone reflow.
  const originalViewport = page.viewportSize()!;
  const matrix = [
    { width: 1440, height: 900 },
    { width: 1024, height: 768 },
    { width: 820, height: 1180 },
    { width: 740, height: 390 },
    { width: 390, height: 844 },
    { width: 320, height: 700 },
  ];
  for (const viewport of matrix) {
    await page.setViewportSize(viewport);
    await expect(peek.getByLabel("Learning activity")).toHaveValue("sdr.aural.i1");
    const bounds = (await peek.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height + 1);
    const content = peek.locator(".codex-peek__content");
    const geometry = await content.evaluate((node) => ({
      width: node.clientWidth,
      scrollWidth: node.scrollWidth,
      height: node.clientHeight,
    }));
    expect(geometry.height).toBeGreaterThan(80);
    expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.width + 2);
    await expectNoHorizontalOverflow(page);
  }
  const close = peek.getByRole("button", { name: "Close Codex Peek" });
  const full = peek.getByRole("link", { name: "Open Full Codex Entry" });
  await expect(peek).toHaveAttribute("aria-modal", "true");
  await close.focus();
  await close.press("Shift+Tab");
  await expect(full).toBeFocused();
  await full.press("Tab");
  await expect(close).toBeFocused();
  const learningToggle = peek.getByRole("button", { name: "How to Explore" });
  await learningToggle.focus();
  await learningToggle.press("Escape");
  await expect(peek).toHaveCount(0);
  await expect(page.locator("#map-topic-title").getByRole("button")).toBeFocused();
  await openMapPeek();
  await peek.getByLabel("Learning level").selectOption("intermediate");
  await peek.getByLabel("Learning activity").selectOption("sdr.aural.i1");
  await page.setViewportSize(originalViewport);
  await peek.getByRole("button", { name: "Open activity in Explore" }).click();
  await expect(peek).toHaveCount(0);
  await expect(
    page.locator(".atlas-lesson").getByRole("heading", { name: "Hear the other degrees" }),
  ).toBeVisible();
  await expectExplorePageCount(page, 0);
  await page.locator(".mec-stage", { hasText: "Map" }).click();
  await openMapPeek();
  await peek.getByLabel("Learning level").selectOption("intermediate");
  await peek.getByLabel("Learning activity").selectOption("sdr.aural.i1");
  await peek.getByRole("button", { name: "Save lesson to Workbook" }).click();
  await expect(peek).toHaveCount(0);
  await expect(page.getByLabel("Page title")).toHaveValue("Hear the other degrees");
  await openExplorePageActions(page);
  const fullEditor = page
    .locator(".explore-editor")
    .getByRole("link", { name: "Open Full Editor" });
  const savedHref = await fullEditor.getAttribute("href");
  expect(savedHref).toBeTruthy();
  await expectExplorePageCount(page, 1);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Return to activity" }).click();
  await page.locator(".mec-stage", { hasText: "Map" }).click();
  await openMapPeek();
  await peek.getByLabel("Learning level").selectOption("intermediate");
  await peek.getByLabel("Learning activity").selectOption("sdr.aural.i1");
  await expect(peek.getByLabel("Save to Workbook")).toHaveCount(0);
  await peek.getByRole("button", { name: "Open saved lesson page" }).click();
  await openExplorePageActions(page);
  await expect(fullEditor).toHaveAttribute("href", savedHref!);
  await expectExplorePageCount(page, 1);
  await expect(page).toHaveURL(questUrl);
  await expectNoPracticeSessions(page);
});

test("F4E dictionary keeps the selected definition reachable at phone widths", async ({ page }) => {
  await page.goto("/prototype/codex-v2?dictionary=1");
  const list = page.getByRole("list", { name: "Dictionary entries" });
  await list.getByRole("button", { name: "Tonic", exact: true }).click();
  const detail = page.locator(".cv2-term-detail");
  await expect(detail.getByRole("heading", { name: "Tonic" })).toBeVisible();
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1024, height: 768 },
    { width: 820, height: 1180 },
    { width: 740, height: 390 },
    { width: 390, height: 844 },
    { width: 320, height: 700 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(detail.getByRole("heading", { name: "Tonic" })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    if (viewport.width < 768) {
      expect((await list.boundingBox())!.height).toBeLessThanOrEqual(viewport.height * 0.38 + 2);
    }
  }
  await page.getByLabel("Find a term").fill("tonic");
  await expect(list.getByRole("button", { name: "Tonic", exact: true })).toBeVisible();
  await expectAccessible(page, "F4E narrow dictionary");
});

test("DESIGN-003 Codex atlas styling keeps skill browsing and mobile lessons usable", async ({
  page,
}) => {
  await page.goto("/prototype/codex-v2");
  const library = page.locator(".cv2-library--atlas");
  const cards = library.locator(".cv2-card");
  await expect(cards).toHaveCount(13);
  await expect(cards.first().getByRole("button", { name: "Explore this Skill" })).toBeVisible();
  await expect(cards.first()).toHaveCSS("border-left-width", "4px");
  await page.getByRole("button", { name: "Explore this Skill" }).first().click();
  await expect(library.locator(".cv2-entry-tabs")).toBeVisible();
  await expect(library.getByRole("link", { name: "Open this skill in Workshop" })).toBeVisible();
  await page.getByRole("button", { name: "Lessons", exact: true }).click();
  await expect(library.locator(".cv2-level-controls")).toBeVisible();
  await expect(library.locator(".cv2-modules .cv2-module").first()).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expectNoHorizontalOverflow(page);
  await expectAccessible(page, "Studio Atlas Codex lesson styling on phone");
});

test("DESIGN-004 keeps illustrated Skill imagery decorative and within the responsive layout", async ({
  page,
}) => {
  await page.goto("/prototype/codex-v2");
  const cards = page.locator(".cv2-card");
  await expect(cards).toHaveCount(13);
  const skillNames = [
    "Scale-Degree Recognition",
    "Triad Construction",
    "Subdivision Control",
    "Note Location",
    "Interval Recognition",
    "Arpeggio Sequencing",
    "Scale Mapping",
    "Chord Inversion Navigation",
    "Voice Leading",
  ];
  for (const [index, name] of skillNames.entries()) {
    const card = cards.filter({ has: page.getByRole("heading", { name, exact: true }) });
    await expect(card).toHaveAttribute("data-art", String(index));
    const art = card.locator(".cv2-card-artwork img");
    const slug = name.toLowerCase().replaceAll(" ", "-");
    await expect(art).toHaveAttribute("alt", "");
    await art.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        art.evaluate((image: HTMLImageElement) => ({
          loaded: image.complete && image.naturalWidth > 0,
          url: new URL(image.currentSrc || location.href).pathname,
        })),
      )
      .toEqual({
        loaded: true,
        url: expect.stringMatching(new RegExp(`/${slug}-(640|1280)\\.webp$`)),
      });
    await expect(art).toHaveCSS("object-position", "50% 50%");
  }
  const scaleDegreeCard = cards.filter({
    has: page.getByRole("heading", { name: skillNames[0], exact: true }),
  });
  await scaleDegreeCard.getByRole("button", { name: "Explore this Skill" }).click();
  const entryArt = page.locator(".cv2-entry-artwork img");
  await expect(entryArt).toBeVisible();
  await expect(entryArt).toHaveAttribute("src", /scale-degree-recognition-640\.webp$/);
  await expect(entryArt).toHaveCSS("object-position", "50% 50%");
  await expect(page.getByRole("link", { name: "Open this skill in Workshop" })).toBeVisible();
  await page.getByRole("button", { name: "Lessons", exact: true }).click();
  await expect(page.locator(".cv2-entry[data-art] .cv2-panel-heading").first()).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expectNoHorizontalOverflow(page);
  await expectAccessible(page, "Illustrated Codex on phone");
});

test("SU-CODEX-INT-001 stacks lesson and exploration labels on narrow screens", async ({
  page,
}) => {
  for (const width of [320, 390, 740]) {
    await page.setViewportSize({ width, height: 720 });
    await page.goto("/prototype/codex-v2?skill=basic_chord_fretting");
    for (const section of ["Lessons", "How to Explore"]) {
      await page.getByRole("button", { name: section, exact: true }).click();
      const lesson = page.locator(".cv2-module").first();
      const summary = lesson.locator("summary");
      const title = summary.locator(".cv2-module-summary-main > strong");
      const application = summary.locator(".cv2-module-application");
      await expect(title).toContainText("Build an E minor shape");
      await expect(application).toHaveText("Form and sound chord voicings");
      const titleBox = await title.boundingBox();
      const labelBox = await application.boundingBox();
      const summaryBox = await summary.boundingBox();
      expect(titleBox).not.toBeNull();
      expect(labelBox).not.toBeNull();
      expect(summaryBox).not.toBeNull();
      expect(labelBox!.y).toBeGreaterThanOrEqual(titleBox!.y + titleBox!.height - 1);
      expect(Math.abs(labelBox!.x - titleBox!.x)).toBeLessThanOrEqual(2);
      expect(titleBox!.width).toBeGreaterThan(summaryBox!.width * 0.65);
      expect(labelBox!.x + labelBox!.width).toBeLessThanOrEqual(
        summaryBox!.x + summaryBox!.width + 1,
      );
      await expectNoHorizontalOverflow(page);
      await summary.click();
      await expect(lesson).toHaveAttribute("open");
      await expectAccessible(page, `Expanded ${section} disclosure at ${width}px`);
      await summary.press("Enter");
      await expect(lesson).not.toHaveAttribute("open");
    }
  }
});
