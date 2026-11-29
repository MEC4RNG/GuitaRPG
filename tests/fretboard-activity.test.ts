import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CodexV2Fretboard } from "@/components/codex-v2-fretboard";
import { createActivityDocument, workbookActivities } from "@/lib/workbook/codex-activity";
import { editorJsonToWorkbook, workbookToEditorJson } from "@/lib/workbook/document-v1";
import {
  describeFretboardActivity,
  parseFretboardActivity,
  type FretboardActivity,
} from "@/lib/workbook/fretboard-activity";

const noteMap = {
  kind: "note_location",
  state: { root: "D", tuning: "dadgad", inspectedId: "s2-f5" },
} as const;
const scaleMap = {
  kind: "scale_mapping",
  state: { root: "F♯", tuning: "dadgad", scale: "major", selectedDegree: 7, inspectedId: "s1-f3" },
} as const;
const intervalExercise = {
  kind: "interval_recognition",
  state: {
    root: "C",
    tuning: "standard",
    interval: "d5",
    anchorId: "s3-f5",
    destinationId: "s2-f7",
  },
} as const;

function readSaved(activity: FretboardActivity) {
  const page = createActivityDocument(activity);
  const document = editorJsonToWorkbook(workbookToEditorJson(JSON.parse(JSON.stringify(page))));
  const saved = parseFretboardActivity(workbookActivities(document)[0]?.activity);
  expect(saved).toEqual(activity);
  if (!saved) throw new Error("Missing saved activity");
  const html = renderToStaticMarkup(
    createElement(CodexV2Fretboard, { mode: saved.kind, initialActivity: saved }),
  );
  return { html, ...describeFretboardActivity(saved) };
}

describe("saved fretboard exercises", () => {
  it("restores the inspected fingering when the same D4 also occurs on an open string", () => {
    const { html, table, details } = readSaved(noteMap);
    expect(html).toContain("Selected D4 on string 2, fret 5.");
    expect(details).toContain("Inspected note · D4 on string 2, fret 5");
    expect(table?.rows[0][1]).toContain("Open D4");
    expect(table?.rows[1][1]).toContain("5 D4");
  });

  it("restores a scale degree, its diatonic spelling, and its physical location", () => {
    const { html, table, details } = readSaved(scaleMap);
    expect(details).toContain("Selected degree · 7 (E♯)");
    expect(table?.rows[0][1]).toContain("3 E♯4 (7)");
    expect(html).toContain("Selected E♯4 at string 1, fret 3.");
  });

  it("retains a deliberately inspected note that falls outside the saved scale", () => {
    const { html } = readSaved({
      ...scaleMap,
      state: { ...scaleMap.state, inspectedId: "s1-f0", selectedDegree: null },
    });
    expect(html).toContain("D4 is outside the F♯ major scale");
  });

  it("restores an exact-register interval with its chosen destination and other playable fingerings", () => {
    const { html, table, details } = readSaved(intervalExercise);
    expect(details).toContain("Reference · C4 on string 3, fret 5");
    expect(table?.rows).toContainEqual(["Selected destination", "2", "7", "G♭4"]);
    expect(table?.rows).toContainEqual(["Destination", "1", "2", "G♭4"]);
    expect(html).toContain("C4 + diminished fifth (6 semitones) = G♭4");
    expect(html).toContain("Selected destination · G♭4 at string 2, fret 7.");
  });

  it("rejects unknown tunings, invalid coordinates, contradictory degrees, and octave-only matches", () => {
    for (const activity of [
      { ...noteMap, state: { ...noteMap.state, tuning: "constructor" } },
      { ...noteMap, state: { ...noteMap.state, inspectedId: "s2-f17" } },
      { ...noteMap, state: { ...noteMap.state, inspectedId: "s2-f4" } },
      { ...scaleMap, state: { ...scaleMap.state, scale: "unknown" } },
      { ...scaleMap, state: { ...scaleMap.state, selectedDegree: 3 } },
      { ...intervalExercise, state: { ...intervalExercise.state, interval: "unknown" } },
      { ...intervalExercise, state: { ...intervalExercise.state, anchorId: "s3-f4" } },
      { ...intervalExercise, state: { ...intervalExercise.state, destinationId: "s4-f4" } },
    ])
      expect(parseFretboardActivity(activity)).toBeNull();
  });
});
