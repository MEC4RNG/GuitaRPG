import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CodexV2ArpeggioSequencer } from "@/components/codex-v2-arpeggio-sequencer";
import { CodexV2ChordVoicings } from "@/components/codex-v2-chord-voicings";
import { CodexV2Fretboard } from "@/components/codex-v2-fretboard";
import {
  ScaleDegreesReference,
  TriadFretboardReference,
  RhythmGridReference,
} from "@/components/codex-v2-reference";
import { canAccessCodexV2DraftPreview } from "@/lib/codex/v2/preview-access";
import {
  describeActivity,
  readActivityBlock,
  type CodexActivity,
} from "@/lib/workbook/codex-activity";
import { parseWorkbookPageId } from "@/lib/workbook/context";
import { loadOwnedWorkbookDocument } from "@/lib/workbook/load-document";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Saved Codex exercise" };

function ActivityTool({ activity }: { activity: CodexActivity }) {
  switch (activity.kind) {
    case "inversions":
    case "voice_leading":
      return <CodexV2ChordVoicings mode={activity.kind} initialActivity={activity} />;
    case "arpeggio_sequencer":
      return <CodexV2ArpeggioSequencer initialActivity={activity} />;
    case "note_location":
    case "scale_mapping":
    case "interval_recognition":
      return <CodexV2Fretboard mode={activity.kind} initialActivity={activity} />;
    case "scale_degrees":
      return <ScaleDegreesReference initialActivity={activity} />;
    case "triad_reference":
      return <TriadFretboardReference includeFullTriad={false} initialActivity={activity} />;
    case "rhythm_grid":
      return <RhythmGridReference initialActivity={activity} />;
  }
}

export default async function SavedCodexActivityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!canAccessCodexV2DraftPreview()) notFound();
  const { workbookPage, block } = await searchParams;
  const pageId = parseWorkbookPageId(workbookPage);
  let activity: CodexActivity | null = null;
  let failed = false;
  if (pageId && typeof block === "string" && block.length > 0 && block.length <= 100) {
    try {
      const doc = await loadOwnedWorkbookDocument(pageId);
      const match = doc?.blocks.find((b) => b.id === block);
      if (match?.type === "unsupported") activity = readActivityBlock(match.original);
    } catch {
      failed = true;
    }
  }
  return (
    <div className="cv2-library cv2-library--atlas">
      <nav className="cv2-breadcrumb cv2-builder-links" aria-label="Codex breadcrumb">
        <Link href="/prototype/codex-v2">Codex Library</Link>
        <span aria-hidden="true">/</span>
        <Link href={activity ? `/workbooks?page=${pageId}` : "/workbooks"}>
          {activity ? "Back to Workbook page" : "Workbooks"}
        </Link>
      </nav>
      {activity ? (
        <>
          <h1>{describeActivity(activity).title}</h1>
          <ActivityTool key={`${pageId}/${block}`} activity={activity} />
        </>
      ) : (
        <section className="cv2-interactive">
          <h1>Saved exercise unavailable</h1>
          <p>
            {failed
              ? "The Workbook could not be loaded. Refresh this page to try again."
              : "Open the exercise from an active Workbook in the Player profile that saved it."}
          </p>
        </section>
      )}
    </div>
  );
}
