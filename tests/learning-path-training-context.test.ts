import { describe, expect, it } from "vitest";

import { FIRST_NOTES, TRIAD_NAVIGATOR } from "@/lib/learning-paths/catalog";
import { buildLearningPathTrainingContext } from "@/lib/learning-paths/training-context";
import { activeEntity } from "@/lib/quest/generator/catalog";
import type { CandidateGoal } from "@/lib/training/candidates-v1";

describe("Learning Path context for Training", () => {
  it("joins path progress, references, and Training data by canonical IDs", () => {
    const [first, second, third] = FIRST_NOTES.steps;
    const skill = activeEntity(second.primarySkill, "SKILL")!;
    const goal: CandidateGoal = {
      id: "active-goal",
      domain_id: null,
      skill_id: skill.id,
      objective: "Keep a steady pulse",
      priority: 1,
      is_active: true,
    };
    const context = buildLearningPathTrainingContext(
      FIRST_NOTES,
      {
        [first.slug]: { questId: "first-quest", cleared: true },
        [second.slug]: { questId: "second-quest", cleared: false },
        [third.slug]: { questId: "third-quest", cleared: true },
      },
      {
        goals: [goal, { ...goal, id: "inactive-goal", is_active: false }],
        skillStates: [{ skill_id: skill.id, readiness_status: "LOW", readiness_score: 25 }],
      },
    );

    expect(context).toMatchObject({
      pathSlug: "first-notes",
      pathVersion: 1,
      currentStepSlug: second.slug,
      completedStepSlugs: [first.slug, third.slug],
    });
    expect(context.steps[1]).toMatchObject({
      stepSlug: second.slug,
      questId: "second-quest",
      primarySkill: { id: skill.id, slug: second.primarySkill },
      recordingIds: expect.arrayContaining([expect.any(String)]),
      reinforcement: { id: expect.any(String), instruction: expect.any(String) },
      readiness: { status: "LOW", score: 25 },
      matchingGoalIds: [goal.id],
    });
    expect(context.steps[0].readiness).toEqual({ status: "UNKNOWN", score: null });
  });

  it("keeps completed Triad steps available without inventing reinforcement or readiness", () => {
    const progress = Object.fromEntries(
      TRIAD_NAVIGATOR.steps.map((step) => [step.slug, { questId: step.slug, cleared: true }]),
    );
    const context = buildLearningPathTrainingContext(TRIAD_NAVIGATOR, progress, {
      goals: [],
      skillStates: [],
    });

    expect(context.currentStepSlug).toBeNull();
    expect(context.completedStepSlugs).toEqual(TRIAD_NAVIGATOR.steps.map((step) => step.slug));
    expect(context.steps[0]).toMatchObject({ reinforcement: null, matchingGoalIds: [] });
  });
});
