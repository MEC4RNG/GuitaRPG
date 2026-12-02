import {
  parseFretboardActivity,
  describeFretboardActivity,
  type FretboardActivity,
} from "./fretboard-activity";
import {
  parseChordBarActivity,
  describeChordBarActivity,
  type ChordBarActivity,
} from "./chord-bar-activity";
import {
  parseReferenceActivity,
  describeReferenceActivity,
  type ReferenceActivity,
} from "./reference-activity";
import { createId, parseWorkbookDocument, type WorkbookDocumentV1 } from "./document-v1";
import type { ActivityDescription } from "./activity-description";

export type CodexActivity = FretboardActivity | ChordBarActivity | ReferenceActivity;

export function describeActivity(activity: CodexActivity): ActivityDescription {
  switch (activity.kind) {
    case "inversions":
    case "voice_leading":
    case "arpeggio_sequencer":
      return describeChordBarActivity(activity);
    case "note_location":
    case "scale_mapping":
    case "interval_recognition":
      return describeFretboardActivity(activity);
    case "scale_degrees":
    case "triad_reference":
    case "rhythm_grid":
      return describeReferenceActivity(activity);
  }
}

function parseActivity(value: unknown): CodexActivity | null {
  return (
    parseFretboardActivity(value) ?? parseChordBarActivity(value) ?? parseReferenceActivity(value)
  );
}

export function createActivityDocument(input: CodexActivity): WorkbookDocumentV1 {
  const activity = parseActivity(input);
  if (!activity) throw new Error("These exercise settings cannot be saved.");
  return parseWorkbookDocument({
    type: "GUITARPG_WORKBOOK_DOCUMENT_V1",
    schema_version: 1,
    blocks: [
      { id: createId(), type: "codex_activity", version: 1, activity },
      { id: createId(), type: "paragraph", version: 1, content: [] },
    ],
  });
}

export function readActivityBlock(original: unknown): CodexActivity | null {
  if (
    !original ||
    typeof original !== "object" ||
    !("type" in original) ||
    original.type !== "codex_activity" ||
    !("version" in original) ||
    original.version !== 1 ||
    !("activity" in original)
  )
    return null;
  return parseActivity(original.activity);
}

export function workbookActivities(document: WorkbookDocumentV1) {
  return document.blocks.flatMap((block) => {
    const activity = block.type === "unsupported" ? readActivityBlock(block.original) : null;
    return activity ? [{ id: block.id, activity }] : [];
  });
}
