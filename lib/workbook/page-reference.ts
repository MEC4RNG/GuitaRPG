import { createId, parseWorkbookDocument, type WorkbookDocumentV1 } from "./document-v1";
import type { WorkbookPageRow } from "./repository";

export type WorkbookPageLink = { workbookId: string; pageId: string };

const referenceType = "workbook_page_reference";
const pageIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** V1 extension block, persisted in the same lossless envelope as saved Codex activities. */
export function pageReferenceDocument(pageId: string): WorkbookDocumentV1 {
  if (!pageIdPattern.test(pageId)) throw new Error("Choose an existing Page.");
  return parseWorkbookDocument({
    type: "GUITARPG_WORKBOOK_DOCUMENT_V1",
    schema_version: 1,
    blocks: [{ id: createId(), version: 1, type: referenceType, pageId }],
  });
}

export function referencedPageId(document: WorkbookDocumentV1): string | null {
  if (document.blocks.length !== 1) return null;
  const [block] = document.blocks;
  if (block.type !== "unsupported" || block.version !== 1) return null;
  const value = block.original;
  if (
    !value ||
    typeof value !== "object" ||
    !("type" in value) ||
    value.type !== referenceType ||
    !("version" in value) ||
    value.version !== 1 ||
    !("pageId" in value) ||
    typeof value.pageId !== "string" ||
    !pageIdPattern.test(value.pageId)
  )
    return null;
  return value.pageId.toLowerCase();
}

/** Resolve only against original Pages visible to this Player. Concurrent references appear once. */
export function partitionWorkbookPages(rows: WorkbookPageRow[]) {
  const pages: WorkbookPageRow[] = [];
  const references: WorkbookPageLink[] = [];
  for (const row of rows) {
    const document = parseWorkbookDocument(row.document);
    const pageId = referencedPageId(document);
    if (pageId) references.push({ workbookId: row.workbook_id, pageId });
    else pages.push({ ...row, document });
  }
  const originals = new Map(pages.map((page) => [page.id, page]));
  const seen = new Set<string>();
  const pageLinks = references.filter(({ pageId, workbookId }) => {
    const source = originals.get(pageId);
    const key = `${pageId}/${workbookId}`;
    if (!source || source.workbook_id === workbookId || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { pages, pageLinks };
}
