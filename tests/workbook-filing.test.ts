import { describe, it, expect, vi } from "vitest";
import { starterWorkbookDocument } from "@/lib/workbook/document-v1";
import { addPageLink, makePageVariation, removePageLink } from "@/lib/workbook/page-library";
import { pageReferenceDocument } from "@/lib/workbook/page-reference";
import type { WorkbookClient } from "@/lib/workbook/repository";

const id = "1fd7384d-c8a7-4d63-89be-51a9ae95ed80";
const source = {
  id,
  workbook_id: "home",
  title: "Open string",
  document: starterWorkbookDocument(),
  player_workbooks: { archived_at: null },
};
const reference = { id: "reference", document: pageReferenceDocument(id) };

function fixture({ linked = false, recorded = false, archived = false } = {}) {
  const variation = { ...source, id: "variation", workbook_id: "dest", title: "On one string" };
  const rpc = vi.fn(async () => ({
    data: variation,
    error: null,
  }));
  const from = vi.fn((table: string) => {
    const filters: Record<string, unknown> = {};
    const first = () => {
      if (table === "player_workbook_page_revisions")
        return recorded ? { page_id: "variation" } : null;
      if (table === "player_workbooks")
        return { id: "dest", archived_at: archived ? "2026-01-01" : null };
      return filters.id === "variation" ? variation : source;
    };
    const query = {
      select: () => query,
      eq: (column: string, value: unknown) => {
        filters[column] = value;
        return query;
      },
      order: async () => ({ data: linked ? [reference] : [], error: null }),
      maybeSingle: async () => ({ data: first(), error: null }),
    };
    return query;
  });
  const client = {
    rpc,
    from,
    auth: { getUser: async () => ({ data: { user: { id: "owner" } }, error: null }) },
  } as unknown as WorkbookClient;
  return { client, rpc, variation };
}

describe("Page filing operations", () => {
  it("reuses an existing link and removes only its reference record", async () => {
    const { client, rpc } = fixture({ linked: true });
    await addPageLink(client, id, "dest");
    expect(rpc).not.toHaveBeenCalled();
    await removePageLink(client, id, "dest");
    expect(rpc).toHaveBeenCalledExactlyOnceWith("delete_player_workbook_page_v1", {
      p_page_id: "reference",
    });
  });

  it("recovers an acknowledged variation when the save is retried", async () => {
    const { client, rpc, variation } = fixture({ recorded: true });
    await expect(
      makePageVariation(client, id, "dest", "stable-id", "Renamed locally"),
    ).resolves.toEqual(variation);
    expect(rpc).not.toHaveBeenCalled();
    await expect(makePageVariation(client, id, "different-book", "stable-id")).rejects.toThrow(
      /different Workbook/,
    );
  });

  it("copies the accepted musical content into the chosen destination, using the same request ID", async () => {
    const { client, rpc } = fixture();
    await makePageVariation(client, id, "dest", "stable-id", "An answer");
    expect(rpc).toHaveBeenCalledExactlyOnceWith("create_player_workbook_page_v1", {
      p_workbook_id: "dest",
      p_title: "An answer",
      p_document: source.document,
      p_request_id: "stable-id",
    });
  });

  it("refuses writing into an archived Workbook or linking back into the home Workbook", async () => {
    const archived = fixture({ archived: true });
    await expect(addPageLink(archived.client, id, "dest")).rejects.toThrow(/active destination/);
    await expect(makePageVariation(archived.client, id, "dest", "request")).rejects.toThrow(
      /active destination/,
    );
    expect(archived.rpc).not.toHaveBeenCalled();
    const active = fixture();
    await expect(addPageLink(active.client, id, source.workbook_id)).rejects.toThrow(
      /home Workbook/,
    );
    expect(active.rpc).not.toHaveBeenCalled();
  });
});
