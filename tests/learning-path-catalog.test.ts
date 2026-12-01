import { describe, expect, it } from "vitest";
import { TRIAD_NAVIGATOR, buildPathQuest, resolvePathQuest } from "@/lib/learning-paths/catalog";
import { learningPathQuestSlug } from "@/lib/learning-paths/identity";
import { generateQuickQuest, generateTrainingQuest } from "@/lib/quest/generator";
import { parseQuest, toQuestPersistenceInput } from "@/lib/quest/runtime";
import { evaluateAbsoluteQuestDemand } from "@/lib/difficulty/dif-v1";

const path = TRIAD_NAVIGATOR;
const id = "6b429be7-411e-4a52-a66f-64b91ec1fe39";

describe("Triad Navigator authored Quest snapshots", () => {
  it("gives each of six exercises its own stable identity across players", () => {
    expect(path.steps).toHaveLength(6);
    expect(
      new Set(path.steps.map((step) => learningPathQuestSlug(path.slug, step.slug, path.version)))
        .size,
    ).toBe(6);
    const step = path.steps[0]!;
    const first = buildPathQuest(path, step, id);
    const second = buildPathQuest(path, step, "b3c74c79-abca-489d-8713-963419e11297");
    expect(buildPathQuest(path, step, id)).toEqual(first);
    expect(second.identity.id).not.toBe(first.identity.id);
    expect(second.identity.slug).toBe(first.identity.slug);
    expect(second.objective).toEqual(first.objective);
  });

  it.each(path.steps)(
    "resolves $slug through canonical evidence, difficulty and persistence",
    (step) => {
      const quest = buildPathQuest(path, step, id);
      const persisted = JSON.parse(JSON.stringify(toQuestPersistenceInput(quest)));
      const restored = parseQuest(persisted.resolved_snapshot);
      expect(restored.identity).toMatchObject({
        id,
        slug: learningPathQuestSlug(path.slug, step.slug, path.version),
        origin: "QST_GEN_V1",
      });
      expect(restored.purpose.generation_mode).toBe("CUSTOM");
      expect(restored.execution.primary_skill.slug).toBe(step.primarySkill);
      expect(restored.verification_profile.recommended_mode).toBe("SELF");
      expect(restored.completion_contract).toMatchObject({
        minimum_attempt_seconds: 60,
        mastery_claimed: false,
      });
      expect(restored.rewards).toMatchObject({
        fixed_xp: null,
        progression_effects_embedded: false,
      });
      expect(restored.difficulty_profile).toMatchObject(evaluateAbsoluteQuestDemand(restored));
      expect(restored.objective.criteria.map((item) => item.metric)).toEqual(
        step.criteria.map((item) => item.metric),
      );
      expect(
        restored.objective.criteria.some((item) =>
          ["target_tempo", "practice_duration", "time_elapsed"].includes(item.metric),
        ),
      ).toBe(false);
      expect(resolvePathQuest(restored)).toEqual({ path, step });
    },
  );

  it("reads the exact exercise and criterion wording saved with the Quest", () => {
    const quest = buildPathQuest(path, path.steps[0]!, id);
    quest.metadata.learning_path_instructions = ["The instruction saved with this Quest."];
    const criterion = quest.objective.criteria[0]!;
    quest.metadata.learning_path_criteria = quest.objective.criteria.map((item) => ({
      metric: item.metric,
      label: "The saved label.",
    }));
    expect(resolvePathQuest(quest)?.step.instructions).toEqual(
      quest.metadata.learning_path_instructions,
    );
    expect(resolvePathQuest(quest)?.step.criteria[0]).toMatchObject({
      ...criterion,
      label: "The saved label.",
    });
  });

  it("keeps discovery and training separate, even when the primary skill matches", () => {
    expect(resolvePathQuest(generateQuickQuest({ id }).quest)).toBeNull();
    expect(
      resolvePathQuest(generateTrainingQuest({ id, primary_skill: "triad_construction" }).quest),
    ).toBeNull();
    const quest = buildPathQuest(path, path.steps[0]!, id);
    expect(
      resolvePathQuest({ ...quest, metadata: { ...quest.metadata, learning_path_version: 42 } }),
    ).toBeNull();
    expect(
      resolvePathQuest({
        ...quest,
        metadata: { ...quest.metadata, template_id: "theory_builder_v1" },
      }),
    ).toBeNull();
  });
});
