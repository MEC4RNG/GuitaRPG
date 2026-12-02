"use client";

import type { GuidedQuestExample } from "@/lib/learning-paths/examples";
import { referenceRecordingBlock } from "@/lib/workbook/reference-recording";
import { WorkbookSave } from "./workbook-save";

export function GuidedExampleSave({ example }: { example: GuidedQuestExample }) {
  return (
    <WorkbookSave
      key={example.recording.id}
      noun="example"
      defaultTitle={example.title}
      includeQuickNotes
      createDocument={() => ({
        type: "GUITARPG_WORKBOOK_DOCUMENT_V1",
        schema_version: 1,
        blocks: [
          {
            id: "playing-tip",
            type: "paragraph",
            version: 1,
            content: [{ text: example.playingTip }],
          },
          referenceRecordingBlock(example.recording, "reference-audio"),
          example.tab,
        ],
      })}
    />
  );
}
