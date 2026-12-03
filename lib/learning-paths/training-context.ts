import { activeEntity, skillDomain } from "@/lib/quest/generator/catalog";
import type { CandidateGoal, CandidateSkillState } from "@/lib/training/candidates-v1";

import type { LearningPath } from "./catalog";
import { getGuidedQuestExamples } from "./examples";
import { summarizeLearningPathProgress } from "./progress";
import type { LearningPathProgress } from "./repository";

type Readiness = Pick<CandidateSkillState, "skill_id" | "readiness_status" | "readiness_score">;

export function buildLearningPathTrainingContext(
  path: LearningPath,
  progress: LearningPathProgress,
  player: { goals: readonly CandidateGoal[]; skillStates: readonly Readiness[] },
) {
  const summary = summarizeLearningPathProgress(path, progress);
  return {
    ...summary,
    steps: path.steps.map((step) => {
      const skill = activeEntity(step.primarySkill, "SKILL");
      const domainSlug = skillDomain(step.primarySkill);
      const domain = domainSlug ? activeEntity(domainSlug, "DOMAIN") : undefined;
      const readiness = player.skillStates.find((state) => state.skill_id === skill?.id);
      return {
        stepSlug: step.slug,
        questId: progress[step.slug]?.questId ?? null,
        primarySkill: { id: skill?.id ?? null, slug: step.primarySkill },
        recordingIds: getGuidedQuestExamples(path.slug, path.version, step.slug).map(
          ({ recording }) => recording.id,
        ),
        reinforcement: step.guide?.reinforcement ?? null,
        readiness: {
          status: readiness?.readiness_status ?? "UNKNOWN",
          score: readiness?.readiness_score ?? null,
        },
        matchingGoalIds: player.goals
          .filter(
            (goal) =>
              goal.is_active && (goal.skill_id === skill?.id || goal.domain_id === domain?.id),
          )
          .map((goal) => goal.id),
      };
    }),
  };
}
