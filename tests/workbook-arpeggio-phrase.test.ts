import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { WorkbookDisplay } from "@/components/workbook-display";
import { describe, expect, it } from "vitest";
import { resolveArpeggioSteps } from "@/lib/codex/v2/advanced-arpeggio-builder";
import {
  MAX_WORKBOOK_ARPEGGIO_STEPS,
  arpeggioWorkbookDocument,
  parseWorkbookArpeggioPhrase,
  readWorkbookArpeggio,
  type WorkbookArpeggioPhrase,
} from "@/lib/workbook/arpeggio-phrase";
import {
  editorJsonToWorkbook,
  parseWorkbookDocument,
  workbookToEditorJson,
} from "@/lib/workbook/document-v1";

const phrase: WorkbookArpeggioPhrase = {
  root: "D",
  quality: "major",
  tuning: "drop_d",
  subdivision: "triplet",
  bpm: 119,
  loop: true,
  steps: [
    { stringNumber: 6, fret: 7 },
    { stringNumber: 5, fret: 0 },
    { stringNumber: 4, fret: 0 },
    { stringNumber: 4, fret: 4 },
    { stringNumber: 4, fret: 4 },
    { stringNumber: 1, fret: 14 },
  ],
};

describe("saved Advanced Arpeggio Workbook pages", () => {
  it("keeps exact attacks and playback settings across Workbook storage, rich-text editing and export", () => {
    const document = arpeggioWorkbookDocument(phrase);
    const persisted = parseWorkbookDocument(JSON.parse(JSON.stringify(document)));
    const editor = workbookToEditorJson(persisted);
    const notes = editor.content?.find((node) => node.type === "paragraph");
    if (!notes) throw new Error("Editable practice notes are missing");
    notes.content = [{ type: "text", text: "Repeat the open-string transition slowly." }];
    const exported = editorJsonToWorkbook(editor);
    expect(exported.blocks[0]).toEqual(document.blocks[0]);
    expect(readWorkbookArpeggio(exported)).toEqual(phrase);
    const played = resolveArpeggioSteps(readWorkbookArpeggio(exported)!);
    expect(played[0].midi).toBe(played[1].midi);
    expect(played[0].stringNumber).not.toBe(played[1].stringNumber);
    expect(played[3]).toEqual(played[4]);
    expect(played[5].fret).toBe(14);
  });

  it("displays the six strings, alternate tuning and link to the saved page in reading mode", () => {
    const document = arpeggioWorkbookDocument(phrase);
    const markup = renderToStaticMarkup(
      createElement(WorkbookDisplay, { document, pageId: "saved-page" }),
    );
    expect(markup).toContain("Arpeggio tablature, steps 1–6");
    expect(markup).toContain("Drop D");
    expect(markup).toContain("Eighth-note triplets");
    expect(markup).toContain("119 BPM");
    expect(markup).toContain("Loop on");
    expect(markup.match(/scope="row"/g)).toHaveLength(6);
    expect(markup).toContain("workbookPage=saved-page");
    expect(markup).not.toContain("requires a newer editor");
  });

  it.each([
    { root: "H" },
    { quality: "constructor" },
    { tuning: "unknown" },
    { subdivision: "bad" },
    { bpm: 39 },
    { bpm: 200.5 },
    { loop: 1 },
    { steps: [] },
    { steps: Array(MAX_WORKBOOK_ARPEGGIO_STEPS + 1).fill(phrase.steps[0]) },
    { steps: [{ stringNumber: 7, fret: 0 }] },
    { steps: [{ stringNumber: 1, fret: 25 }] },
    { steps: [{ stringNumber: 6, fret: 1 }] },
  ])("rejects invalid settings and impossible positions before saving (%#)", (invalid) => {
    expect(() => parseWorkbookArpeggioPhrase({ ...phrase, ...invalid })).toThrow();
  });

  it("retains future and damaged extension data without offering it for playback", () => {
    for (const original of [
      { type: "advanced_arpeggio", version: 2, phrase },
      { type: "advanced_arpeggio", version: 1, phrase: { ...phrase, steps: [] } },
      { type: "future_metronome", version: 1 },
    ]) {
      const document = parseWorkbookDocument({
        type: "GUITARPG_WORKBOOK_DOCUMENT_V1",
        schema_version: 1,
        blocks: [{ id: "extension", type: "unsupported", version: 1, original }],
      });
      expect(readWorkbookArpeggio(document)).toBeNull();
      expect(editorJsonToWorkbook(workbookToEditorJson(document))).toEqual(document);
    }
  });

  it("accepts both endpoints of the saved attack limit", () => {
    for (const length of [1, MAX_WORKBOOK_ARPEGGIO_STEPS]) {
      const steps = Array(length).fill(phrase.steps[0]);
      expect(readWorkbookArpeggio(arpeggioWorkbookDocument({ ...phrase, steps }))?.steps).toEqual(
        steps,
      );
    }
  });
});
