import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  RhythmGridReference,
  ScaleDegreesReference,
  TriadFretboardReference,
} from "@/components/codex-v2-reference";
import { createActivityDocument, workbookActivities } from "@/lib/workbook/codex-activity";
import { editorJsonToWorkbook, workbookToEditorJson } from "@/lib/workbook/document-v1";
import {
  describeReferenceActivity,
  parseReferenceActivity,
  type ReferenceActivity,
} from "@/lib/workbook/reference-activity";

const samples: ReferenceActivity[] = [
  { kind: "scale_degrees", state: { degree: 7 } },
  { kind: "triad_reference", state: { voicing: "f-first" } },
  { kind: "rhythm_grid", state: { bpm: 137, subdivision: "triplet" } },
];

describe("compact Codex references saved in Workbooks", () => {
  it.each(samples)("round-trips $kind through a Workbook editor page", (activity) => {
    const document = createActivityDocument(activity);
    const reopened = editorJsonToWorkbook(workbookToEditorJson(document));
    expect(workbookActivities(reopened).map(({ activity }) => activity)).toEqual([activity]);
  });

  it("reopens the selected C major degree and prints the same musical role on the page", () => {
    const initialActivity = samples[0];
    const markup = renderToStaticMarkup(createElement(ScaleDegreesReference, { initialActivity }));
    expect(markup).toContain("Degree 7 · B");
    expect(markup).toContain("Leading tone");
    expect(describeReferenceActivity(initialActivity).table?.rows.at(-1)).toEqual([
      "7",
      "B",
      "Leading tone",
    ]);
  });

  it("reopens the reference inversion and prints the exact strings and frets", () => {
    const initialActivity = samples[1];
    const markup = renderToStaticMarkup(
      createElement(TriadFretboardReference, { initialActivity }),
    );
    expect(markup).toContain(
      "F major First inversion: string 3 fret 2 A3, string 2 fret 1 C4, string 1 fret 1 F4",
    );
    expect(describeReferenceActivity(initialActivity).table?.rows).toEqual([
      ["3", "2", "A3", "3"],
      ["2", "1", "C4", "5"],
      ["1", "1", "F4", "1"],
    ]);
  });

  it("reopens a triplet pulse at its saved tempo, ready for the player to start", () => {
    const initialActivity = samples[2];
    const markup = renderToStaticMarkup(createElement(RhythmGridReference, { initialActivity }));
    expect(markup).toContain("137 BPM");
    expect(markup).toContain("Triplet subdivisions, four quarter-note beats");
    expect(markup).toContain("▶ Play metronome");
    expect(describeReferenceActivity(initialActivity).table?.rows).toEqual([
      ["1 trip let", "2 trip let", "3 trip let", "4 trip let"],
    ]);
  });

  it.each([
    null,
    { kind: "scale_degrees", state: { degree: 0 } },
    { kind: "scale_degrees", state: { degree: "7" } },
    { kind: "triad_reference", state: { voicing: "unknown" } },
    { kind: "rhythm_grid", state: { bpm: 39, subdivision: "quarter" } },
    { kind: "rhythm_grid", state: { bpm: 181, subdivision: "sixteenth" } },
    { kind: "rhythm_grid", state: { bpm: 99.5, subdivision: "quarter" } },
    { kind: "rhythm_grid", state: { bpm: 80, subdivision: "unexpected" } },
  ])("declines malformed or unfamiliar settings (%#)", (input) => {
    expect(parseReferenceActivity(input)).toBeNull();
  });
});
