import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TRIAD_NAVIGATOR } from "@/lib/learning-paths/catalog";
import { getFirstNotesLessonExample, getGuidedQuestExamples } from "@/lib/learning-paths/examples";
import {
  assertMusicalScore,
  assertRecordingAlignment,
  eventAtTick,
  measureTicks,
  scoreEvents,
  type MusicalScore,
} from "@/lib/music/timing";

const score: MusicalScore = {
  version: 1,
  id: "triplet-meter-study",
  bpm: 84,
  ticksPerQuarter: 480,
  meter: { beats: 6, unit: 8 },
  durationTicks: 1440,
  tracks: [
    {
      id: "lead",
      events: [
        { id: "pick", tabEventId: "1", tick: 0, durationTicks: 360, midi: [64] },
        { id: "rest", tabEventId: "2", tick: 360, durationTicks: 120, midi: [] },
        {
          id: "harmony",
          tabEventId: "3",
          tick: 480,
          durationTicks: 960,
          midi: [60, 64, 67],
          articulation: "let-ring",
        },
      ],
    },
    {
      id: "bass",
      events: [
        { id: "bass-pick", tabEventId: "bass-1", tick: 480, durationTicks: 240, midi: [48] },
      ],
    },
  ],
};

describe("musical timing V1", () => {
  it("uses integer measure placement, explicit rests and half-open events", () => {
    expect(() => assertMusicalScore(score)).not.toThrow();
    expect(measureTicks(score)).toBe(1440);
    const events = scoreEvents(score);
    expect(events.map((event) => event.id)).toEqual(["pick", "rest", "harmony", "bass-pick"]);
    expect(eventAtTick(events, -1)).toBeUndefined();
    expect(eventAtTick(events, 359.9)?.midi).toEqual([64]);
    expect(eventAtTick(events, 360)?.midi).toEqual([]);
    expect(eventAtTick(events, 500)?.midi).toEqual([48]);
    expect(eventAtTick(events, 720)?.midi).toEqual([60, 64, 67]);
    expect(eventAtTick(events, 1439)?.articulation).toBe("let-ring");
    expect(eventAtTick(events, 1440)).toBeUndefined();
  });

  it("rejects invalid time, duplicate occurrence IDs and invalid pitches", () => {
    const first = score.tracks[0].events[0];
    const next = score.tracks[0].events[1];
    for (const event of [
      { ...next, id: first.id },
      { ...next, tick: 359 },
      { ...next, tick: 360.5 },
      { ...next, durationTicks: 0 },
      { ...next, durationTicks: 1100 },
      { ...next, midi: [128] },
      { ...next, midi: [60.5] },
      { ...next, tabEventId: "" },
    ]) {
      expect(() =>
        assertMusicalScore({ ...score, tracks: [{ id: "guitar", events: [first, event] }] }),
      ).toThrow("Invalid musical event");
    }
  });

  it("rejects unrecognized or non-finite media cues", () => {
    const bounds = { start: 0, end: 2 };
    for (const cue of [
      { eventId: "not-a-score-event", start: 0.1, end: 1.2 },
      { eventId: "pick", start: Number.NaN, end: 1.2 },
      { eventId: "pick", start: -0.1, end: 1.2 },
      { eventId: "pick", start: 1.2, end: 1.1 },
      { eventId: "pick", start: 1.2, end: 2.1 },
    ]) {
      expect(() => assertRecordingAlignment(score, { bounds, cues: [cue] })).toThrow(
        "Invalid recording cue",
      );
    }
  });
});

describe("guided timing and original asset alignment", () => {
  it("times both occurrences of the melody without changing its four saved tab columns", () => {
    const { score, alignment, tab } = getFirstNotesLessonExample("melody");
    const events = scoreEvents(score);
    const columns = tab.events.map((event) => event.id);
    expect(events.map((event) => event.tabEventId)).toEqual([...columns, ...columns]);
    expect(new Set(events.map((event) => event.id)).size).toBe(8);
    expect(events.map((event) => event.midi[0])).toEqual([64, 66, 68, 64, 64, 66, 68, 64]);
    expect(alignment.cues.map((cue) => Number(cue.start.toFixed(2)))).toEqual([
      0, 0.7, 1.4, 2.1, 2.8, 3.5, 4.2, 4.9,
    ]);
    expect(score.durationTicks).toBe(measureTicks(score) * 2);
    expect(alignment.verifiedBpm).toBeUndefined();
  });

  it("preserves the baseline media bytes and verifies every audible event has one bounded cue", () => {
    // Byte-level pinning keeps a media replacement from accidentally inheriting these measured cues.
    const assetHashes = {
      "/audio/first-notes/open.mp3":
        "559e4b3d7adfd75d7fb59b74ff68ecbfd078029f02053cbf8ab4fe6dd64baf54",
      "/audio/first-notes/fret.mp3":
        "cb5279ff792515314c4ede0914be5202fe2344a93335ce7e26f575c0b35d59b6",
      "/audio/first-notes/melody.mp3":
        "3238ad3761bcd9467e9ff833f6fba09dee99c744890f07df8bdc73f0c617f3eb",
      "/audio/triad-navigator/build-two-triads.mp3":
        "8c2a42b756a560e894f11c3bb3fba1ed0e9d9e6a9a58e466152477dbaef2d7e1",
      "/audio/triad-navigator/find-three-inversions.mp3":
        "4503464655c3d9ef42cd7ab3757927d5b391fd3629c3b4d058b46c6ac73c533e",
      "/audio/triad-navigator/connect-the-shapes.mp3":
        "35a5fcbbace659caa8ef8fc9dbd86b567683ae2f1bdaf6fcea82d7c42d80edae",
      "/audio/triad-navigator/play-one-four-five.mp3":
        "3a63a801489b24f3044f2edf55789e435ba77226f09be26db2c983b89c3c3e5d",
      "/audio/triad-navigator/shape-an-accompaniment.mp3":
        "1681329660850264b3c4f8c4ddd796e650fc680a551e20f8a0bdeaafdd8e2ca1",
      "/audio/triad-navigator/arrange-four-bars.mp3":
        "d984405ef689513021c6c47b29436deeca5f85ecfb5ce627b152d945244399ff",
    };
    const firstNotes = (["open", "fret", "melody"] as const).map(getFirstNotesLessonExample);
    const { slug, version, steps } = TRIAD_NAVIGATOR;
    const triadExamples = steps.map((step) => getGuidedQuestExamples(slug, version, step.slug)[0]);
    const examples = [...firstNotes, ...triadExamples];
    expect(examples.map(({ recording }) => recording.src).sort()).toEqual(
      Object.keys(assetHashes).sort(),
    );
    for (const { score, alignment, recording } of examples) {
      const digest = createHash("sha256")
        .update(readFileSync(join("public", recording.src)))
        .digest("hex");
      expect(digest).toBe(assetHashes[recording.src as keyof typeof assetHashes]);
      expect(() => assertRecordingAlignment(score, alignment)).not.toThrow();
      expect(alignment.cues.map((cue) => cue.eventId)).toEqual(
        scoreEvents(score).map(({ id }) => id),
      );
    }
    expect(
      triadExamples.map(
        ({ score }) => score.tracks[0].events[0].durationTicks / score.ticksPerQuarter,
      ),
    ).toEqual([1, 1, 2, 4, 1, 2]);
    for (const { alignment } of triadExamples) {
      expect(alignment.cues[0]?.start).toBeCloseTo(0.057, 5);
      expect(alignment.verifiedBpm).toBe(72);
    }
    const allEvents = examples.flatMap(({ score }) => scoreEvents(score));
    expect(allEvents).toHaveLength(68);
    expect(allEvents.flatMap(({ midi }) => midi)).toHaveLength(102);
  });
});
