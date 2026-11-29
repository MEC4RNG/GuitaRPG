import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CodexV2AdvancedArpeggioBuilder } from "@/components/codex-v2-advanced-arpeggio-builder";
import { canAccessCodexV2DraftPreview } from "@/lib/codex/v2/preview-access";
import { getOptionalSupabasePublicEnv } from "@/lib/supabase/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { readWorkbookArpeggio } from "@/lib/workbook/arpeggio-phrase";
import { parseWorkbookPageId } from "@/lib/workbook/context";
import { parseWorkbookDocument } from "@/lib/workbook/document-v1";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Advanced Arpeggio Builder" };

async function loadSavedPhrase(pageId: string) {
  if (!getOptionalSupabasePublicEnv()) throw new Error("Workbooks are unavailable");
  const client = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await client.auth.getUser();
  if (authError && authError.name !== "AuthSessionMissingError") throw authError;
  if (!user) return null;
  const { data, error } = await client
    .from("player_workbook_pages")
    .select("document, player_workbooks!inner(archived_at)")
    .eq("id", pageId)
    .eq("player_id", user.id)
    .is("player_workbooks.archived_at", null)
    .maybeSingle();
  if (error) throw new Error("The Workbook page could not be loaded. Please try again.");
  return data ? readWorkbookArpeggio(parseWorkbookDocument(data.document)) : null;
}

export default async function AdvancedArpeggioBuilderPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!canAccessCodexV2DraftPreview()) notFound();

  const { workbookPage } = await searchParams;
  const pageId = parseWorkbookPageId(workbookPage);
  let phrase = null;
  let loadFailed = false;
  if (pageId) {
    try {
      phrase = await loadSavedPhrase(pageId);
    } catch {
      loadFailed = true;
    }
  }

  return (
    <div className="cv2-library cv2-library--atlas">
      <nav className="cv2-breadcrumb cv2-builder-links" aria-label="Codex breadcrumb">
        <Link href="/prototype/codex-v2">Codex Library</Link>
        <span aria-hidden="true">/</span>
        <Link href="/prototype/codex-v2?skill=arpeggio_sequencing">Arpeggio Sequencing</Link>
      </nav>
      {workbookPage !== undefined && !phrase ? (
        <section className="cv2-interactive">
          <h1>Saved arpeggio unavailable</h1>
          {loadFailed ? (
            <p>The page could not be loaded. Refresh this page to try again.</p>
          ) : (
            <p>Open the page from an active Workbook in the Player profile that saved it.</p>
          )}
          <Link href="/workbooks">Open Workbooks</Link>
          {" · "}
          <Link href="/prototype/codex-v2/advanced-arpeggio-builder">Start a new arpeggio</Link>
        </section>
      ) : (
        <CodexV2AdvancedArpeggioBuilder key={pageId ?? "new"} initialPhrase={phrase ?? undefined} />
      )}
    </div>
  );
}
