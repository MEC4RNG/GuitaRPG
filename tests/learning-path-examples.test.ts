import { statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FIRST_NOTES, TRIAD_NAVIGATOR } from "@/lib/learning-paths/catalog";
import { getGuidedQuestExamples } from "@/lib/learning-paths/examples";
import { guidedRecordings } from "@/lib/learning-paths/recordings";
import { parseWorkbookDocument } from "@/lib/workbook/document-v1";
import { frereJacquesOpeningTab, starterWorkbook } from "@/lib/workbook/frere-jacques";
import { firstMelodyRecording, readReferenceRecording } from "@/lib/workbook/reference-recording";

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

describe("authored First Notes examples", () => {
  const references = {
    "first-notes-open-string": [0, 0],
    "first-notes-second-fret": [0, 2, 0, 2],
    "frere-jacques-opening": [0, 2, 4, 0],
  };

  it.each(FIRST_NOTES.steps)("reuses playable audio and matching high E tab for $slug", (step) => {
    const examples = getGuidedQuestExamples(FIRST_NOTES.slug, FIRST_NOTES.version, step.slug);
    expect(examples.length).toBeGreaterThan(0);
    for (const { recording, tab } of examples) {
      expect(statSync(join("public", recording.src)).size).toBeGreaterThan(1000);
      expect(
        readReferenceRecording({
          type: "reference_recording",
          version: 1,
          recording: recording.id,
        }),
      ).toBe(recording);
      expect(
        parseWorkbookDocument({
          type: "GUITARPG_WORKBOOK_DOCUMENT_V1",
          schema_version: 1,
          blocks: [tab],
        }).blocks[0],
      ).toEqual(tab);
      expect(tab.tuning).toEqual(frereJacquesOpeningTab().tuning);
      expect(
        tab.events.every(({ notes }) => notes.length === 1 && notes[0]?.string_number === 1),
      ).toBe(true);
      expect(tab.events.map(({ notes }) => notes[0]?.fret ?? 0)).toEqual(
        references[recording.id as keyof typeof references],
      );
    }
  });

  it("keeps the original Workbook interpretation for the melody and rejects unknown versions", () => {
    expect(getGuidedQuestExamples("first-notes", 1, "play-frere-jacques")[0]?.tab).toEqual(
      frereJacquesOpeningTab(),
    );
    expect(getGuidedQuestExamples("first-notes", 2, "play-frere-jacques")).toEqual([]);
    expect(getGuidedQuestExamples("first-notes", 1, "toString")).toEqual([]);
    expect(getGuidedQuestExamples("toString", 1, "play-frere-jacques")).toEqual([]);
  });
});
