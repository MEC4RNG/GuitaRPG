import { describe, expect, it } from "vitest";
import {
  ARPEGGIO_PRESETS,
  ARPEGGIO_SUBDIVISIONS,
  type ArpeggioPreset,
  type ArpeggioSubdivision,
} from "@/lib/codex/v2/arpeggio-sequencer";
import {
  arpeggioPositions,
  arpeggioVoicings,
  expandedPattern,
  buildExpandedBar,
} from "@/lib/codex/v2/expanded-arpeggios";

import { generateTriadVoicings, VOICE_LEADING_PROGRESSIONS } from "@/lib/codex/v2/chord-voicings";
import {
  describeChordBarActivity,
  parseChordBarActivity,
  type ChordBarActivity,
} from "@/lib/workbook/chord-bar-activity";

const bar = {
  kind: "arpeggio_sequencer",
  state: {
    root: "D",
    quality: "minor7",
    tuning: "dadgad",
    mode: "fretboard",
    strings: [6, 5, 4],
    range: "0-12",
    inversion: 0,
    voicingId: null,
    subdivision: "quarter",
    preset: "custom",
    pattern: ["s6-f12", "s5-f5", "rest", "s5-f8"],
    targetStep: 2,
    bpm: 113,
    loop: true,
  },
} satisfies ChordBarActivity;

describe("Workbook chord and bar snapshots", () => {
  it("reconstructs exact pitches, alternate-string unisons and rests on a custom bar", () => {
    const restored = parseChordBarActivity(JSON.parse(JSON.stringify(bar)));
    expect(restored).toEqual(bar);
    expect(describeChordBarActivity(restored!).table?.rows).toEqual([
      ["1", "1", "D3", "6", "12"],
      ["2", "2", "D3", "5", "5"],
      ["3", "3", "Rest", "—", "—"],
      ["4", "4", "F3", "5", "8"],
    ]);
  });
  it("preserves a compact voicing’s bass and distinguishes degree assignments from fixed positions", () => {
    const compact = {
      kind: bar.kind,
      state: {
        ...bar.state,
        root: "C",
        quality: "major",
        tuning: "standard",
        mode: "voicing",
        strings: [3, 2, 1],
        voicingId: "s3-f9:s2-f8:s1-f8",
        inversion: 1,
        preset: "space",
        pattern: ["root", "third", "rest", "fifth"],
      },
    } satisfies ChordBarActivity;
    expect(parseChordBarActivity(compact)).toEqual(compact);
    expect(describeChordBarActivity(compact).table?.rows).toEqual([
      ["1", "1", "C5", "1", "8"],
      ["2", "2", "E4", "3", "9"],
      ["3", "3", "Rest", "—", "—"],
      ["4", "4", "G4", "2", "8"],
    ]);
    expect(
      parseChordBarActivity({ ...compact, state: { ...compact.state, inversion: 2 } }),
    ).toBeNull();
    expect(
      parseChordBarActivity({ ...compact, state: { ...compact.state, preset: "ascending" } }),
    ).toBeNull();
  });
  it("round-trips every preset and subdivision on a four-tone nonadjacent-string voicing", () => {
    const strings = [6, 4, 3, 1];
    const positions = arpeggioPositions("C", "major7", "drop_d", strings, 0, 24);
    const shape = arpeggioVoicings(positions, "major7").find(
      (candidate) => candidate.inversion === 3,
    )!;
    expect(shape).toBeDefined();
    for (const preset of Object.keys(ARPEGGIO_PRESETS) as ArpeggioPreset[]) {
      for (const subdivision of Object.keys(ARPEGGIO_SUBDIVISIONS) as ArpeggioSubdivision[]) {
        const pattern = expandedPattern(subdivision, preset, "major7", shape.positions);
        const activity = {
          kind: bar.kind,
          state: {
            ...bar.state,
            root: "C",
            quality: "major7",
            tuning: "drop_d",
            strings,
            range: "0-24",
            mode: "voicing",
            inversion: shape.inversion,
            voicingId: shape.id,
            preset,
            subdivision,
            pattern,
            targetStep: pattern.length - 1,
          },
        } satisfies ChordBarActivity;
        const restored = parseChordBarActivity(JSON.parse(JSON.stringify(activity)));
        expect(restored).toEqual(activity);
        expect(describeChordBarActivity(restored!).table?.rows.map((row) => row.slice(2))).toEqual(
          buildExpandedBar(shape.positions, subdivision, activity.state.bpm, pattern).events.map(
            (e) => [
              e.note ?? "Rest",
              e.stringNumber === null ? "—" : String(e.stringNumber),
              e.fret === null ? "—" : String(e.fret),
            ],
          ),
        );
      }
    }
  });
  it("validates a selected inversion against its exact tuning and group", () => {
    const inversion = {
      kind: "inversions",
      state: {
        root: "C",
        quality: "minor",
        tuning: "standard",
        group: "1-3",
        inversion: "root",
        voicingId: "C:minor:standard:1-3:5-4-3",
      },
    } satisfies ChordBarActivity;
    expect(parseChordBarActivity(JSON.parse(JSON.stringify(inversion)))).toEqual(inversion);
    expect(describeChordBarActivity(inversion).table?.rows).toEqual([
      ["3", "5", "C4", "root"],
      ["2", "4", "E♭4", "third"],
      ["1", "3", "G4", "fifth"],
    ]);
    expect(
      parseChordBarActivity({ ...inversion, state: { ...inversion.state, tuning: "dadgad" } }),
    ).toBeNull();
  });
  it("preserves independently chosen voicings in the four-chord path", () => {
    const chords = VOICE_LEADING_PROGRESSIONS.g_em_c_d.chords;
    const voices = chords.map((chord) => generateTriadVoicings(chord, "drop_d", "2-4").at(-1)!);
    const path = {
      kind: "voice_leading",
      state: {
        progressionId: "g_em_c_d",
        optimized: true,
        tuning: "drop_d",
        group: "2-4",
        voicingIds: voices.map((v) => v.id),
      },
    } satisfies ChordBarActivity;
    expect(parseChordBarActivity(JSON.parse(JSON.stringify(path)))).toEqual(path);
    expect(describeChordBarActivity(path).table?.rows).toEqual(
      voices.map((v) => [
        `${v.chord.root} ${v.chord.quality}`,
        ...v.frets.map((f, i) => `${v.notes[i]} · fret ${f}`),
      ]),
    );
    expect(
      parseChordBarActivity({
        ...path,
        state: { ...path.state, voicingIds: [...path.state.voicingIds].reverse() },
      }),
    ).toBeNull();
  });
  it.each([
    { pattern: ["s6-f24", "rest", "rest", "rest"] },
    { pattern: ["s1-f0", "rest", "rest", "rest"] },
    { pattern: ["rest", "rest", "rest", "rest"] },
    { pattern: ["s6-f12"] },
    { targetStep: 4 },
    { bpm: 113.5 },
    { strings: [1, 1, 2] },
    { range: "0-999999" },
    { quality: "constructor" },
    { voicingId: "s6-f12" },
  ])("rejects an invalid or unavailable bar without approximating it (%#)", (change) => {
    expect(parseChordBarActivity({ ...bar, state: { ...bar.state, ...change } })).toBeNull();
  });
});
