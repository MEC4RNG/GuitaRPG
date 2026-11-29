import { describe, expect, it, vi } from "vitest";
import { arpeggioWorkbookDocument, readWorkbookArpeggio } from "@/lib/workbook/arpeggio-phrase";
import {
  workbookSaveChoices,
  createWorkbookSavePage,
  findWorkbookSave,
  finishWorkbookSave,
  type WorkbookPageIntent,
} from "@/lib/workbook/save-page";
import {
  readWorkbookSnapshot,
  type WorkbookClient,
  type WorkbookPageRow,
} from "@/lib/workbook/repository";

const phrase: Parameters<typeof arpeggioWorkbookDocument>[0] = {
  root: "C",
  quality: "major",
  tuning: "drop_d",
  subdivision: "eighth",
  loop: true,
  bpm: 96,
  steps: [
    { stringNumber: 5, fret: 15 },
    { stringNumber: 4, fret: 14 },
    { stringNumber: 5, fret: 15 },
  ],
};

const intent: WorkbookPageIntent = {
  ownerId: "player",
  requestId: "a403ecc3-75f5-4e56-9c87-0334ac80a242",
  pageTitle: "Opening sweep",
  workbookId: "workbook",
  workbookTitle: "Practice",
  document: arpeggioWorkbookDocument(phrase),
};

const page: WorkbookPageRow = {
  id: "new-page",
  workbook_id: "workbook",
  title: intent.pageTitle,
  position: 1,
  revision: 1,
  created_at: "",
  updated_at: "",
  document: intent.document,
};

function mockClient(
  options: {
    user?: { id: string; is_anonymous?: boolean } | null;
    authError?: { name: string; message: string };
    rows?: Record<string, object[]>;
    rpc?: (
      name: string,
      parameters: Record<string, unknown>,
    ) => { data: unknown; error: { message: string; code?: string } | null };
  } = {},
) {
  const rpc = vi.fn(
    async (name: string, params: Record<string, unknown>) =>
      options.rpc?.(name, params) ?? { data: null, error: null },
  );
  const from = vi.fn((name: string) => {
    let rows = options.rows?.[name] ?? [];
    const chain = {
      select: () => chain,
      eq: (column: string, value: string) => {
        rows = rows.filter((row) => (row as Record<string, unknown>)[column] === value);
        return chain;
      },
      order: () => Promise.resolve({ data: rows, error: null }),
      maybeSingle: () => Promise.resolve({ data: rows[0] ?? null, error: null }),
    };
    return chain;
  });
  const auth = {
    getUser: async () => ({
      data: { user: options.user ?? null },
      error: options.authError ?? null,
    }),
  };
  return { client: { auth, rpc, from } as unknown as WorkbookClient, from, rpc };
}

describe("saving an arpeggio in the Player's workbooks", () => {
  it("allows a guest to choose active owned workbooks while fetching no page contents", async () => {
    const book = {
      id: "a",
      title: "Practice",
      player_id: "player",
      archived_at: null,
      kind: "WORKBOOK",
    };
    const { client, from } = mockClient({
      user: { id: "player", is_anonymous: true },
      rows: {
        player_workbooks: [
          book,
          { ...book, id: "b", kind: "QUICK_NOTES" },
          { ...book, id: "c", player_id: "other" },
          { ...book, id: "d", archived_at: "2026-11-29" },
        ],
      },
    });
    expect(await workbookSaveChoices(client)).toEqual({ ownerId: "player", books: [book] });
    expect(from).toHaveBeenCalledExactlyOnceWith("player_workbooks");
  });

  it("distinguishes an absent session from an unavailable identity service", async () => {
    const { client, from } = mockClient({
      authError: { name: "AuthSessionMissingError", message: "missing" },
    });
    await expect(workbookSaveChoices(client)).resolves.toBeNull();
    await expect(readWorkbookSnapshot(client)).resolves.toEqual({
      authenticated: false,
      anonymous: false,
      workbooks: [],
      pages: [],
    });
    expect(from).not.toHaveBeenCalled();
    const unavailable = mockClient({
      authError: { name: "AuthRetryableFetchError", message: "offline" },
    });
    await expect(workbookSaveChoices(unavailable.client)).rejects.toThrow(
      "prepare your Player session",
    );
  });

  it("appends a page to the selected workbook and preserves the exact fingering", async () => {
    const { client, rpc } = mockClient({ rpc: () => ({ data: page, error: null }) });
    const created = await createWorkbookSavePage(client, intent);
    expect(created).toEqual(page);
    expect(rpc).toHaveBeenCalledExactlyOnceWith(
      "create_player_workbook_page_v1",
      expect.objectContaining({
        p_workbook_id: intent.workbookId,
        p_title: intent.pageTitle,
        p_request_id: intent.requestId,
      }),
    );
    expect(
      readWorkbookArpeggio(rpc.mock.calls[0][1].p_document as WorkbookPageRow["document"]),
    ).toEqual(phrase);
    await finishWorkbookSave(client, intent, page);
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("stores the document in the new workbook's first page and honors its revision when naming it", async () => {
    const fresh = { ...intent, workbookId: null };
    const first = { ...page, title: "First page" };
    const { client, rpc } = mockClient({
      rpc: (name) => ({
        data:
          name === "create_player_workbook_v1"
            ? { workbook: { id: "book" }, page: first }
            : { status: "accepted", page },
        error: null,
      }),
    });
    const created = await createWorkbookSavePage(client, fresh);
    const completed = await finishWorkbookSave(client, fresh, created);
    expect(rpc).toHaveBeenNthCalledWith(
      1,
      "create_player_workbook_v1",
      expect.objectContaining({ p_title: "Practice", p_request_id: intent.requestId }),
    );
    expect(
      readWorkbookArpeggio(rpc.mock.calls[0][1].p_document as WorkbookPageRow["document"]),
    ).toEqual(phrase);
    expect(rpc).toHaveBeenNthCalledWith(
      2,
      "save_player_workbook_page_v1",
      expect.objectContaining({
        p_page_id: page.id,
        p_expected_revision: 1,
        p_title: intent.pageTitle,
      }),
    );
    expect(completed).toEqual({ pageId: page.id, title: intent.pageTitle, warning: "" });
    await finishWorkbookSave(client, fresh, { ...first, title: "Player edit", revision: 2 });
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it("reconciles a lost acknowledgement using the owner's original receipt without another creation", async () => {
    const { client, rpc } = mockClient({
      rows: {
        player_workbook_page_revisions: [
          { player_id: "other", request_id: intent.requestId, page_id: "private-page" },
          { player_id: "player", request_id: intent.requestId, page_id: page.id },
        ],
        player_workbook_pages: [{ ...page, player_id: "player" }],
      },
    });
    expect(await findWorkbookSave(client, intent)).toMatchObject({ id: page.id });
    expect(await findWorkbookSave(client, { ...intent, requestId: "missing" })).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("keeps the confirmed page available on a title conflict or transport failure", async () => {
    for (const response of [
      { data: { status: "conflict" }, error: null },
      { data: null, error: { message: "offline" } },
    ]) {
      const { client, rpc } = mockClient({ rpc: () => response });
      expect(
        await finishWorkbookSave(
          client,
          { ...intent, workbookId: null },
          { ...page, title: "First page" },
        ),
      ).toMatchObject({ pageId: page.id, warning: expect.any(String) });
      expect(rpc).toHaveBeenCalledTimes(1);
    }
  });
});
