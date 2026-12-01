import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LearningPathMap } from "@/components/learning-path-map";
import { getCodexEntry } from "@/lib/codex/catalog-v1";
import { TRIAD_NAVIGATOR } from "@/lib/learning-paths/catalog";
import { canAccessStudioAtlasPreview } from "@/lib/ux/studio-atlas-preview";
import "./learning-paths.css";

export const metadata: Metadata = { title: "Learning Paths" };
export const dynamic = "force-dynamic";

export default function LearningPathsPage() {
  if (!canAccessStudioAtlasPreview()) notFound();

  const skillSlugs = new Set(TRIAD_NAVIGATOR.steps.map((step) => step.primarySkill));
  const skills = Object.fromEntries(
    Array.from(skillSlugs, (slug) => {
      const skill = getCodexEntry("skills", slug);
      if (!skill) throw new Error(`Missing Learning Path Skill: ${slug}`);
      return [slug, { name: skill.name, href: skill.href }];
    }),
  );
  return <LearningPathMap skills={skills} />;
}
