"use client";

import {
  createActivityDocument,
  describeActivity,
  type CodexActivity,
} from "@/lib/workbook/codex-activity";
import { WorkbookSave } from "./workbook-save";

export function CodexActivitySave({
  activity,
  noun,
}: {
  activity: CodexActivity | null;
  noun?: string;
}) {
  const description = activity && describeActivity(activity);
  return (
    <WorkbookSave
      noun={description?.noun ?? noun ?? "exercise"}
      defaultTitle={description?.title ?? ""}
      createDocument={activity ? () => createActivityDocument(activity) : null}
    />
  );
}
