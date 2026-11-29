import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { WorkbookDisplay } from "@/components/workbook-display";
import { arpeggioWorkbookDocument, readWorkbookArpeggio } from "@/lib/workbook/arpeggio-phrase";
import { createActivityDocument, workbookActivities } from "@/lib/workbook/codex-activity";
import {
  editorJsonToWorkbook,
  parseWorkbookDocument,
  workbookToEditorJson,
} from "@/lib/workbook/document-v1";

it("keeps distinct reopen targets after exporting a page with multiple exercises and an earlier arpeggio", () => {
  const arpeggio = arpeggioWorkbookDocument({
    root: "C",
    quality: "major",
    tuning: "standard",
    bpm: 96,
    loop: false,
    subdivision: "eighth",
    steps: [{ stringNumber: 5, fret: 3 }],
  });
  const first = createActivityDocument({
    kind: "rhythm_grid",
    state: { bpm: 72, subdivision: "eighth" },
  }).blocks[0];
  const second = createActivityDocument({
    kind: "rhythm_grid",
    state: { bpm: 112, subdivision: "triplet" },
  }).blocks[0];
  const future = {
    id: "future-exercise",
    version: 2,
    type: "codex_activity",
    activity: { kind: "rhythm_grid", state: { bpm: 100, subdivision: "swing" } },
  };
  const page = parseWorkbookDocument({
    ...arpeggio,
    blocks: [first, second, ...arpeggio.blocks, future],
  });
  const imported = parseWorkbookDocument(
    JSON.parse(JSON.stringify(editorJsonToWorkbook(workbookToEditorJson(page)))),
  );
  expect(imported).toEqual(page);
  expect(workbookActivities(imported).map((item) => item.id)).toEqual([first.id, second.id]);
  expect(readWorkbookArpeggio(imported)).toEqual(readWorkbookArpeggio(arpeggio));
  const html = renderToStaticMarkup(
    createElement(WorkbookDisplay, { document: imported, pageId: "example-page" }),
  );
  for (const block of [first, second]) expect(html).toContain(`block=${block.id}`);
  expect(html).toContain("Open in Advanced Arpeggio Builder");
  expect(html).not.toContain("block=future-exercise");
});
