import { describe, expect, it, vi } from "vitest";

import { getCodexEntry } from "@/lib/codex/catalog-v1";
import { readCodexV2DraftPreview } from "@/lib/codex/v2/preview";
import { hasLessonSource, lessonSourceFromModule } from "@/lib/workbook/lesson-template";
import { firstMelodyRecordingBlock } from "@/lib/workbook/reference-recording";
import type { WorkbookClient } from "@/lib/workbook/repository";
import { createWorkbookSavePage, finishWorkbookSave } from "@/lib/workbook/save-page";
import {
  codexMaterial,
  emptyWorkshopDraft,
  firstMelody,
  restoreWorkshopDraft,
  workshopDocument,
} from "@/lib/workshop/material";

describe("Workshop musical handoff", () => {
  it("keeps the original high E phrase, the explored ending, and the player's own answer distinct", () => {
    const draft = {
      ...emptyWorkshopDraft(),
      ending: 2,
      frets: [4, 2, 0, 2],
      observation: "F sharp feels unfinished.",
      answer: "Hold the last note.",
    };
    const source = workshopDocument(firstMelody, "map", draft);
    const craft = workshopDocument(firstMelody, "craft", draft);
    const phrases = craft.blocks.flatMap((block) =>
      block.type === "guitar_tab"
        ? [
            block.events.map((event) => ({
              string: event.notes[0].string_number,
              fret: event.notes[0].fret ?? 0,
            })),
          ]
        : [],
    );
    expect(phrases).toEqual(
      [
        [0, 2, 4, 0],
        [0, 2, 4, 2],
        [4, 2, 0, 2],
      ].map((frets) => frets.map((fret) => ({ string: 1, fret }))),
    );
    expect(JSON.stringify(craft)).toContain(draft.observation);
    expect(JSON.stringify(craft)).toContain(draft.answer);
    expect(source.blocks).toContainEqual(firstMelodyRecordingBlock());
    expect(craft.blocks).toContainEqual(firstMelodyRecordingBlock());
    expect(source.blocks.filter((block) => block.type === "guitar_tab")).toHaveLength(1);
    expect(JSON.stringify(source)).not.toContain(draft.observation);
  });

  it("preserves the trusted lesson source and exercises on the saved Map page", () => {
    const entry = readCodexV2DraftPreview().entries.find((item) => item.modules.length)!;
    const lesson = lessonSourceFromModule(entry, entry.modules[0]);
    const material = codexMaterial(getCodexEntry("skills", entry.slug)!, lesson);
    const doc = workshopDocument(material, "map", emptyWorkshopDraft());
    expect(hasLessonSource(doc, lesson.moduleId)).toBe(true);
    expect(doc.blocks).not.toContainEqual(firstMelodyRecordingBlock());
    expect(material.experiments[0].prompt).toContain(lesson.exercises[0].setup);
    expect(JSON.stringify(doc)).toContain(lesson.exercises[0].selfCheck);
  });

  it("restores valid tab drafts and falls back on invalid edits or an obsolete experiment", () => {
    const valid = {
      ...emptyWorkshopDraft(),
      ending: 4,
      observation: "A brighter ending",
      frets: [4, 4, 2, 0],
    };
    expect(restoreWorkshopDraft(JSON.stringify(valid), firstMelody)).toEqual(valid);
    expect(
      restoreWorkshopDraft(
        JSON.stringify({ ...valid, experiment: 99, frets: [1, -2, 3, 4] }),
        firstMelody,
      ),
    ).toEqual({ ...valid, experiment: 0, frets: [0, 2, 4, 0] });
    expect(restoreWorkshopDraft("{", firstMelody)).toEqual(emptyWorkshopDraft());
  });

  it("uses one Quick Notes operation with the full document and original receipt", async () => {
    const document = workshopDocument(firstMelody, "craft", emptyWorkshopDraft());
    const intent = {
      document,
      ownerId: "owner",
      requestId: "receipt",
      workbookId: null,
      quickNote: true,
      workbookTitle: "Quick Notes",
      pageTitle: "My four notes",
    };
    const rpc = vi.fn().mockResolvedValue({
      data: { page: { id: "page", title: intent.pageTitle, document, revision: 1 } },
      error: null,
    });
    const client = { rpc } as unknown as WorkbookClient;
    const page = await createWorkbookSavePage(client, intent);
    expect(await finishWorkbookSave(client, intent, page)).toEqual({
      pageId: "page",
      title: intent.pageTitle,
      warning: "",
    });
    expect(rpc).toHaveBeenCalledExactlyOnceWith("create_player_quick_note_v1", {
      p_title: intent.pageTitle,
      p_document: document,
      p_request_id: "receipt",
    });
  });
});
