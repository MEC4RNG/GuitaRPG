import type { LearningPath } from "./catalog";
import type { LearningPathProgress } from "./repository";

export function summarizeLearningPathProgress(path: LearningPath, progress: LearningPathProgress) {
  return {
    pathSlug: path.slug,
    pathVersion: path.version,
    currentStepSlug: path.steps.find((step) => !progress[step.slug]?.cleared)?.slug ?? null,
    completedStepSlugs: path.steps
      .filter((step) => progress[step.slug]?.cleared)
      .map((step) => step.slug),
  };
}
