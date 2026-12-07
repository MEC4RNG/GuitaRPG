import type { QuestJourneyStage } from "./journey-runtime";

export type WorkspaceView = "support" | "notes" | "reference";
export type WorkspaceStagePreference = {
  view?: WorkspaceView;
  panelOpen?: boolean;
  skillKey?: string;
  pageId?: string | null;
  mode?: "edit" | "display";
};

export type WorkspacePreferences = {
  version: 1;
  referencePageId: string | null;
  stages: Partial<Record<QuestJourneyStage, WorkspaceStagePreference>>;
};

const defaults: Record<QuestJourneyStage, WorkspaceView> = {
  MAP: "support",
  EXPLORE: "notes",
  CRAFT: "reference",
};

export function defaultWorkspaceView(stage: QuestJourneyStage): WorkspaceView {
  return defaults[stage];
}

export function emptyWorkspacePreferences(): WorkspacePreferences {
  return { version: 1, referencePageId: null, stages: {} };
}

function workspaceKey(playerId: string, questId: string) {
  return JSON.stringify(["sound-uncharted:workspace:v1", playerId, questId]);
}

function pageId(value: unknown): string | null {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
    ? value
    : null;
}

function parseStage(value: unknown, stage: QuestJourneyStage): WorkspaceStagePreference {
  if (!value || typeof value !== "object") return {};
  const input = value as Record<string, unknown>;
  const parsed: WorkspaceStagePreference = {};
  if (
    input.view === "support" ||
    input.view === "reference" ||
    (input.view === "notes" && stage !== "MAP")
  )
    parsed.view = input.view;
  if (typeof input.panelOpen === "boolean") parsed.panelOpen = input.panelOpen;
  if (typeof input.skillKey === "string" && /^[\w:.-]{1,128}$/.test(input.skillKey))
    parsed.skillKey = input.skillKey;
  if (stage !== "MAP") {
    if ("pageId" in input) parsed.pageId = pageId(input.pageId);
    if (input.mode === "edit" || input.mode === "display") parsed.mode = input.mode;
  }
  return parsed;
}

export function readWorkspacePreferences(
  storage: Pick<Storage, "getItem">,
  playerId: string,
  questId: string,
): WorkspacePreferences {
  const empty = emptyWorkspacePreferences();
  try {
    const raw = JSON.parse(storage.getItem(workspaceKey(playerId, questId)) ?? "null");
    if (raw?.version !== 1) return empty;
    return {
      version: 1,
      referencePageId: pageId(raw.referencePageId),
      stages: {
        MAP: parseStage(raw.stages?.MAP, "MAP"),
        EXPLORE: parseStage(raw.stages?.EXPLORE, "EXPLORE"),
        CRAFT: parseStage(raw.stages?.CRAFT, "CRAFT"),
      },
    };
  } catch {
    return empty;
  }
}

export function writeWorkspacePreferences(
  storage: Pick<Storage, "setItem">,
  playerId: string,
  questId: string,
  state: WorkspacePreferences,
) {
  try {
    storage.setItem(workspaceKey(playerId, questId), JSON.stringify(state));
  } catch {
    // The mounted workspace can still keep the preferences in memory.
  }
}
