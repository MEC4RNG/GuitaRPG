import { createClient } from "@supabase/supabase-js";
import { expect, it } from "vitest";

import { buildPathQuest, FIRST_NOTES } from "@/lib/learning-paths/catalog";
import { generateQuickQuest } from "@/lib/quest/generator";
import {
  readQuestLibraryPage,
  readRpgJourneyRows,
  type QuestLibraryClient,
} from "@/lib/quest/library-repository";

const owner = "10000000-0000-4000-8000-000000000001";
const storedAt = "2026-12-01T15:00:00.000Z";

function journey(index: number, objective: boolean) {
  const id = `20000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
  const quest = objective
    ? buildPathQuest(FIRST_NOTES, FIRST_NOTES.steps[0], id)
    : generateQuickQuest({ id }).quest;
  return {
    quest_id: id,
    player_id: owner,
    schema_version: 1,
    lifecycle_status: "ACTIVE",
    current_stage: "MAP",
    last_worked_at: storedAt,
    created_at: storedAt,
    updated_at: storedAt,
    quest: {
      slug: quest.identity.slug,
      origin: quest.identity.origin,
      generation_mode: quest.purpose.generation_mode,
      metadata: quest.metadata,
      resolved_snapshot: quest,
    },
  };
}

it("scans past Objectives before counting RPG pages and keeps the first omitted Quest at the cursor", async () => {
  // Place the continuation beyond the first raw batch, interspersed with Objectives.
  const rows = Array.from({ length: 25 }, (_, index) =>
    journey(index, index !== 1 && index !== 4 && index !== 23),
  );
  const offsets: number[] = [];
  const writes: string[] = [];
  const client = createClient("https://test.invalid", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: async (input, init) => {
        const request = new Request(input, init);
        const url = new URL(request.url);
        const table = url.pathname.split("/").at(-1);
        if (request.method === "POST") writes.push(table!);
        switch (table) {
          case "ensure_player_quest_journeys":
            return Response.json(0);
          case "read_player_quest_session_summaries":
            return Response.json([]);
          case "quests":
            return Response.json(
              rows
                .filter((row) => url.searchParams.get("id")?.includes(row.quest_id))
                .map((row) => ({
                  id: row.quest_id,
                  resolved_snapshot: row.quest.resolved_snapshot,
                })),
            );
          case "player_quest_journeys": {
            const offset = Number(url.searchParams.get("offset"));
            const limit = Number(url.searchParams.get("limit"));
            offsets.push(offset);
            expect(url.searchParams.get("select")).toContain(
              "quest:quests!inner(slug,origin,generation_mode,metadata)",
            );
            if (url.searchParams.has("player_id")) {
              expect(url.searchParams.get("player_id")).toBe(`eq.${owner}`);
              expect(url.searchParams.get("lifecycle_status")).toBe("in.(ACTIVE)");
            }
            return Response.json(rows.slice(offset, offset + limit));
          }
          default:
            throw new Error(`Unexpected request: ${url.pathname}`);
        }
      },
    },
  }) as unknown as QuestLibraryClient;
  const first = await readQuestLibraryPage(client, { limit: 2 });
  expect(first.items.map((row) => row.questId)).toEqual([rows[1].quest_id, rows[4].quest_id]);
  expect(first.nextOffset).toBe(23);
  const last = await readQuestLibraryPage(client, { offset: first.nextOffset!, limit: 2 });
  expect(last.items.map((row) => row.questId)).toEqual([rows[23].quest_id]);
  expect(last.nextOffset).toBeNull();
  expect(offsets).toEqual([0, 21, 23]);

  writes.length = 0;
  const recent = await readRpgJourneyRows(client, { limit: 1, owner, statuses: ["ACTIVE"] });
  expect(recent.rows.map((row) => row.quest_id)).toEqual([rows[1].quest_id]);
  expect(writes).toEqual([]);
});
