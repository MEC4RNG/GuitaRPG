import {
  CHROMATIC_ROOTS,
  INTERVALS,
  SCALE_PATTERNS,
  TUNINGS,
  formatSoundingPitch,
  intervalTarget,
  positionsForTuning,
  rootForPitchClass,
  rootPitchClass,
  scaleDegrees,
  type FretboardInterval,
  type FretboardPosition,
  type FretboardRoot,
  type FretboardScale,
  type FretboardTuning,
} from "@/lib/codex/v2/fretboard-engine";
import type { ActivityDescription } from "./activity-description";

type Board = { root: FretboardRoot; tuning: FretboardTuning };
export type FretboardActivity =
  | { kind: "note_location"; state: Board & { inspectedId: string | null } }
  | {
      kind: "scale_mapping";
      state: Board & {
        scale: FretboardScale;
        selectedDegree: number | null;
        inspectedId: string | null;
      };
    }
  | {
      kind: "interval_recognition";
      state: Board & {
        interval: FretboardInterval;
        anchorId: string;
        destinationId: string | null;
      };
    };

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function knownKey<T extends string>(options: Record<T, unknown>, value: unknown): value is T {
  return typeof value === "string" && Object.hasOwn(options, value);
}

export function parseFretboardActivity(input: unknown): FretboardActivity | null {
  if (!record(input) || !record(input.state)) return null;
  const { kind, state } = input;
  if (kind !== "note_location" && kind !== "scale_mapping" && kind !== "interval_recognition")
    return null;
  const root = CHROMATIC_ROOTS.find((item) => item === state.root);
  const tuning = state.tuning;
  if (!root || !knownKey(TUNINGS, tuning)) return null;

  const positions = positionsForTuning(tuning);
  if (kind === "interval_recognition") {
    const interval = INTERVALS.find((item) => item.id === state.interval);
    const anchor = positions.find((pos) => pos.id === state.anchorId);
    if (!interval || !anchor || anchor.pitchClass !== rootPitchClass(root)) return null;
    const destination = positions.find((pos) => pos.id === state.destinationId);
    if (state.destinationId !== null && destination?.midi !== anchor.midi + interval.semitones)
      return null;
    return {
      kind,
      state: {
        root,
        tuning,
        interval: interval.id,
        anchorId: anchor.id,
        destinationId: destination?.id ?? null,
      },
    };
  }

  const inspected = positions.find((pos) => pos.id === state.inspectedId);
  if (state.inspectedId !== null && !inspected) return null;
  const inspectedId = inspected?.id ?? null;
  if (kind === "note_location") {
    if (inspected && inspected.pitchClass !== rootPitchClass(root)) return null;
    return { kind, state: { root, tuning, inspectedId } };
  }
  const { scale, selectedDegree } = state;
  if (!knownKey(SCALE_PATTERNS, scale)) return null;
  if (
    selectedDegree !== null &&
    (typeof selectedDegree !== "number" ||
      !Number.isInteger(selectedDegree) ||
      selectedDegree < 1 ||
      selectedDegree > 7)
  )
    return null;
  if (inspected) {
    const degree = scaleDegrees(root, scale).find(
      (item) => item.pitchClass === inspected.pitchClass,
    );
    if ((degree?.degree ?? null) !== selectedDegree) return null;
  }
  return { kind, state: { root, tuning, scale, selectedDegree, inspectedId } };
}

function physicalNote(pos: FretboardPosition, name: string) {
  return `${formatSoundingPitch(pos.midi, name)} on string ${pos.stringNumber}, ${pos.fret === 0 ? "open" : `fret ${pos.fret}`}`;
}

export function describeFretboardActivity(activity: FretboardActivity): ActivityDescription {
  const { root, tuning } = activity.state;
  const positions = positionsForTuning(tuning);
  const details = [`Tuning · ${TUNINGS[tuning].title}`];
  if (activity.kind === "interval_recognition") {
    const { interval, anchorId, destinationId } = activity.state;
    const target = intervalTarget(root, interval);
    const anchor = positions.find((pos) => pos.id === anchorId)!;
    const destinations = positions.filter((pos) => pos.midi === anchor.midi + target.semitones);
    const selected = destinations.find((pos) => pos.id === destinationId);
    details.push(`Reference · ${physicalNote(anchor, root)}`);
    details.push(
      `Ascending ${target.label.toLowerCase()} · ${formatSoundingPitch(anchor.midi + target.semitones, target.targetName)}`,
    );
    if (selected)
      details.push(`Selected destination · ${physicalNote(selected, target.targetName)}`);
    if (!destinations.length) details.push("The higher note falls outside frets 0–12.");
    return {
      noun: "interval exercise",
      title: `${root} · ${target.label}`,
      details,
      table: {
        caption: "Interval positions",
        columns: ["Role", "String", "Fret", "Sounding pitch"],
        rows: [
          [
            "Reference",
            String(anchor.stringNumber),
            String(anchor.fret),
            formatSoundingPitch(anchor.midi, root),
          ],
          ...destinations.map((pos) => [
            pos.id === destinationId ? "Selected destination" : "Destination",
            String(pos.stringNumber),
            String(pos.fret),
            formatSoundingPitch(pos.midi, target.targetName),
          ]),
        ],
      },
    };
  }

  const scale = activity.kind === "scale_mapping" ? scaleDegrees(root, activity.state.scale) : null;
  const noun = scale ? "scale map" : "note map";
  const title =
    activity.kind === "scale_mapping"
      ? `${root} ${SCALE_PATTERNS[activity.state.scale].name.toLowerCase()} scale map`
      : `${root} note map`;
  const inspected = positions.find((pos) => pos.id === activity.state.inspectedId);
  if (scale && activity.kind === "scale_mapping") {
    details.push(
      `Scale degrees · ${scale.map((item) => `${item.degree} ${item.name}`).join(" · ")}`,
    );
    const selected = scale.find((item) => item.degree === activity.state.selectedDegree);
    if (selected) details.push(`Selected degree · ${selected.degree} (${selected.name})`);
    if (inspected && !selected) details.push("The inspected note is outside the scale.");
  }
  if (inspected) {
    const spelling =
      scale?.find((item) => item.pitchClass === inspected.pitchClass)?.name ??
      rootForPitchClass(inspected.pitchClass);
    details.push(`Inspected note · ${physicalNote(inspected, spelling)}`);
  }
  return {
    noun,
    title,
    details,
    table: {
      caption: `${title} · frets 0–12`,
      columns: ["String", scale ? "Fret, note and degree" : "Fret and note"],
      rows: [1, 2, 3, 4, 5, 6].map((stringNumber) => {
        const stringPositions = positions.filter((pos) => pos.stringNumber === stringNumber);
        const notes = stringPositions.flatMap((pos) => {
          const degree = scale?.find((item) => item.pitchClass === pos.pitchClass);
          if (scale ? !degree : pos.pitchClass !== rootPitchClass(root)) return [];
          const pitch = formatSoundingPitch(pos.midi, degree?.name ?? root);
          return [
            `${pos.fret === 0 ? "Open" : pos.fret} ${pitch}${degree ? ` (${degree.degree})` : ""}`,
          ];
        });
        return [String(stringNumber), notes.join(" · ")];
      }),
    },
  };
}
