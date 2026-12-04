import { LEARNING_PATHS, type LearningPath } from "@/lib/learning-paths/catalog";
import { learningObjectiveHref, learningPathHref } from "@/lib/learning-paths/href";
import {
  canOpenLearningObjective,
  readLearningPathProgress,
  type LearningPathProgress,
} from "@/lib/learning-paths/repository";
import type { createBrowserSupabaseClient } from "@/lib/supabase/client";

type Client = ReturnType<typeof createBrowserSupabaseClient>;
type PathProgress = { path: LearningPath; progress: LearningPathProgress };
type LearningActivity = { quest_id: string; last_worked_at: string | null };

export function selectHomeLearningPath(
  paths: readonly PathProgress[],
  activities: readonly LearningActivity[],
) {
  const recentAt = new Map(
    activities.map((activity) => [activity.quest_id, activity.last_worked_at]),
  );
  const candidates = paths.flatMap(({ path, progress }) => {
    const started = path.steps.filter((step) => Boolean(progress[step.slug]));
    if (!started.length) return [];

    const recent = started.toSorted((left, right) =>
      (recentAt.get(progress[right.slug].questId) ?? "").localeCompare(
        recentAt.get(progress[left.slug].questId) ?? "",
      ),
    );
    const objective =
      recent.find((step) => !progress[step.slug].cleared) ??
      path.steps.find(
        (step) => !progress[step.slug]?.cleared && canOpenLearningObjective(step, progress),
      );
    if (!objective) return [];

    const latest = recent[0]!;
    const latestProgress = progress[latest.slug];
    return [
      {
        title: path.title,
        href: learningPathHref(path.slug),
        objective: {
          title: objective.title,
          href: learningObjectiveHref(path.slug, objective.slug),
          opened: Boolean(progress[objective.slug]),
        },
        completed: started.filter((step) => progress[step.slug].cleared).length,
        total: path.steps.length,
        recent: {
          title: latest.title,
          href: learningObjectiveHref(path.slug, latest.slug),
          cleared: latestProgress.cleared,
          at: recentAt.get(latestProgress.questId) ?? null,
        },
      },
    ];
  });
  return (
    candidates.toSorted((left, right) =>
      (right.recent.at ?? "").localeCompare(left.recent.at ?? ""),
    )[0] ?? null
  );
}

export type HomeLearningPath = NonNullable<ReturnType<typeof selectHomeLearningPath>>;

/** Read progress and recency against the same verified Player, without creating journeys. */
export async function readHomeLearningPath(client: Client, owner: string) {
  const paths = await Promise.all(
    LEARNING_PATHS.map(async (path) => ({
      path,
      progress: await readLearningPathProgress(client, owner, path),
    })),
  );
  const questIds = paths.flatMap(({ progress }) =>
    Object.values(progress).map(({ questId }) => questId),
  );
  if (!questIds.length) return null;
  const { data, error } = await client
    .from("player_quest_journeys")
    .select("quest_id,last_worked_at")
    .eq("player_id", owner)
    .in("quest_id", questIds)
    .overrideTypes<LearningActivity[], { merge: false }>();
  if (error) return selectHomeLearningPath(paths, []);
  return selectHomeLearningPath(paths, data ?? []);
}
