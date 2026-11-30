import { describe, expect, it } from "vitest";
import { starterWorkbookDocument } from "@/lib/workbook/document-v1";
import {
  pageReferenceDocument,
  partitionWorkbookPages,
  referencedPageId,
} from "@/lib/workbook/page-reference";
import { type WorkbookPageRow } from "@/lib/workbook/repository";

const originalId = "06d7431f-74a0-455c-bffa-febe68c094a6";
const missingId = "16475ed1-b227-4edb-beca-7070dfd40b1b";
const document = starterWorkbookDocument();
const original: WorkbookPageRow = {
  id: originalId,
  workbook_id: "home",
  title: "Frère Jacques",
  position: 1,
  document,
  revision: 4,
  created_at: "2026-11-28T00:00:00Z",
  updated_at: "2026-11-29T00:00:00Z",
};
const reference = (target = originalId): WorkbookPageRow => ({
  ...original,
  id: crypto.randomUUID(),
  workbook_id: "practice",
  document: pageReferenceDocument(target),
});

describe("Workbook Page references", () => {
  it("resolves the latest canonical Page once and leaves its home and revision intact", () => {
    const secondHome = { ...reference(), workbook_id: "songbook" };
    const page = { ...original, title: "A four-note answer", revision: 5 };
    const library = partitionWorkbookPages([reference(), secondHome, page, reference()]);
    expect(library.pages).toEqual([page]);
    expect(library.pageLinks).toEqual([
      { workbookId: "practice", pageId: originalId },
      { workbookId: "songbook", pageId: originalId },
    ]);
  });

  it("ignores references to a missing original, another reference, and the home Workbook", () => {
    const link = reference();
    const nested = reference(link.id);
    expect(
      partitionWorkbookPages([
        reference(missingId),
        nested,
        link,
        original,
        { ...reference(), workbook_id: "home" },
      ]),
    ).toEqual({
      pages: [original],
      pageLinks: [{ workbookId: "practice", pageId: originalId }],
    });
  });

  it("never classifies a note, a mixed document, or another V1 extension as a Page reference", () => {
    const link = reference();
    const [block] = link.document.blocks;
    expect(referencedPageId(document)).toBeNull();
    expect(referencedPageId({ ...document, blocks: [block, ...document.blocks] })).toBeNull();
    expect(
      referencedPageId({
        ...document,
        blocks: [
          {
            id: "activity",
            type: "unsupported",
            version: 1,
            original: { type: "codex_activity", version: 1, pageId: originalId },
          },
        ],
      }),
    ).toBeNull();
    expect(() => pageReferenceDocument("not a page ID")).toThrow();
  });
});
