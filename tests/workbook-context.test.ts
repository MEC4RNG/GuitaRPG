import { describe, expect, it, vi } from "vitest";

import {
  parseStandaloneWorkbookTarget,
  parseWorkbookRouteContext,
  workbookContextHref,
} from "@/lib/workbook/context";
import {
  assignExploreModulePage,
  attachExploreModulePage,
  attachWorkbookContext,
  detachWorkbookContext,
  saveExploreModuleOrder,
  type WorkbookClient,
} from "@/lib/workbook/repository";

const quest = "11111111-1111-4111-8111-111111111111";
const page = "22222222-2222-4222-8222-222222222222";
const workbook = "aa33aa33-3333-4333-8333-333333333333";

describe("standalone Workbook links", () => {
  it("accepts one Workbook ID and preserves existing page and context targets", () => {
    expect(parseStandaloneWorkbookTarget({ workbook: workbook.toUpperCase() })).toEqual({
      kind: "workbook",
      id: workbook,
    });
    expect(parseStandaloneWorkbookTarget({ workbook, page })).toEqual({ kind: "page", id: page });
    expect(parseStandaloneWorkbookTarget({ workbook, quest })).toBeNull();
    expect(parseStandaloneWorkbookTarget({ workbook, codex_module: "lesson" })).toBeNull();
    expect(parseStandaloneWorkbookTarget({ workbook: [workbook, workbook] })).toBeNull();
    expect(parseStandaloneWorkbookTarget({ workbook: "../other" })).toBeNull();
  });
});

describe("JRN-004 Workbook context", () => {
  it("accepts bounded owner context and rejects unsafe or malformed input", () => {
    expect(
      parseWorkbookRouteContext({ quest, stage: "CRAFT", relationship: "CREATED_DURING", page }),
    ).toEqual({ questId: quest, stage: "CRAFT", relationship: "CREATED_DURING", pageId: page });
    expect(
      parseWorkbookRouteContext({ quest: "../other", stage: "MAP", relationship: "REFERENCE" }),
    ).toBeNull();
    expect(
      parseWorkbookRouteContext({ quest, stage: "MASTER", relationship: "REFERENCE" }),
    ).toBeNull();
    expect(parseWorkbookRouteContext({ quest, stage: "MAP", relationship: "OWNER" })).toBeNull();
  });

  it("builds an internal Workbook URL without caller-controlled destinations", () => {
    expect(workbookContextHref(quest, "EXPLORE", "APPLIES_TO", { pageId: page })).toBe(
      `/workbooks?quest=${quest}&stage=EXPLORE&relationship=APPLIES_TO&page=${page}`,
    );
  });

  it("uses only trusted attach and detach RPCs", async () => {
    const rpc = vi.fn(async (name: string) => ({
      data: name.startsWith("attach") ? { id: "link" } : true,
      error: null,
    }));
    const client = { rpc } as unknown as WorkbookClient;
    await attachWorkbookContext(client, {
      pageId: page,
      questId: quest,
      stage: "MAP",
      relationship: "REFERENCE",
    });
    await detachWorkbookContext(client, "link");
    expect(rpc).toHaveBeenNthCalledWith(1, "attach_player_workbook_context_v1", {
      p_page_id: page,
      p_quest_id: quest,
      p_stage: "MAP",
      p_relationship: "REFERENCE",
      p_session_id: null,
    });
    expect(rpc).toHaveBeenNthCalledWith(2, "detach_player_workbook_context_v1", {
      p_link_id: "link",
    });
  });

  it("uses bounded trusted operations for Quest-scoped Explore modules", async () => {
    const rpc = vi.fn(async (name: string) => ({
      data: name.includes("order") ? ["hybrid_picking", "scale_mapping"] : { id: "link" },
      error: null,
    }));
    const client = { rpc } as unknown as WorkbookClient;
    await attachExploreModulePage(client, page, quest, "hybrid_picking");
    await assignExploreModulePage(client, "link", "scale_mapping");
    await saveExploreModuleOrder(client, quest, ["scale_mapping", "hybrid_picking"]);
    expect(rpc).toHaveBeenNthCalledWith(1, "attach_player_workbook_explore_module_v1", {
      p_page_id: page,
      p_quest_id: quest,
      p_module_key: "hybrid_picking",
    });
    expect(rpc).toHaveBeenNthCalledWith(2, "assign_player_workbook_explore_module_v1", {
      p_link_id: "link",
      p_module_key: "scale_mapping",
    });
    expect(rpc).toHaveBeenNthCalledWith(3, "save_player_quest_explore_module_order_v1", {
      p_quest_id: quest,
      p_module_keys: ["scale_mapping", "hybrid_picking"],
    });
  });
});
