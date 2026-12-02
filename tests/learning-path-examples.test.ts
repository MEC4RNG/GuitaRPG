import { statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TRIAD_NAVIGATOR } from "@/lib/learning-paths/catalog";
import { getGuidedQuestExamples } from "@/lib/learning-paths/examples";
import { guidedRecordings } from "@/lib/learning-paths/recordings";
import { parseWorkbookDocument } from "@/lib/workbook/document-v1";
import { starterWorkbook } from "@/lib/workbook/frere-jacques";
import { firstMelodyRecording } from "@/lib/workbook/reference-recording";

const { slug, version, steps } = TRIAD_NAVIGATOR;

// The pitches actually sounded, in octaves, from low string to high string.
// This catches swapped tab lines and frets that produce the wrong chord quality.
const soundingColumns: Record<string, string[]> = {
  "build-two-triads": ["C4", "E4", "G4", "C4 E4 G4", "C4", "Eb4", "G4", "C4 Eb4 G4"],
  "find-three-inversions": [
    "C4",
    "E4",
    "G4",
    "C4 E4 G4",
    "E4",
    "G4",
    "C5",
    "E4 G4 C5",
    "G3",
    "C4",
    "E4",
    "G3 C4 E4",
  ],
  "connect-the-shapes": ["C4 E4 G4", "C4 E4 A4", "C4 E4 G4", "G3 C4 E4", "A3 C4 E4", "G3 C4 E4"],
  "play-one-four-five": ["C4 E4 G4", "C4 F4 A4", "B3 D4 G4", "C4 E4 G4"],
  "shape-an-accompaniment": [
    "C4",
    "E4",
    "G4",
    "E4",
    "C4",
    "F4",
    "A4",
    "F4",
    "B3",
    "D4",
    "G4",
    "D4",
    "G4",
    "E4",
    "C4",
    "E4",
  ],
  "arrange-four-bars": ["G4", "C4 E4", "A4", "C4 F4", "G4", "B3 D4", "E4", "G3 C4"],
};

describe("authored Triad Navigator examples", () => {
  it.each(steps)("pairs the $title exercise with playable media and the matching tab", (step) => {
    const [example] = getGuidedQuestExamples(slug, version, step.slug);
    expect(example).toBeDefined();
    const { recording, tab } = example!;
    expect(guidedRecordings).toContain(recording);
    expect(statSync(join("public", recording.src)).size).toBeGreaterThan(1000);
    expect(
      parseWorkbookDocument({
        type: "GUITARPG_WORKBOOK_DOCUMENT_V1",
        schema_version: 1,
        blocks: [tab],
      }).blocks[0],
    ).toEqual(tab);

    const openNotes = [0, 64, 59, 55, 50, 45, 40];
    const names = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
    expect(
      tab.events.map((column) =>
        column.notes
          .map((note) => {
            const midi = openNotes[note.string_number]! + (note.fret ?? 0);
            return names[midi % 12] + String(Math.floor(midi / 12) - 1);
          })
          .join(" "),
      ),
    ).toEqual(soundingColumns[step.slug]);
  });

  it("reuses the existing Frère Jacques tab and recording on the first step", () => {
    const supplemental = getGuidedQuestExamples(slug, version, steps[0]!.slug)[1];
    expect(supplemental?.recording).toBe(firstMelodyRecording);
    expect(supplemental?.tab).toEqual(
      starterWorkbook.pages[0]!.document.blocks.find((block) => block.type === "guitar_tab"),
    );
    for (const step of steps.slice(1))
      expect(getGuidedQuestExamples(slug, version, step.slug)).toHaveLength(1);
  });

  it("looks up only authored examples for this exact curriculum version", () => {
    expect(getGuidedQuestExamples("another-path", version, steps[0]!.slug)).toEqual([]);
    expect(getGuidedQuestExamples(slug, version + 1, steps[0]!.slug)).toEqual([]);
    expect(getGuidedQuestExamples(slug, version, "toString")).toEqual([]);
    expect(new Set(guidedRecordings.map((recording) => recording.id)).size).toBe(6);
  });
});
