import { describe, expect, it } from "vitest";
import type { JourneyTopic } from "@/lib/quest/journey-topics";
import {
  editorJsonToWorkbook,
  workbookToEditorJson,
  starterWorkbookDocument,
} from "@/lib/workbook/document-v1";
import {
  componentExplorePages,
  withComponentSource,
  withPageKeywords,
  pageKeywords,
  recentQuestWorkbook,
} from "@/lib/workbook/quest-component";
import type {
  WorkbookContextLinkRow,
  WorkbookPageRow,
  WorkbookRow,
} from "@/lib/workbook/repository";

const ingredient = (key: string, moduleKey: string | null = null) =>
  ({ key, moduleKey, name: key }) as JourneyTopic;
const skill = ingredient("SKILL:triads", "triads");
const concept = ingredient("CONCEPT:triads");
const criterion = ingredient("CRITERION:0:triads");
function page(id: string, workbook_id: string, document = starterWorkbookDocument()) {
  return { id, workbook_id, document } as WorkbookPageRow;
}
function link(
  page_id: string,
  module_key: string | null,
  quest_id = "quest",
  stage: WorkbookContextLinkRow["stage"] = "EXPLORE",
) {
  return {
    id: page_id,
    page_id,
    module_key,
    quest_id,
    stage,
    created_at: "2026-12-02",
  } as WorkbookContextLinkRow;
}

describe("Explore component references", () => {
  it("keeps tags and multiple component references through a normal Workbook edit and re-save", () => {
    const doc = withComponentSource(
      withPageKeywords(starterWorkbookDocument(), "minor, Ear Training, MINOR"),
      "quest",
      concept,
    );
    const linkedTwice = withComponentSource(doc, "quest", criterion);
    const reopened = editorJsonToWorkbook(workbookToEditorJson(linkedTwice));
    expect(pageKeywords(reopened)).toBe("Tags · MINOR, Ear Training");
    expect(withComponentSource(reopened, "quest", criterion)).toBe(reopened);
    const saved = page("p", "b", reopened);
    for (const topic of [concept, criterion]) {
      expect(componentExplorePages("quest", topic, [saved], [link("p", null)])).toEqual([saved]);
      expect(componentExplorePages("other", topic, [saved], [link("p", null, "other")])).toEqual(
        [],
      );
      expect(
        componentExplorePages("quest", topic, [saved], [link("p", null, "quest", "CRAFT")]),
      ).toEqual([]);
      expect(componentExplorePages("quest", topic, [saved], [])).toEqual([]);
    }
  });
  it("retains legacy Skill module links, without guessing ownership of unassigned pages", () => {
    const legacy = page("p", "b");
    expect(componentExplorePages("quest", skill, [legacy], [link("p", "triads")])).toEqual([
      legacy,
    ]);
    expect(componentExplorePages("quest", concept, [legacy], [link("p", null)])).toEqual([]);
    expect(withComponentSource(legacy.document, "quest", skill)).toBe(legacy.document);
  });
  it("picks the latest active Explore Workbook on this Quest, excluding other Players' context and archived material", () => {
    const books = ["a", "b", "old", "quick"].map(
      (id) =>
        ({
          id,
          kind: id === "quick" ? "QUICK_NOTES" : "WORKBOOK",
          archived_at: id === "old" ? "2026-11-01" : null,
        }) as WorkbookRow,
    );
    const pages = books.map((book) => page(book.id, book.id));
    const links = [
      link("a", null),
      { ...link("b", null), created_at: "2026-12-03" },
      { ...link("old", null), created_at: "2026-12-04" },
      { ...link("quick", null), created_at: "2026-12-05" },
      { ...link("a", null, "other"), created_at: "2026-12-06" },
    ];
    expect(recentQuestWorkbook("quest", books, pages, links)?.id).toBe("b");
    expect(recentQuestWorkbook("unopened", books, pages, links)).toBeUndefined();
  });
});
