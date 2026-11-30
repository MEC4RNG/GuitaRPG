import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { QuestWorkshop } from "@/components/quest-workshop";
import { WorkshopSurface } from "@/components/workshop-surface";
import { getCodexEntry } from "@/lib/codex/catalog-v1";
import { canAccessCodexV2DraftPreview } from "@/lib/codex/v2/preview-access";
import { canAccessStudioAtlasPreview } from "@/lib/ux/studio-atlas-preview";
import { lessonSourceFromModule } from "@/lib/workbook/lesson-template";
import { parseWorkbookPageId } from "@/lib/workbook/context";
import {
  codexMaterial,
  firstMelody,
  workshopStages,
  type WorkshopStage,
} from "@/lib/workshop/material";
import "./workshop.css";

export const metadata: Metadata = { title: "Workshop" };
export const dynamic = "force-dynamic";

export default async function WorkshopPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!canAccessStudioAtlasPreview() && !canAccessCodexV2DraftPreview()) notFound();
  const params = await searchParams;
  const stage = params.stage ?? "map";
  if (typeof stage !== "string" || !workshopStages.includes(stage as WorkshopStage)) notFound();
  const page = parseWorkbookPageId(params.page);
  const draftPage = parseWorkbookPageId(params.draft);
  const quest = parseWorkbookPageId(params.quest);
  if (
    (params.page !== undefined && !page) ||
    (params.draft !== undefined && !draftPage) ||
    (params.quest !== undefined && !quest)
  )
    notFound();

  const skill = params.skill;
  const moduleId = params.codex_module;
  if (skill !== undefined && (typeof skill !== "string" || !/^[a-z0-9_]{1,120}$/.test(skill)))
    notFound();
  if (
    moduleId !== undefined &&
    (typeof moduleId !== "string" ||
      !/^[a-z0-9._-]{1,120}$/.test(moduleId) ||
      !canAccessCodexV2DraftPreview())
  )
    notFound();
  let material = firstMelody;
  if (moduleId) {
    const { readCodexV2DraftPreview } = await import("@/lib/codex/v2/preview");
    const entry = readCodexV2DraftPreview().entries.find((item) =>
      item.modules.some((m) => m.id === moduleId),
    );
    const lessonModule = entry?.modules.find((m) => m.id === moduleId);
    const official = entry && getCodexEntry("skills", entry.slug);
    if (!lessonModule || !entry || !official || (skill && skill !== entry.slug)) notFound();
    material = codexMaterial(official, lessonSourceFromModule(entry, lessonModule));
  } else if (skill) {
    const official = getCodexEntry("skills", skill);
    if (!official) notFound();
    material = codexMaterial(official);
  }
  if (quest) return <QuestWorkshop questId={quest} lessonModuleId={moduleId} skillSlug={skill} />;
  return (
    <WorkshopSurface
      key={page ?? material.key}
      material={material}
      sourcePageId={page}
      initialStage={stage as WorkshopStage}
    />
  );
}
