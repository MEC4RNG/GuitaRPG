import {
  ARPEGGIO_PRESETS,
  ARPEGGIO_SUBDIVISIONS,
  stepCountForSubdivision,
  type ArpeggioPreset,
  type ArpeggioSubdivision,
} from "@/lib/codex/v2/arpeggio-sequencer";
import {
  chordLabel,
  generateTriadVoicings,
  totalVoiceMotion,
  TRIAD_INVERSION_LABELS,
  TRIAD_STRING_GROUPS,
  VOICE_LEADING_PROGRESSIONS,
  type NamedTriad,
  type ProgressionId,
  type TriadInversion,
  type TriadStringGroup,
  type TriadVoicing,
} from "@/lib/codex/v2/chord-voicings";
import {
  ARPEGGIO_CHORDS,
  arpeggioPositions,
  arpeggioVoicings,
  buildExpandedBar,
  expandedPattern,
  resolveArpeggioStep,
  type ArpeggioQuality,
} from "@/lib/codex/v2/expanded-arpeggios";
import {
  CHROMATIC_ROOTS,
  TUNINGS,
  type FretboardRoot,
  type FretboardTuning,
} from "@/lib/codex/v2/fretboard-engine";
import type { ActivityDescription } from "./activity-description";

export const ARPEGGIO_FRET_RANGES = [
  "0-12",
  "0-5",
  "5-9",
  "9-15",
  "12-17",
  "12-24",
  "0-24",
] as const;
type FretRange = (typeof ARPEGGIO_FRET_RANGES)[number];
type ChordSettings = { tuning: FretboardTuning; group: TriadStringGroup };
type InversionState = ChordSettings & NamedTriad & { inversion: TriadInversion; voicingId: string };
type ProgressionState = ChordSettings & {
  progressionId: ProgressionId;
  optimized: boolean;
  voicingIds: string[];
};
type BarState = {
  root: FretboardRoot;
  quality: ArpeggioQuality;
  tuning: FretboardTuning;
  mode: "voicing" | "fretboard";
  strings: number[];
  range: FretRange;
  inversion: number;
  voicingId: string | null;
  subdivision: ArpeggioSubdivision;
  preset: ArpeggioPreset | "custom";
  pattern: string[];
  targetStep: number;
  bpm: number;
  loop: boolean;
};

export type ChordBarActivity =
  | { kind: "inversions"; state: InversionState }
  | { kind: "voice_leading"; state: ProgressionState }
  | { kind: "arpeggio_sequencer"; state: BarState };

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function key<T extends object>(object: T, value: unknown): value is Extract<keyof T, string> {
  return typeof value === "string" && Object.hasOwn(object, value);
}
function member<T extends string>(options: readonly T[], value: unknown): value is T {
  return typeof value === "string" && options.some((option) => option === value);
}
function integer(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}
function stringsOfLength(value: unknown, length: number): value is string[] {
  return (
    Array.isArray(value) &&
    value.length === length &&
    Array.from(value).every((s) => typeof s === "string" && s.length <= 80)
  );
}

function findVoicing(chord: NamedTriad, settings: ChordSettings, id: string) {
  return generateTriadVoicings(chord, settings.tuning, settings.group).find((v) => v.id === id);
}

function barSource(state: BarState) {
  const [min, max] = state.range.split("-").map(Number);
  const positions = arpeggioPositions(
    state.root,
    state.quality,
    state.tuning,
    state.strings,
    min,
    max,
  );
  if (state.mode === "fretboard") return state.voicingId === null ? positions : [];
  if (!state.voicingId) return [];
  const ids = state.voicingId.split(":");
  if (ids.length !== ARPEGGIO_CHORDS[state.quality].tones.length) return [];
  const shape = arpeggioVoicings(
    positions.filter((p) => ids.includes(p.id)),
    state.quality,
  ).find((v) => v.id === state.voicingId && v.inversion === state.inversion);
  return shape?.positions ?? [];
}

function parseBar(raw: Record<string, unknown>): BarState | null {
  const {
    root,
    quality,
    tuning,
    mode,
    strings,
    range,
    inversion,
    voicingId,
    subdivision,
    preset,
    pattern,
    targetStep,
    bpm,
    loop,
  } = raw;
  if (
    !member(CHROMATIC_ROOTS, root) ||
    !key(ARPEGGIO_CHORDS, quality) ||
    !key(TUNINGS, tuning) ||
    (mode !== "voicing" && mode !== "fretboard") ||
    !Array.isArray(strings) ||
    strings.length < 1 ||
    strings.length > 6 ||
    !Array.from(strings).every((s) => integer(s, 1, 6)) ||
    new Set(strings).size !== strings.length ||
    !member(ARPEGGIO_FRET_RANGES, range) ||
    !integer(inversion, 0, 3) ||
    !(voicingId === null || (typeof voicingId === "string" && voicingId.length <= 40)) ||
    !key(ARPEGGIO_SUBDIVISIONS, subdivision) ||
    !(preset === "custom" || key(ARPEGGIO_PRESETS, preset)) ||
    !stringsOfLength(pattern, stepCountForSubdivision(subdivision)) ||
    !integer(targetStep, 0, pattern.length - 1) ||
    !integer(bpm, 40, 200) ||
    typeof loop !== "boolean"
  )
    return null;
  const state = {
    root,
    quality,
    tuning,
    mode,
    strings: [...strings],
    range,
    inversion,
    voicingId,
    subdivision,
    preset,
    pattern: [...pattern],
    targetStep,
    bpm,
    loop,
  } satisfies BarState;
  const source = barSource(state);
  if (
    !source.length ||
    !pattern.some((step) => step !== "rest") ||
    !pattern.every((step) => step === "rest" || resolveArpeggioStep(source, step))
  )
    return null;
  if (
    preset !== "custom" &&
    expandedPattern(subdivision, preset, quality, source).some((step, i) => step !== pattern[i])
  )
    return null;
  return state;
}

export function parseChordBarActivity(input: unknown): ChordBarActivity | null {
  if (!record(input) || !record(input.state)) return null;
  if (input.kind === "arpeggio_sequencer") {
    const state = parseBar(input.state);
    return state ? { kind: input.kind, state } : null;
  }
  const { tuning, group } = input.state;
  if (!key(TUNINGS, tuning) || !key(TRIAD_STRING_GROUPS, group)) return null;
  if (input.kind === "inversions") {
    const { root, quality, inversion, voicingId } = input.state;
    if (
      !member(CHROMATIC_ROOTS, root) ||
      (quality !== "major" && quality !== "minor") ||
      !key(TRIAD_INVERSION_LABELS, inversion) ||
      typeof voicingId !== "string" ||
      voicingId.length > 80
    )
      return null;
    const state = { root, quality, tuning, group, inversion, voicingId } satisfies InversionState;
    return findVoicing(state, state, voicingId)?.inversion === inversion
      ? { kind: input.kind, state }
      : null;
  }
  if (input.kind === "voice_leading") {
    const { progressionId, optimized, voicingIds } = input.state;
    if (!key(VOICE_LEADING_PROGRESSIONS, progressionId) || typeof optimized !== "boolean")
      return null;
    const chords = VOICE_LEADING_PROGRESSIONS[progressionId].chords;
    if (
      !stringsOfLength(voicingIds, chords.length) ||
      !chords.every((chord, i) => findVoicing(chord, { tuning, group }, voicingIds[i]))
    )
      return null;
    return {
      kind: input.kind,
      state: { tuning, group, progressionId, optimized, voicingIds: [...voicingIds] },
    };
  }
  return null;
}

export function describeChordBarActivity(activity: ChordBarActivity): ActivityDescription {
  if (activity.kind === "arpeggio_sequencer") {
    const state = activity.state;
    const events = buildExpandedBar(
      barSource(state),
      state.subdivision,
      state.bpm,
      state.pattern,
    ).events;
    return {
      noun: "arpeggio pattern",
      title: `${state.root}${ARPEGGIO_CHORDS[state.quality].suffix} arpeggio pattern`,
      details: [
        `${TUNINGS[state.tuning].title} · ${ARPEGGIO_SUBDIVISIONS[state.subdivision].label} · ${state.bpm} BPM · ${state.loop ? "Loop on" : "Loop off"}`,
        `${state.mode === "voicing" ? "Compact voicing" : "Fretboard"} · Strings ${state.strings.join("–")} · Frets ${state.range}`,
      ],
      table: {
        caption: "One bar in 4/4",
        columns: ["Step", "Count", "Note", "String", "Fret"],
        rows: events.map((e) => [
          String(e.index + 1),
          e.count,
          e.note ?? "Rest",
          e.stringNumber === null ? "—" : String(e.stringNumber),
          e.fret === null ? "—" : String(e.fret),
        ]),
      },
    };
  }
  const settings = activity.state;
  const strings = TRIAD_STRING_GROUPS[settings.group];
  const setup = `${TUNINGS[settings.tuning].title} · Strings ${strings.join("–")}`;
  if (activity.kind === "inversions") {
    const state = activity.state;
    const voice = findVoicing(state, state, state.voicingId)!;
    return {
      noun: "chord voicing",
      title: `${chordLabel(state)} · ${TRIAD_INVERSION_LABELS[state.inversion]}`,
      details: [setup],
      table: {
        caption: "Chord voicing",
        columns: ["String", "Fret", "Note", "Chord tone"],
        rows: strings.map((s, i) => [
          String(s),
          String(voice.frets[i]),
          voice.notes[i],
          voice.tones[i],
        ]),
      },
    };
  }
  const state = activity.state;
  const progression = VOICE_LEADING_PROGRESSIONS[state.progressionId];
  const voices: TriadVoicing[] = progression.chords.map((chord, i) =>
    findVoicing(chord, state, state.voicingIds[i])!,
  );
  return {
    noun: "voice-leading progression",
    title: progression.title,
    details: [setup, `Total voice movement: ${totalVoiceMotion(voices)} semitones`],
    table: {
      caption: "Voicings in playing order",
      columns: ["Chord", ...strings.map((s) => `String ${s}`)],
      rows: voices.map((v) => [
        chordLabel(v.chord),
        ...v.frets.map((f, i) => `${v.notes[i]} · fret ${f}`),
      ]),
    },
  };
}
