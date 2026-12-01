import type { SupabaseClient } from "@supabase/supabase-js";

import { saveGeneratedQuestJourney } from "@/lib/quest/journey-repository";
import { buildPathQuest, type LearningPath, type LearningPathStep } from "./catalog";
import { learningPathQuestSlug } from "./identity";

export type LearningPathProgress = Record<string, { questId: string; cleared: boolean }>;

type Client = Pick<SupabaseClient, "from" | "rpc" | "auth">;
type GuidedQuestRow = {
  id: string;
  slug: string;
  metadata: {
    learning_path_slug?: string;
    learning_path_version?: number;
    learning_path_step_slug?: string;
  };
};

function matchesStep(row: GuidedQuestRow, path: LearningPath, stepSlug: string) {
  return (
    row.metadata.learning_path_slug === path.slug &&
    row.metadata.learning_path_version === path.version &&
    row.metadata.learning_path_step_slug === stepSlug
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
  // Filtering only the embedded Results keeps uncleared Quests visible. An earlier
  // clear still counts after any number of later practice sessions.
  const { data, error } = await client
    .from("quests")
    .select("id,slug,metadata,quest_results(outcome)")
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
    .select("id,slug,metadata")
    .eq("player_id", playerId)
    .eq("slug", learningPathQuestSlug(path.slug, stepSlug, path.version))
    .maybeSingle()
    .overrideTypes<GuidedQuestRow, { merge: false }>();
  if (error) throw new Error(`Could not open this Learning Path Quest: ${error.message}`);
  if (data && !matchesStep(data, path, stepSlug))
    throw new Error("The saved Quest belongs to another activity.");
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

  const quest = buildPathQuest(path, step, crypto.randomUUID());
  try {
    const journey = await saveGeneratedQuestJourney(client, quest, "START");
    if (journey.questId !== quest.identity.id || journey.playerId !== playerId)
      throw new Error("The saved Learning Path Quest could not be confirmed.");
    return journey.questId;
  } catch (error) {
    // A concurrent open can win the database's unique (player_id, slug) race.
    // Also recover if the transaction succeeded but its response was lost.
    const saved = await existingStepQuest(client, playerId, path, step.slug);
    if (saved) return saved;
    throw error;
  }
}
