import { describe, expect, it } from "vitest";
import {
  FIRST_NOTES,
  LEARNING_PATHS,
  TRIAD_NAVIGATOR,
  buildPathQuest,
  getLearningPath,
  getObjectiveCompletionStage,
  identifyLearningPathObjective,
  identifyQuestObjective,
  resolvePathQuest,
} from "@/lib/learning-paths/catalog";
import { learningPathQuestSlug } from "@/lib/learning-paths/identity";
import { learningObjectiveHref, learningPathHref } from "@/lib/learning-paths/href";
import { generateQuickQuest, generateTrainingQuest } from "@/lib/quest/generator";
import { activeEntity } from "@/lib/quest/generator/catalog";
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

describe("First Notes authored Quest snapshots", () => {
  it("publishes versioned step identities and reinforcement beside Triad Navigator", () => {
    expect(LEARNING_PATHS).toEqual([TRIAD_NAVIGATOR, FIRST_NOTES]);
    expect(getLearningPath("triad-navigator", 1)).toBe(TRIAD_NAVIGATOR);
    expect(getLearningPath("first-notes", 1)).toBe(FIRST_NOTES);
    expect(getLearningPath("first-notes", 2)).toBeUndefined();
    expect(
      FIRST_NOTES.steps.map((step) => learningPathQuestSlug("first-notes", step.slug, 1)),
    ).toEqual([
      "path_first_notes_v1_step_your_first_clean_notes",
      "path_first_notes_v1_step_find_a_steady_pulse",
      "path_first_notes_v1_step_play_frere_jacques",
      "path_first_notes_v1_step_make_the_phrase_your_own",
    ]);
    expect(new Set(FIRST_NOTES.steps.map((step) => step.guide?.reinforcement.id)).size).toBe(4);
    expect(FIRST_NOTES.steps.map((step) => step.guide?.next)).toEqual([
      { kind: "STEP", stepSlug: "find-a-steady-pulse" },
      { kind: "STEP", stepSlug: "play-frere-jacques" },
      { kind: "STEP", stepSlug: "make-the-phrase-your-own" },
      { kind: "TRAINING" },
    ]);
  });

  it("publishes the new Objective names and requirements without changing the published URLs", () => {
    expect(FIRST_NOTES.title).toBe("Play Your First Melody");
    expect(FIRST_NOTES.steps.map((step) => step.title)).toEqual([
      "Your First Clean Notes",
      "Find a Steady Pulse",
      "Connect Your Notes",
      "Play Your First Melody",
    ]);
    expect(FIRST_NOTES.steps.map(getObjectiveCompletionStage)).toEqual([
      "MAP",
      "MAP",
      "MAP",
      "CRAFT",
    ]);
    expect(FIRST_NOTES.steps.every((step) => !step.prerequisiteSlugs?.length)).toBe(true);
    expect(learningPathHref(FIRST_NOTES.slug, FIRST_NOTES.steps[2].slug)).toBe(
      "/learn/paths/first-notes#play-frere-jacques",
    );
    expect(learningObjectiveHref(FIRST_NOTES.slug, FIRST_NOTES.steps[2].slug)).toBe(
      "/learn/paths/first-notes/objectives/play-frere-jacques",
    );
  });

  it("recognizes Objectives by stored identity and uses their current names over old snapshot labels", () => {
    const step = FIRST_NOTES.steps[2];
    const quest = buildPathQuest(FIRST_NOTES, { ...step, title: "Play Frère Jacques" }, id);
    expect(identifyQuestObjective(quest)).toEqual({ path: FIRST_NOTES, step });
    expect(resolvePathQuest(quest)?.step.title).toBe("Connect Your Notes");
    expect(resolvePathQuest(quest)?.step.criteria).toEqual(step.criteria);
    expect(quest.identity.title).toBe("Play Frère Jacques");
    const identityOnly = {
      slug: quest.identity.slug,
      origin: quest.identity.origin,
      generation_mode: quest.purpose.generation_mode,
      metadata: { ...quest.metadata, learning_path_instructions: null },
    };
    expect(identifyLearningPathObjective(identityOnly)).toEqual({ path: FIRST_NOTES, step });
    expect(identifyLearningPathObjective({ ...identityOnly, slug: "another_quest" })).toBeNull();
    expect(identifyLearningPathObjective({ ...identityOnly, generation_mode: "QUICK" })).toBeNull();
    expect(identifyQuestObjective(generateQuickQuest({ id }).quest)).toBeNull();
  });

  it.each(FIRST_NOTES.steps)("resolves the $slug taxonomy and SELF assessment", (step) => {
    expect(activeEntity(step.primarySkill, "SKILL")?.slug).toBe(step.primarySkill);
    for (const concept of step.concepts) expect(activeEntity(concept, "CONCEPT")).toBeDefined();
    for (const { slug } of step.constraints) expect(activeEntity(slug, "CONSTRAINT")).toBeDefined();

    const quest = buildPathQuest(FIRST_NOTES, step, id);
    const persisted = JSON.parse(JSON.stringify(toQuestPersistenceInput(quest)));
    const restored = parseQuest(persisted.resolved_snapshot);
    expect(resolvePathQuest(restored)).toEqual({ path: FIRST_NOTES, step });
    expect(restored.execution.secondary_skills).toEqual([]);
    expect(restored.execution.primary_skill).toMatchObject({ slug: step.primarySkill });
    expect(restored.verification_profile).toMatchObject({
      allowed_modes: ["SELF", "SESSION"],
      recommended_mode: "SELF",
    });
    expect(restored.completion_contract).toMatchObject({
      minimum_attempt_seconds: 60,
      clear_rule: "ALL_OBJECTIVE_CRITERIA",
      mastery_claimed: false,
    });
    expect(restored.objective.criteria).toHaveLength(2);
    for (const criterion of restored.objective.criteria) {
      expect(criterion).toMatchObject({ operator: "EQ", unit: "boolean", value: true });
      expect(criterion.metric).not.toMatch(/seconds|duration|elapsed/);
    }
  });
});
