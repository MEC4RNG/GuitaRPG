import { LearningPathMap } from "@/components/learning-path-map";
import { getCodexEntry } from "@/lib/codex/catalog-v1";
import type { LearningPath } from "@/lib/learning-paths/catalog";

export function LearningPathPage({ path }: { path: LearningPath }) {
  const skillSlugs = new Set(path.steps.map((step) => step.primarySkill));
  const skills = Object.fromEntries(
    Array.from(skillSlugs, (slug) => {
      const skill = getCodexEntry("skills", slug);
      if (!skill) throw new Error(`Missing Learning Path Skill: ${slug}`);
      return [slug, { name: skill.name, href: skill.href }];
    }),
  );
  return <LearningPathMap key={`${path.slug}/${path.version}`} path={path} skills={skills} />;
}
