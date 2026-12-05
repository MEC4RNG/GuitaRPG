import { pitchAt } from "@/lib/codex/v2/fretboard-engine";
import {
  assertMusicalScore,
  assertRecordingAlignment,
  type MusicalScore,
  type RecordingAlignment,
} from "@/lib/music/timing";
import { tuningSnapshot, type TabNote, type WorkbookBlockV1 } from "@/lib/workbook/document-v1";
import { frereJacquesOpeningTab } from "@/lib/workbook/frere-jacques";
import { firstMelodyRecording } from "@/lib/workbook/reference-recording";

import { firstNotesRecordingByPart, guidedRecordingByStep } from "./recordings";

export type GuidedQuestExample = {
  title: string;
  playingTip: string;
  tab: Extract<WorkbookBlockV1, { type: "guitar_tab" }>;
  recording: { id: string; title: string; src: string; label: string };
  score: MusicalScore;
  alignment: RecordingAlignment;
};

const ticksPerQuarter = 480;

type ExampleTiming = {
  bpm: number;
  beatsPerColumn: number;
  repeats?: number;
  recordedQuarterSeconds: number;
  recordingLeadSeconds?: number;
  verifiedRecordingBpm?: number;
};

function timedExample(
  tab: GuidedQuestExample["tab"],
  recording: GuidedQuestExample["recording"],
  playingTip: string,
  {
    bpm,
    beatsPerColumn,
    repeats = 1,
    recordedQuarterSeconds,
    recordingLeadSeconds = 0,
    verifiedRecordingBpm,
  }: ExampleTiming,
): GuidedQuestExample {
  const ticksPerColumn = beatsPerColumn * ticksPerQuarter;
  const occurrenceColumns = Array.from({ length: repeats }, () => tab.events).flat();
  const events = occurrenceColumns.map((column, index) => ({
    id: `${recording.id}-event-${index + 1}`,
    tabEventId: column.id,
    tick: index * ticksPerColumn,
    durationTicks: ticksPerColumn,
    midi: column.notes
      .filter((note) => note.state !== "MUTED")
      .map((note) => pitchAt(tab.tuning.slug, note.string_number, note.fret ?? 0)),
  }));
  const score: MusicalScore = {
    version: 1,
    id: recording.id,
    bpm,
    ticksPerQuarter,
    meter: { beats: 4, unit: 4 },
    durationTicks: events.length * ticksPerColumn,
    tracks: [{ id: "guitar", events }],
  };

  // This grid is pinned to decoded attack timings and the authored rhythm.
  // The file duration includes padding and is never the source of the cue positions.
  const recordedTime = (tick: number) =>
    recordingLeadSeconds + (tick / ticksPerQuarter) * recordedQuarterSeconds;
  const alignment: RecordingAlignment = {
    cues: events.map((event) => ({
      eventId: event.id,
      start: recordedTime(event.tick),
      end: recordedTime(event.tick + event.durationTicks),
    })),
    bounds: { start: 0, end: recordedTime(score.durationTicks) },
    verifiedBpm: verifiedRecordingBpm,
  };
  assertMusicalScore(score);
  assertRecordingAlignment(score, alignment);
  return { title: recording.title, playingTip, recording, tab, score, alignment };
}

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
  beatsPerColumn = 1,
): GuidedQuestExample {
  return timedExample(
    exampleTab(`${step}-tab`, columns, positionsPerLine),
    guidedRecordingByStep[step],
    playingTip,
    {
      bpm: 72,
      beatsPerColumn,
      recordedQuarterSeconds: 60 / 72,
      recordingLeadSeconds: 0.057,
      verifiedRecordingBpm: 72,
    },
  );
}

function exampleTab(
  id: string,
  columns: TabNote[][],
  positionsPerLine: 4 | 8,
): GuidedQuestExample["tab"] {
  return {
    id,
    type: "guitar_tab",
    version: 1,
    tuning: tuningSnapshot("standard"),
    positions_per_line: positionsPerLine,
    events: columns.map((notes, ordinal) => ({ id: `column-${ordinal + 1}`, ordinal, notes })),
  };
}

const starterMelody = timedExample(
  frereJacquesOpeningTab(),
  firstMelodyRecording,
  "Use this melody in E to practice reading a single line of tab. Play one note per beat on the high E string. Read the four columns twice to match the recording, and listen for the return to the open string.",
  { bpm: 86, beatsPerColumn: 1, repeats: 2, recordedQuarterSeconds: 0.7 },
);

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
      2,
    ),
  ],
  "play-one-four-five": [
    example(
      "play-one-four-five",
      "At 72 BPM, play each column on beat one and let it ring as you count two, three, four. Listen for G pulling back toward the last C.",
      [c, f, g, c].map((shape) => notes(shape)),
      4,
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
      2,
    ),
  ],
};

function firstNotesExample(
  part: keyof typeof firstNotesRecordingByPart,
  frets: number[],
  playingTip: string,
  bpm: number,
  recordedQuarterSeconds: number,
): GuidedQuestExample {
  const recording = firstNotesRecordingByPart[part];
  const columns = frets.map((fret): TabNote[] => [
    fret === 0 ? { string_number: 1, state: "OPEN" } : { string_number: 1, state: "FRETTED", fret },
  ]);
  return timedExample(exampleTab(`${recording.id}-tab`, columns, 4), recording, playingTip, {
    bpm,
    beatsPerColumn: 1,
    recordedQuarterSeconds,
  });
}

const openNotes = firstNotesExample(
  "open",
  [0, 0],
  "Pluck the thinnest string twice and let it ring.",
  48,
  1.25,
);
const frettedNotes = firstNotesExample(
  "fret",
  [0, 2, 0, 2],
  "Read along on the top line. Alternate the open high E and fret 2.",
  71,
  0.85,
);

const firstNotesLessons = { open: openNotes, fret: frettedNotes, melody: starterMelody };

export function getFirstNotesLessonExample(
  part: keyof typeof firstNotesLessons,
): GuidedQuestExample {
  return firstNotesLessons[part];
}

const examplesByPath: Record<string, Record<number, Record<string, GuidedQuestExample[]>>> = {
  "triad-navigator": { 1: examplesByStep },
  "first-notes": {
    1: {
      "your-first-clean-notes": [
        openNotes,
        frettedNotes,
        {
          ...starterMelody,
          playingTip:
            "The third note is fret 4. Pause after listening and try that note by itself.",
        },
      ],
      "find-a-steady-pulse": [frettedNotes],
      "play-frere-jacques": [starterMelody],
      "make-the-phrase-your-own": [
        {
          ...starterMelody,
          playingTip:
            "Play the original first. On the next pass, leave the first three notes in place and end on fret 2 or fret 4.",
        },
      ],
    },
  },
};

export function getGuidedQuestExamples(
  pathSlug: string,
  version: number,
  stepSlug: string,
): GuidedQuestExample[] {
  if (!Object.hasOwn(examplesByPath, pathSlug)) return [];
  const steps = examplesByPath[pathSlug]?.[version];
  return steps && Object.hasOwn(steps, stepSlug) ? steps[stepSlug]! : [];
}
