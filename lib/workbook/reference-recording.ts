import type { WorkbookBlockV1 } from "./document-v1";

export const firstMelodyRecording = {
  title: "Frère Jacques · opening phrase",
  src: "/audio/first-notes/melody.mp3",
  label: "Frère Jacques reference, played twice",
};

export function firstMelodyRecordingBlock(): WorkbookBlockV1 {
  return {
    id: "frere-jacques-reference",
    type: "unsupported",
    version: 1,
    original: { type: "reference_recording", version: 1, recording: "frere-jacques-opening" },
  };
}

export function readReferenceRecording(original: unknown) {
  if (!original || typeof original !== "object") return null;
  return "type" in original &&
    original.type === "reference_recording" &&
    "version" in original &&
    original.version === 1 &&
    "recording" in original &&
    original.recording === "frere-jacques-opening"
    ? firstMelodyRecording
    : null;
}
