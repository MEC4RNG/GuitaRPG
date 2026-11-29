import {
  referenceScaleDegrees,
  referenceSubdivisions,
  referenceTriadVoicings,
} from "../codex/v2/compact-references";
import type { ActivityDescription } from "./activity-description";

export type ReferenceActivity =
  | { kind: "scale_degrees"; state: { degree: (typeof referenceScaleDegrees)[number]["degree"] } }
  | { kind: "triad_reference"; state: { voicing: (typeof referenceTriadVoicings)[number]["id"] } }
  | {
      kind: "rhythm_grid";
      state: { bpm: number; subdivision: (typeof referenceSubdivisions)[number]["id"] };
    };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function parseReferenceActivity(input: unknown): ReferenceActivity | null {
  if (!isRecord(input) || !isRecord(input.state)) return null;
  const { kind, state } = input;
  switch (kind) {
    case "scale_degrees": {
      const degree = referenceScaleDegrees.find((item) => item.degree === state.degree);
      return degree ? { kind, state: { degree: degree.degree } } : null;
    }
    case "triad_reference": {
      const voicing = referenceTriadVoicings.find((item) => item.id === state.voicing);
      return voicing ? { kind, state: { voicing: voicing.id } } : null;
    }
    case "rhythm_grid": {
      const { bpm } = state;
      const division = referenceSubdivisions.find((item) => item.id === state.subdivision);
      if (typeof bpm !== "number" || !Number.isInteger(bpm) || bpm < 40 || bpm > 180 || !division)
        return null;
      return { kind, state: { bpm, subdivision: division.id } };
    }
    default:
      return null;
  }
}

export function describeReferenceActivity(activity: ReferenceActivity): ActivityDescription {
  switch (activity.kind) {
    case "scale_degrees": {
      const note = referenceScaleDegrees[activity.state.degree - 1];
      return {
        noun: "scale degree",
        title: `C major · degree ${note.degree} (${note.pitch})`,
        details: [`${note.pitch} is degree ${note.degree} in C major. Role: ${note.role}.`],
        table: {
          caption: "C major scale degrees",
          columns: ["Degree", "Note", "Role"],
          rows: referenceScaleDegrees.map((item) => [String(item.degree), item.pitch, item.role]),
        },
      };
    }
    case "triad_reference": {
      const voicing = referenceTriadVoicings.find((item) => item.id === activity.state.voicing)!;
      return {
        noun: "triad voicing",
        title: `${voicing.label} · ${voicing.inversion}`,
        details: ["Standard tuning · strings 3, 2 and 1", voicing.explanation],
        table: {
          caption: "Triad positions, low to high",
          columns: ["String", "Fret", "Note", "Degree"],
          rows: voicing.frets.map((fret, index) => [
            String(3 - index),
            String(fret),
            voicing.notes[index],
            voicing.degrees[index],
          ]),
        },
      };
    }
    case "rhythm_grid": {
      const division = referenceSubdivisions.find(
        (item) => item.id === activity.state.subdivision,
      )!;
      return {
        noun: "rhythm grid",
        title: `4/4 ${division.label.toLowerCase()} grid · ${activity.state.bpm} BPM`,
        details: [
          `Quarter-note pulse at ${activity.state.bpm} BPM · ${division.count * 4} clicks per bar`,
          "Accent the first click of each bar.",
        ],
        table: {
          caption: "Count one bar",
          columns: ["Beat 1", "Beat 2", "Beat 3", "Beat 4"],
          rows: [[1, 2, 3, 4].map((beat) => [beat, ...division.spoken.slice(1)].join(" "))],
        },
      };
    }
  }
}
