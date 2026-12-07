import { parseWorkbookDocument, type WorkbookDocumentV1 } from "./document-v1";

export type WorkbookNoteIntent = { pageId: string; requestId: string; text: string };

export function appendWorkbookPracticeNote(
  document: WorkbookDocumentV1,
  { requestId, text }: Pick<WorkbookNoteIntent, "requestId" | "text">,
) {
  const note = text.trim();
  if (!note) throw new Error("Write a practice note first.");
  if (document.blocks.some((block) => block.id === requestId)) return document;
  return parseWorkbookDocument({
    ...document,
    blocks: [
      ...document.blocks,
      {
        id: requestId,
        version: 1,
        type: "paragraph",
        content: [{ text: note }],
      },
    ],
  });
}
