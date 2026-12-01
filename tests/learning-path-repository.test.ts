import { createClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { TRIAD_NAVIGATOR as path } from "@/lib/learning-paths/catalog";
import { learningPathQuestSlug } from "@/lib/learning-paths/identity";
import { openLearningPathStep, readLearningPathProgress } from "@/lib/learning-paths/repository";
import type { QuestPersistenceInput } from "@/lib/quest/runtime";

const owner = "10000000-0000-4000-8000-000000000001";
const questId = "20000000-0000-4000-8000-000000000001";
const step = (index: number) => path.steps[index];
function row(index: number, id = questId) {
  return {
    id,
    slug: learningPathQuestSlug(path.slug, step(index).slug, path.version),
    metadata: {
      learning_path_slug: path.slug,
      learning_path_version: path.version,
      learning_path_step_slug: step(index).slug,
    },
  };
}
function playerClient(handle: (url: URL, req: Request) => Response | Promise<Response>) {
  const client = createClient("https://test.invalid", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: async (input, init) => {
        const request = new Request(input, init);
        return handle(new URL(request.url), request);
      },
    },
  });
  vi.spyOn(client.auth, "getUser").mockResolvedValue({
    data: {
      user: {
        id: owner,
        app_metadata: {},
        user_metadata: {},
        aud: "authenticated",
        created_at: "",
      },
    },
    error: null,
  });
  return client;
}

describe("Learning Path Quest persistence", () => {
  it("reads the owner's guided Quests and credits each step only for a saved clear", async () => {
    const client = playerClient((url) => {
      expect(url.pathname).toBe("/rest/v1/quests");
      expect(url.searchParams.get("player_id")).toBe(`eq.${owner}`);
      expect(url.searchParams.get("slug")).toContain(row(0).slug);
      expect(url.searchParams.get("quest_results.outcome")).toBe("eq.CLEARED");
      expect(url.searchParams.get("quest_results.limit")).toBe("1");
      return Response.json([
        { ...row(0), quest_results: [{ outcome: "CLEARED" }, { outcome: "CLEARED" }] },
        { ...row(1, "second"), quest_results: [] },
        { ...row(2), metadata: {}, quest_results: [{ outcome: "CLEARED" }] },
        { ...row(3), metadata: row(4).metadata, quest_results: [{ outcome: "CLEARED" }] },
      ]);
    });
    await expect(readLearningPathProgress(client, owner, path)).resolves.toEqual({
      [step(0).slug]: { questId, cleared: true },
      [step(1).slug]: { questId: "second", cleared: false },
    });
  });

  it("opens a new canonical authored Journey without starting a Session", async () => {
    const client = playerClient(async (url, req) => {
      if (url.pathname === "/rest/v1/quests") return Response.json([]);
      expect(url.pathname).toBe("/rest/v1/rpc/save_generated_quest_journey");
      const payload = (await req.json()) as { p_mode: string; p_quest: QuestPersistenceInput };
      const snapshot = payload.p_quest.resolved_snapshot;
      expect(payload.p_mode).toBe("START");
      expect(snapshot.identity.slug).toBe(row(0).slug);
      expect(snapshot.metadata).toMatchObject(row(0).metadata);
      return Response.json({
        quest_id: snapshot.identity.id,
        player_id: owner,
        schema_version: 1,
        lifecycle_status: "ACTIVE",
        current_stage: "MAP",
        last_worked_at: "2026-12-01",
        created_at: "2026-12-01",
        updated_at: "2026-12-01",
      });
    });
    await expect(openLearningPathStep(client, owner, path, step(0))).resolves.toMatch(
      /^[0-9a-f-]{36}$/,
    );
  });

  it("resumes the existing immutable Quest without touching Journey or practice state", async () => {
    const client = playerClient((url, req) => {
      expect(req.method).toBe("GET");
      expect(url.pathname).toBe("/rest/v1/quests");
      expect(url.searchParams.get("slug")).toBe(`eq.${row(0).slug}`);
      expect(url.searchParams.get("player_id")).toBe(`eq.${owner}`);
      return Response.json([row(0)]);
    });
    await expect(openLearningPathStep(client, owner, path, step(0))).resolves.toBe(questId);
  });

  it("resolves concurrent opens to the Quest that won the database's unique owner/slug key", async () => {
    let created = false;
    const client = playerClient((url) => {
      if (url.pathname === "/rest/v1/quests") return Response.json(created ? [row(0)] : []);
      expect(url.pathname).toBe("/rest/v1/rpc/save_generated_quest_journey");
      created = true;
      return Response.json({ code: "23505", message: "duplicate key" }, { status: 409 });
    });
    await expect(openLearningPathStep(client, owner, path, step(0))).resolves.toBe(questId);
  });

  it("refuses a stale Player identity before requesting a Quest", async () => {
    const handle = vi.fn(() => Response.json([]));
    const client = playerClient(handle);
    await expect(openLearningPathStep(client, "another-player", path, step(0))).rejects.toThrow(
      "session changed",
    );
    expect(handle).not.toHaveBeenCalled();
  });

  it("surfaces a failed read and an unconfirmed save", async () => {
    const failed = playerClient(() =>
      Response.json({ message: "read unavailable" }, { status: 403 }),
    );
    await expect(readLearningPathProgress(failed, owner, path)).rejects.toThrow("read unavailable");
    const unsaved = playerClient((url) =>
      url.pathname === "/rest/v1/quests"
        ? Response.json([])
        : Response.json({ message: "persistence unavailable" }, { status: 403 }),
    );
    await expect(openLearningPathStep(unsaved, owner, path, step(0))).rejects.toThrow(
      "persistence unavailable",
    );
  });
});
