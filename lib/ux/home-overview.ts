import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { resolvePathQuest } from "@/lib/learning-paths/catalog";
import { readRpgJourneyRows, type QuestLibraryClient } from "@/lib/quest/library-repository";
import { parseQuest } from "@/lib/quest/runtime";
import { journeyStageContent } from "@/lib/quest/journey-presentation";
import type { QuestJourneyStage } from "@/lib/quest/journey-runtime";
import { readCharacterProgression, type ProgressionReadClient } from "@/lib/progression/repository";
import type { CharacterProgressionView } from "@/lib/progression/read-model";
import {
  readRankedRecommendationsV1,
  type TrainingCandidateReadClient,
} from "@/lib/training/repository";
import { trainingPresentationV1 } from "@/lib/training/presentation-v1";
import {
  readProfileSnapshot,
  type ProfileClient,
  type ProfileSnapshot,
} from "@/lib/profile/repository";
import { CODEX_ENTRIES, type CodexEntry } from "@/lib/codex/catalog-v1";
import { readHomeLearningPath, type HomeLearningPath } from "./home-learning-path";

type Client = ReturnType<typeof createBrowserSupabaseClient>;
type Identity = { id: string; is_anonymous?: boolean };
type NextAction = {
  title: string;
  detail: string;
  label: string;
  href: string;
} & ({ kind: "quest"; stage: QuestJourneyStage } | { kind: "session" | "quick" });
type WorkbookSummary = { id: string; title: string; kind: string; updated_at: string };
type TrainingSummary = ReturnType<typeof trainingPresentationV1>;
type RecentQuest = {
  id: string;
  title: string;
  skill: string;
  stage: QuestJourneyStage;
  status: string;
};
type HomeCodexEntry = Pick<CodexEntry, "name" | "definition" | "href" | "kind">;

export function pickHomeCodexEntry(random = Math.random()): HomeCodexEntry {
  const entries = CODEX_ENTRIES.filter(
    (entry) => entry.kind === "SKILL" || entry.kind === "CONCEPT",
  );
  const entry =
    entries[Math.min(entries.length - 1, Math.max(0, Math.floor(random * entries.length)))]!;
  return { name: entry.name, definition: entry.definition, href: entry.href, kind: entry.kind };
}

export type HomeOverview =
  | { kind: "visitor" }
  | { kind: "setup" }
  | {
      kind: "player";
      name: string;
      anonymous: boolean;
      action: NextAction;
      training: TrainingSummary | null;
      progress: CharacterProgressionView | null;
      workbooks: WorkbookSummary[] | null;
      recentQuests: RecentQuest[] | null;
      preferences: ProfileSnapshot | null;
      learningPath: HomeLearningPath | null;
      codex: HomeCodexEntry;
    };

export function chooseHomeAction(
  session: { id: string; status: "ACTIVE" | "PAUSED"; title: string } | null,
  quest: {
    id: string;
    title: string;
    stage: QuestJourneyStage;
    skill: string;
    active: boolean;
  } | null,
): NextAction {
  if (session)
    return {
      kind: "session",
      title: session.title,
      detail: session.status === "PAUSED" ? "Practice paused" : "Practice in progress",
      label: "Resume Session",
      href: `/session/${session.id}`,
    };
  if (quest)
    return {
      kind: "quest",
      stage: quest.stage,
      title: quest.title,
      detail: quest.skill,
      label: quest.active
        ? `Continue in ${journeyStageContent[quest.stage].label}`
        : "Open saved Quest",
      href: `/quest/${quest.id}`,
    };
  return {
    kind: "quick",
    title: "Your next musical discovery",
    detail: "Choose a focused challenge to begin your practice.",
    label: "Quick Quest",
    href: "/generate",
  };
}

async function verifiedIdentity(client: Client): Promise<Identity | null> {
  const { data, error } = await client.auth.getUser();
  if (error && error.name !== "AuthSessionMissingError") throw new Error("Identity unavailable");
  return data.user;
}

async function questTitle(client: Client, id: string) {
  const response = await client.from("quests").select("resolved_snapshot").eq("id", id).single();
  if (response.error || !response.data) throw new Error("Quest unavailable");
  return parseQuest(response.data.resolved_snapshot);
}

async function readAction(client: Client, owner: string) {
  // Query open Sessions independently of journey recency, including legacy quests.
  const sessions = await client
    .from("practice_sessions")
    .select("id,quest_id,status")
    .eq("player_id", owner)
    .in("status", ["ACTIVE", "PAUSED"])
    .order("started_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1);
  if (sessions.error) throw new Error("Session status unavailable");
  const session = sessions.data?.[0];
  if (session) {
    const quest = await questTitle(client, session.quest_id);
    const title = resolvePathQuest(quest)?.step.title ?? quest.identity.title;
    return chooseHomeAction({ id: session.id, status: session.status, title }, null);
  }
  // Do not ensure or create journey overlays from Home. Existing library retains that authority.
  for (const status of ["ACTIVE", "SAVED"] as const) {
    const { rows } = await readRpgJourneyRows(client as unknown as QuestLibraryClient, {
      limit: 1,
      owner,
      statuses: [status],
    });
    const row = rows[0];
    if (row) {
      const quest = await questTitle(client, row.quest_id);
      if (!(row.current_stage in journeyStageContent)) throw new Error("Quest stage unavailable");
      return chooseHomeAction(null, {
        id: row.quest_id,
        title: quest.identity.title,
        stage: row.current_stage as QuestJourneyStage,
        skill: quest.execution.primary_skill.name,
        active: status === "ACTIVE",
      });
    }
  }
  return chooseHomeAction(null, null);
}

async function readWorkbookMetadata(client: Client, owner: string): Promise<WorkbookSummary[]> {
  const response = await client
    .from("player_workbooks")
    .select("id,title,kind,updated_at")
    .eq("player_id", owner)
    .is("archived_at", null)
    .order("updated_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(3);
  if (response.error) throw new Error("Workbook metadata unavailable");
  return response.data ?? [];
}

async function readRecentHomeQuests(client: Client, owner: string): Promise<RecentQuest[]> {
  const { rows } = await readRpgJourneyRows(client as unknown as QuestLibraryClient, {
    limit: 3,
    owner,
    statuses: ["ACTIVE", "SAVED", "CONCLUDED"],
  });
  if (!rows.length) return [];
  const snapshots = await client
    .from("quests")
    .select("id,resolved_snapshot")
    .in(
      "id",
      rows.map((row) => row.quest_id),
    );
  if (snapshots.error) throw new Error("Quest snapshots unavailable");
  const byId = new Map(
    (snapshots.data ?? []).map((row) => [row.id, parseQuest(row.resolved_snapshot)]),
  );
  return rows.map((row) => {
    const quest = byId.get(row.quest_id);
    if (!quest || !(row.current_stage in journeyStageContent)) throw new Error("Quest unavailable");
    return {
      id: row.quest_id,
      title: quest.identity.title,
      skill: quest.execution.primary_skill.name,
      stage: row.current_stage as QuestJourneyStage,
      status:
        row.lifecycle_status === "ACTIVE"
          ? "In progress"
          : row.lifecycle_status === "SAVED"
            ? "Saved"
            : "Concluded",
    };
  });
}

function valueOrNull<T>(result: PromiseSettledResult<T>): T | null {
  return result.status === "fulfilled" ? result.value : null;
}

/** Owner-scoped projection. No creation, progression writes, or draft hydration on render. */
export async function readHomeOverview(client: Client): Promise<HomeOverview> {
  const identity = await verifiedIdentity(client);
  if (!identity) return { kind: "visitor" };
  const profile = await client
    .from("player_profiles")
    .select("display_name,onboarding_status")
    .eq("player_id", identity.id)
    .maybeSingle();
  if (profile.error) throw new Error("Player profile unavailable");
  if (!profile.data || profile.data.onboarding_status !== "COMPLETE") return { kind: "setup" };
  const action = await readAction(client, identity.id);
  const [training, progress, workbooks, recentQuests, preferences, learningPath] =
    await Promise.allSettled([
      readRankedRecommendationsV1(
        client as unknown as TrainingCandidateReadClient,
        new Date().toISOString(),
        { refreshReadiness: false },
      ).then(trainingPresentationV1),
      readCharacterProgression(client as unknown as ProgressionReadClient),
      readWorkbookMetadata(client, identity.id),
      readRecentHomeQuests(client, identity.id),
      readProfileSnapshot(client as unknown as ProfileClient),
      readHomeLearningPath(client, identity.id),
    ]);
  if ((await verifiedIdentity(client))?.id !== identity.id) throw new Error("Player changed");
  return {
    kind: "player",
    name: profile.data.display_name ?? "",
    anonymous: Boolean(identity.is_anonymous),
    action,
    training: valueOrNull(training),
    progress: valueOrNull(progress),
    workbooks: valueOrNull(workbooks),
    recentQuests: valueOrNull(recentQuests),
    preferences: valueOrNull(preferences),
    learningPath: valueOrNull(learningPath),
    codex: pickHomeCodexEntry(),
  };
}
