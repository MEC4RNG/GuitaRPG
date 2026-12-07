import { expect, it } from "vitest";

import { emptyTabBlock, starterWorkbookDocument } from "@/lib/workbook/document-v1";
import { appendWorkbookPracticeNote } from "@/lib/workbook/practice-note";

it("appends one practice paragraph without replacing structured musical blocks", () => {
  const base = starterWorkbookDocument();
  const document = { ...base, blocks: [...base.blocks, emptyTabBlock()] };
  const requestId = "b1ae0db1-91ef-485a-bb03-81a4ae8a7821";
  const note = "  Play the top string again.\nListen for the open note.  ";
  const saved = appendWorkbookPracticeNote(document, { requestId, text: note });
  expect(saved.blocks.slice(0, -1)).toEqual(document.blocks);
  expect(saved.blocks.at(-1)).toEqual({
    id: requestId,
    version: 1,
    type: "paragraph",
    content: [{ text: "Play the top string again.\nListen for the open note." }],
  });
  expect(document.blocks).toHaveLength(base.blocks.length + 1);
  expect(appendWorkbookPracticeNote(saved, { requestId, text: note })).toBe(saved);
});

it("rejects blank observations before creating a new Workbook block", () => {
  expect(() =>
    appendWorkbookPracticeNote(starterWorkbookDocument(), { requestId: "note", text: " \n " }),
  ).toThrow("Write a practice note first.");
});
