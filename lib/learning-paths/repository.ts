import type { SupabaseClient } from "@supabase/supabase-js";

import { saveGeneratedQuestJourney } from "@/lib/quest/journey-repository";
import {
  buildPathQuest,
  identifyLearningPathObjective,
  type LearningPath,
  type LearningPathStep,
} from "./catalog";
import { learningPathQuestSlug } from "./identity";

export type LearningPathProgress = Record<string, { questId: string; cleared: boolean }>;

type Client = Pick<SupabaseClient, "from" | "rpc" | "auth">;
type GuidedQuestRow = Parameters<typeof identifyLearningPathObjective>[0] & {
  id: string;
  slug: string;
};

export function canOpenLearningObjective(step: LearningPathStep, progress: LearningPathProgress) {
  return (
    Boolean(progress[step.slug]) ||
    (step.prerequisiteSlugs?.every((slug) => progress[slug]?.cleared) ?? true)
  );
}

export class LearningObjectivePrerequisiteError extends Error {
  constructor() {
    super("Clear the earlier Objectives on this path before starting this one.");
  }
}

function matchesStep(row: GuidedQuestRow, path: LearningPath, stepSlug: string) {
  const objective = identifyLearningPathObjective(row);
  return (
    objective?.path.slug === path.slug &&
    objective.path.version === path.version &&
    objective.step.slug === stepSlug
  );
}

export async function readLearningPathProgress(
  client: Pick<Client, "from">,
  playerId: string,
  path: LearningPath,
): Promise<LearningPathProgress> {
  const steps = new Map(
    path.steps.map((step) => [learningPathQuestSlug(path.slug, step.slug, path.version), step]),
  );
  // Filtering only the embedded Results keeps uncleared Objectives visible. An earlier
  // clear still counts after any number of later practice sessions.
  const { data, error } = await client
    .from("quests")
    .select("id,slug,origin,generation_mode,metadata,quest_results(outcome)")
    .eq("player_id", playerId)
    .in("slug", Array.from(steps.keys()))
    .eq("quest_results.outcome", "CLEARED")
    .limit(1, { referencedTable: "quest_results" })
    .overrideTypes<
      (GuidedQuestRow & { quest_results: { outcome: string }[] })[],
      { merge: false }
    >();
  if (error) throw new Error(`Could not read Learning Path progress: ${error.message}`);

  const progress: LearningPathProgress = {};
  for (const row of data ?? []) {
    const step = steps.get(row.slug);
    if (step && matchesStep(row, path, step.slug)) {
      progress[step.slug] = {
        questId: row.id,
        cleared: row.quest_results.some((result) => result.outcome === "CLEARED"),
      };
    }
  }
  return progress;
}

async function existingStepQuest(
  client: Pick<Client, "from">,
  playerId: string,
  path: LearningPath,
  stepSlug: string,
) {
  const { data, error } = await client
    .from("quests")
    .select("id,slug,origin,generation_mode,metadata")
    .eq("player_id", playerId)
    .eq("slug", learningPathQuestSlug(path.slug, stepSlug, path.version))
    .maybeSingle()
    .overrideTypes<GuidedQuestRow, { merge: false }>();
  if (error) throw new Error(`Could not open this Objective: ${error.message}`);
  if (data && !matchesStep(data, path, stepSlug))
    throw new Error("The saved activity does not match this Objective.");
  return data?.id ?? null;
}

export async function openLearningPathStep(
  client: Client,
  playerId: string,
  path: LearningPath,
  step: LearningPathStep,
): Promise<string> {
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError || auth.user?.id !== playerId) {
    throw new Error("Your Player session changed. Reload the skills map to continue.");
  }
  const existing = await existingStepQuest(client, playerId, path, step.slug);
  if (existing) return existing;
  if (step.prerequisiteSlugs?.length) {
    const progress = await readLearningPathProgress(client, playerId, path);
    if (!canOpenLearningObjective(step, progress)) throw new LearningObjectivePrerequisiteError();
  }

  const quest = buildPathQuest(path, step, crypto.randomUUID());
  try {
    const journey = await saveGeneratedQuestJourney(client, quest, "START");
    if (journey.questId !== quest.identity.id || journey.playerId !== playerId)
      throw new Error("The saved Objective could not be confirmed.");
    return journey.questId;
  } catch (error) {
    // A concurrent open can win the database's unique (player_id, slug) race.
    // Also recover if the transaction succeeded but its response was lost.
    const saved = await existingStepQuest(client, playerId, path, step.slug);
    if (saved) return saved;
    throw error;
  }
}
