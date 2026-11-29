import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CodexV2AdvancedArpeggioBuilder } from "@/components/codex-v2-advanced-arpeggio-builder";
import { canAccessCodexV2DraftPreview } from "@/lib/codex/v2/preview-access";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Advanced Arpeggio Builder" };

export default function AdvancedArpeggioBuilderPage() {
  if (!canAccessCodexV2DraftPreview()) notFound();

  return (
    <div className="cv2-library cv2-library--atlas">
      <nav className="cv2-breadcrumb cv2-builder-links" aria-label="Codex breadcrumb">
        <Link href="/prototype/codex-v2">Codex Library</Link>
        <span aria-hidden="true">/</span>
        <Link href="/prototype/codex-v2?skill=arpeggio_sequencing">Arpeggio Sequencing</Link>
      </nav>
      <CodexV2AdvancedArpeggioBuilder />
    </div>
  );
}
