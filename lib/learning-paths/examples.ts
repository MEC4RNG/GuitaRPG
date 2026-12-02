import { tuningSnapshot, type TabNote, type WorkbookBlockV1 } from "@/lib/workbook/document-v1";
import { frereJacquesOpeningTab } from "@/lib/workbook/frere-jacques";
import { firstMelodyRecording } from "@/lib/workbook/reference-recording";

import { guidedRecordingByStep } from "./recordings";

export type GuidedQuestExample = {
  title: string;
  playingTip: string;
  tab: Extract<WorkbookBlockV1, { type: "guitar_tab" }>;
  recording: { id: string; title: string; src: string; label: string };
};

// Neck-hand shapes in the order the exercises teach them: G, B, high E.
type Shape = readonly [number, number, number];
const c: Shape = [5, 5, 3];
const aMinor: Shape = [5, 5, 5];
const openAMinor: Shape = [2, 1, 0];
const cMinor: Shape = [5, 4, 3];
const firstInversion: Shape = [9, 8, 8];
const openC: Shape = [0, 1, 0];
const f: Shape = [5, 6, 5];
const g: Shape = [4, 3, 3];

function notes(shape: Shape, strings: readonly number[] = [3, 2, 1]): TabNote[] {
  return strings.map((string) => {
    const fret = shape[3 - string]!;
    return fret === 0
      ? { string_number: string, state: "OPEN" }
      : { string_number: string, state: "FRETTED", fret };
  });
}

function pick(shape: Shape, order: readonly number[]) {
  return order.map((string) => notes(shape, [string]));
}

function pickThenChord(shape: Shape) {
  return [...pick(shape, [3, 2, 1]), notes(shape)];
}

function example(
  step: keyof typeof guidedRecordingByStep,
  playingTip: string,
  columns: TabNote[][],
  positionsPerLine: 4 | 8,
): GuidedQuestExample {
  const recording = guidedRecordingByStep[step];
  return {
    title: recording.title,
    playingTip,
    recording,
    tab: {
      id: `${step}-tab`,
      type: "guitar_tab",
      version: 1,
      tuning: tuningSnapshot("standard"),
      positions_per_line: positionsPerLine,
      events: columns.map((notes, ordinal) => ({ id: `column-${ordinal + 1}`, ordinal, notes })),
    },
  };
}

const starterMelody: GuidedQuestExample = {
  title: "Frère Jacques · opening phrase",
  playingTip:
    "Use this melody in E to practice reading a single line of tab. Play one note per beat on the high E string. Read the four columns twice to match the recording, and listen for the return to the open string.",
  recording: firstMelodyRecording,
  tab: frereJacquesOpeningTab(),
};

const examplesByStep: Record<string, GuidedQuestExample[]> = {
  "build-two-triads": [
    example(
      "build-two-triads",
      "At 72 BPM, pick G, B and high E on beats one, two and three. Play all three together on beat four. Repeat with the B string one fret lower and listen for E changing to E-flat.",
      [...pickThenChord(c), ...pickThenChord(cMinor)],
      4,
    ),
    starterMelody,
  ],
  "find-three-inversions": [
    example(
      "find-three-inversions",
      "Each line is one bar at 72 BPM. Pick upward through the strings, then sound the whole shape on beat four. The G string plays C, E and G in successive bars.",
      [c, firstInversion, openC].flatMap(pickThenChord),
      4,
    ),
  ],
  "connect-the-shapes": [
    example(
      "connect-the-shapes",
      "Hold each column for two beats at 72 BPM. In the first three chords, G moves to A and back on high E. In the last three, listen for the same movement on the G string.",
      [c, aMinor, c, openC, openAMinor, openC].map((shape) => notes(shape)),
      8,
    ),
  ],
  "play-one-four-five": [
    example(
      "play-one-four-five",
      "At 72 BPM, play each column on beat one and let it ring as you count two, three, four. Listen for G pulling back toward the last C.",
      [c, f, g, c].map((shape) => notes(shape)),
      4,
    ),
  ],
  "shape-an-accompaniment": [
    example(
      "shape-an-accompaniment",
      "Play one column per beat at 72 BPM. Each group of four is a bar. Follow G string, B, high E, B for C, F and G. Begin the final C on high E to change the ending.",
      [...[c, f, g].flatMap((shape) => pick(shape, [3, 2, 1, 2])), ...pick(c, [1, 2, 3, 2])],
      8,
    ),
  ],
  "arrange-four-bars": [
    example(
      "arrange-four-bars",
      "There are two columns per bar at 72 BPM. Pick the melody on beat one, then add the two lower strings together on beat three. Hum the four top notes, G, A, G and E, and try your own rhythm.",
      [c, f, g, openC].flatMap((shape) => [notes(shape, [1]), notes(shape, [3, 2])]),
      8,
    ),
  ],
};

export function getGuidedQuestExamples(
  pathSlug: string,
  version: number,
  stepSlug: string,
): GuidedQuestExample[] {
  if (pathSlug !== "triad-navigator" || version !== 1 || !Object.hasOwn(examplesByStep, stepSlug)) {
    return [];
  }
  return examplesByStep[stepSlug]!;
}
