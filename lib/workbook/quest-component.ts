import type { JourneyTopic } from "@/lib/quest/journey-topics";
import {
  createId,
  parseWorkbookDocument,
  type WorkbookBlockV1,
  type WorkbookDocumentV1,
} from "./document-v1";
import type { WorkbookContextLinkRow, WorkbookPageRow, WorkbookRow } from "./repository";

type ComponentSource = {
  type: "quest_component";
  version: 1;
  questId: string;
  topicKey: string;
  name: string;
};

export function readComponentSource(original: unknown): ComponentSource | null {
  if (!original || typeof original !== "object") return null;
  const source = original as Partial<ComponentSource>;
  return source.type === "quest_component" &&
    source.version === 1 &&
    typeof source.questId === "string" &&
    typeof source.topicKey === "string" &&
    typeof source.name === "string"
    ? (source as ComponentSource)
    : null;
}

function hasComponent(document: WorkbookDocumentV1, questId: string, topicKey: string) {
  return document.blocks.some((block) => {
    const source = block.type === "unsupported" && readComponentSource(block.original);
    return source && source.questId === questId && source.topicKey === topicKey;
  });
}

/** The existing module RPC accepts Skills and Techniques. Other ingredients share a
 * normal Explore link and a lossless V1 component block on the Player-owned Page. */
export function withComponentSource(
  document: WorkbookDocumentV1,
  questId: string,
  topic: JourneyTopic,
): WorkbookDocumentV1 {
  if (topic.moduleKey || hasComponent(document, questId, topic.key)) return document;
  const source: ComponentSource = {
    type: "quest_component",
    version: 1,
    questId,
    topicKey: topic.key,
    name: topic.name,
  };
  return parseWorkbookDocument({
    ...document,
    blocks: [...document.blocks, { id: createId(), ...source }],
  });
}

export function componentExplorePages(
  questId: string,
  topic: JourneyTopic,
  pages: WorkbookPageRow[],
  links: WorkbookContextLinkRow[],
) {
  const ids = new Set(
    links
      .filter(
        (link) =>
          link.quest_id === questId &&
          link.stage === "EXPLORE" &&
          link.module_key === topic.moduleKey,
      )
      .map((link) => link.page_id),
  );
  return pages.filter(
    (page) =>
      ids.has(page.id) && (topic.moduleKey || hasComponent(page.document, questId, topic.key)),
  );
}

export function recentQuestWorkbook(
  questId: string,
  workbooks: WorkbookRow[],
  pages: WorkbookPageRow[],
  links: WorkbookContextLinkRow[],
) {
  const active = new Map(
    workbooks
      .filter((book) => !book.archived_at && book.kind === "WORKBOOK")
      .map((book) => [book.id, book]),
  );
  const homes = new Map(pages.map((page) => [page.id, page.workbook_id]));
  return links
    .filter((link) => link.quest_id === questId && link.stage === "EXPLORE")
    .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))
    .map((link) => active.get(homes.get(link.page_id) ?? ""))
    .find(Boolean);
}

export function pageKeywords(document: WorkbookDocumentV1): string {
  const block = document.blocks.find(
    (item) => item.type === "paragraph" && item.id === "page-keywords",
  );
  return block?.type === "paragraph" ? block.content.map((run) => run.text).join("") : "";
}

export function withPageKeywords(document: WorkbookDocumentV1, input: string): WorkbookDocumentV1 {
  const words = input
    .split(",")
    .map((word) => word.trim())
    .filter(Boolean);
  const tags = [...new Map(words.map((word) => [word.toLocaleLowerCase(), word])).values()];
  if (!tags.length) return document;
  const block: WorkbookBlockV1 = {
    id: "page-keywords",
    type: "paragraph",
    version: 1,
    content: [{ text: "Tags · ", marks: ["bold"] }, { text: tags.join(", ") }],
  };
  return parseWorkbookDocument({
    ...document,
    blocks: [...document.blocks.filter((b) => b.id !== block.id), block],
  });
}
