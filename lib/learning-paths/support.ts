import { CODEX_ENTRIES, type CodexEntry, type CodexKind } from "@/lib/codex/catalog-v1";
import { PUBLISHED_CODEX_V2_ENTRIES } from "@/lib/codex/v2/catalog";
import type { SkillStateRow } from "@/lib/progression/read-model";
import type { QuestCodexReference } from "@/lib/quest/codex-references";

import type { LearningPath, LearningPathStep } from "./catalog";
import { getLearningPreparation } from "./preparation";

export type LearningSupportLevel = "beginner" | "foundational" | "intermediate" | "advanced";
export type LearningSkillEvidence = Readonly<
  Record<string, SkillStateRow["assessment_status"] | undefined>
>;

export const learningSupportLevelLabel: Record<LearningSupportLevel, string> = {
  beginner: "Absolute beginner",
  foundational: "Foundational",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export function learningSupportLevel(path?: LearningPath, step?: LearningPathStep) {
  return step?.supportLevel ?? path?.supportLevel ?? "foundational";
}

export type LearningSupportInput = {
  path?: LearningPath;
  step?: LearningPathStep;
  references?: readonly QuestCodexReference[];
};

function entry(kind: CodexKind, slug: string) {
  return CODEX_ENTRIES.find((item) => item.kind === kind && item.slug === slug);
}

function reference(item: Pick<CodexEntry, "kind" | "slug" | "name" | "href">): QuestCodexReference {
  const { kind, slug, name, href } = item;
  return { kind, slug, name, href, role: "learning_support" };
}

function uniqueReferences(references: readonly QuestCodexReference[]) {
  const seen = new Set<string>();
  return references.filter(({ kind, slug, href }) => {
    if (!href) return false;
    const key = `${kind}:${slug}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function getLearningSupport({ path, step, references = [] }: LearningSupportInput) {
  const level = learningSupportLevel(path, step);
  const primary = step && entry("SKILL", step.primarySkill);
  const stepIndex = step && path ? path.steps.findIndex((item) => item.slug === step.slug) : -1;
  const priorSkills =
    stepIndex > 0 ? (path?.steps.slice(0, stepIndex).map((item) => item.primarySkill) ?? []) : [];
  const foundations = uniqueReferences(
    [
      ...priorSkills.slice(-2),
      ...(level === "beginner" ? ["finger_placement", "note_location"] : []),
    ]
      .flatMap((slug) => {
        const skill = entry("SKILL", slug);
        return skill ? [reference(skill)] : [];
      })
      .concat(level === "beginner" && primary ? [reference(primary)] : []),
  );
  const related = primary
    ? (PUBLISHED_CODEX_V2_ENTRIES.find(
        (item) => item.kind === "SKILL" && item.slug === primary.slug,
      )?.relationships ?? [])
    : [];
  const recommended = uniqueReferences(
    related.flatMap((relationship) => {
      if (
        relationship.kind !== "SKILL" ||
        relationship.review_status !== "REVIEWED" ||
        (relationship.type !== "RECOMMENDED_FOUNDATION" &&
          relationship.type !== "REQUIRED_PREREQUISITE")
      )
        return [];
      const skill = entry("SKILL", relationship.slug);
      return skill ? [reference(skill)] : [];
    }),
  );
  const context = step?.concepts.flatMap((slug) => {
    const concept = entry("CONCEPT", slug);
    return concept ? [reference(concept)] : [];
  });
  const skillKeys = new Set([...recommended, ...foundations].map(({ slug }) => slug));
  return {
    level,
    preparation: path && getLearningPreparation(path.slug, step?.slug),
    requiredObjectives:
      path?.steps.filter((item) => step?.prerequisiteSlugs?.includes(item.slug)) ?? [],
    foundations: foundations.filter(({ slug }) => !recommended.some((item) => item.slug === slug)),
    recommended,
    related: uniqueReferences([
      ...references,
      ...(primary ? [reference(primary)] : []),
      ...(context ?? []),
    ]).filter(({ kind, slug }) => kind !== "SKILL" || !skillKeys.has(slug)),
  };
}
