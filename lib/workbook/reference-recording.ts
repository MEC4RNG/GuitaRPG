import { firstNotesRecordingByPart, guidedRecordings } from "@/lib/learning-paths/recordings";
import type { WorkbookBlockV1 } from "./document-v1";

export const firstMelodyRecording = {
  id: "frere-jacques-opening",
  title: "Frère Jacques · opening phrase",
  src: "/audio/first-notes/melody.mp3",
  label: "Frère Jacques reference, played twice",
};

const recordings = [
  firstMelodyRecording,
  ...guidedRecordings,
  ...Object.values(firstNotesRecordingByPart),
];

export function referenceRecordingBlock(
  recording: typeof firstMelodyRecording,
  blockId: string,
): WorkbookBlockV1 {
  return {
    id: blockId,
    type: "unsupported",
    version: 1,
    original: { type: "reference_recording", version: 1, recording: recording.id },
  };
}

export function firstMelodyRecordingBlock(): WorkbookBlockV1 {
  return referenceRecordingBlock(firstMelodyRecording, "frere-jacques-reference");
}

export function readReferenceRecording(original: unknown) {
  if (
    !original ||
    typeof original !== "object" ||
    !("type" in original) ||
    original.type !== "reference_recording" ||
    !("version" in original) ||
    original.version !== 1 ||
    !("recording" in original)
  )
    return null;
  return recordings.find((item) => item.id === original.recording) ?? null;
}
