import { notFound } from "next/navigation";
import { QuestJourneySurface, type MapCodexLearning } from "@/components/quest-journey-surface";
import { canAccessCodexV2DraftPreview } from "@/lib/codex/v2/preview-access";
import { canAccessStudioAtlasPreview } from "@/lib/ux/studio-atlas-preview";
import { lessonSourceFromModule } from "@/lib/workbook/lesson-template";

export async function QuestWorkshop({
  questId,
  lessonModuleId,
  skillSlug,
  fromWorkshop = true,
}: {
  questId: string;
  lessonModuleId?: string;
  skillSlug?: string;
  fromWorkshop?: boolean;
}) {
  let mapCodexLearning: Record<string, MapCodexLearning> = {};
  // Draft lessons and interactive references must not leak into public Quest
  // routes. Preview-only data is imported lazily after the same server gate
  // used by the isolated Codex V2 prototype.
  if (canAccessCodexV2DraftPreview()) {
    const { readCodexV2DraftPreview } = await import("@/lib/codex/v2/preview");
    const preview = readCodexV2DraftPreview();
    mapCodexLearning = Object.fromEntries(
      preview.entries
        .filter((entry) => entry.kind === "SKILL")
        .map((entry) => [
          entry.slug,
          {
            blocks: entry.reference_blocks,
            modules: entry.modules.map((module) => ({
              id: module.id,
              title: module.title,
              level: module.level,
              application:
                entry.applications.find((item) => item.id === module.application_id)?.title ??
                module.application_id,
              source: lessonSourceFromModule(entry, module),
            })),
          },
        ]),
    );
  }

  const requestedLesson =
    lessonModuleId && skillSlug
      ? mapCodexLearning[skillSlug]?.modules.find((lesson) => lesson.id === lessonModuleId)
      : undefined;
  if (lessonModuleId && !requestedLesson) notFound();

  return (
    <QuestJourneySurface
      key={`${questId}:${skillSlug ?? ""}:${lessonModuleId ?? ""}`}
      questId={questId}
      fromWorkshop={fromWorkshop}
      initialSkill={skillSlug}
      initialLessonId={requestedLesson?.id}
      mapCodexLearning={mapCodexLearning}
      atlas={canAccessStudioAtlasPreview()}
    />
  );
}
