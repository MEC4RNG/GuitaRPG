import { afterEach, describe, expect, it, vi } from "vitest";
import * as repository from "@/lib/workbook/repository";
import * as receipts from "@/lib/workbook/save-page";
import { linkQuestWorkbookPages, saveQuestComponent } from "@/lib/workbook/save-quest-component";
import { topicWorkbookDocument, type JourneyTopic } from "@/lib/quest/journey-topics";
import {
  componentExplorePages,
  withComponentSource,
  withPageKeywords,
  pageKeywords,
} from "@/lib/workbook/quest-component";
import { starterWorkbookDocument } from "@/lib/workbook/document-v1";

const topic: JourneyTopic = {
  key: "CONCEPT:triad",
  kind: "CONCEPT",
  slug: "triad",
  name: "Triad",
  roles: ["Concept"],
  codex: null,
  questDetails: ["Hear a triad"],
  moduleKey: null,
};
const context = { playerId: "owner", questId: "quest", questTitle: "Change one note", topic };
const choice = {
  destination: "quest",
  workbookName: "Change one note",
  title: "Hear the third",
  tags: "harmony",
  existingPageId: "",
};
const book: repository.WorkbookRow = {
  id: "book",
  player_id: "owner",
  title: "Change one note",
  description: null,
  kind: "WORKBOOK",
  archived_at: null,
  revision: 1,
  created_at: "",
  updated_at: "",
};
const page: repository.WorkbookPageRow = {
  id: "page",
  workbook_id: book.id,
  title: "Hear the third",
  position: 1,
  document: starterWorkbookDocument(),
  revision: 1,
  created_at: "",
  updated_at: "",
};
const link: repository.WorkbookContextLinkRow = {
  id: "link",
  quest_id: "quest",
  player_id: "owner",
  page_id: page.id,
  stage: "EXPLORE",
  relationship: "APPLIES_TO",
  module_key: null,
  session_id: null,
  created_at: "",
};

function setup(currentPage = page) {
  vi.spyOn(repository, "readWorkbookUser").mockResolvedValue({ id: "owner" });
  vi.spyOn(repository, "readOwnedQuestWorkbookContext").mockResolvedValue({
    title: "Change one note",
    href: "/learn/paths/triad-navigator/objectives/build-two-triads",
    kind: "Objective",
  });
  vi.spyOn(receipts, "findWorkbookSave").mockResolvedValue(null);
  vi.spyOn(repository, "attachWorkbookContext").mockResolvedValue(link);
  const from = (table: string) => {
    const query = {
      select: () => query,
      eq: () => query,
      maybeSingle: async () => ({
        data: table === "player_workbooks" ? book : currentPage,
        error: null,
      }),
    };
    return query;
  };
  return { from } as unknown as repository.WorkbookClient;
}

afterEach(() => vi.restoreAllMocks());
describe("component page saves", () => {
  it("checks ownership before creating or attaching material", async () => {
    const client = setup();
    vi.mocked(repository.readWorkbookUser).mockResolvedValue({ id: "other" });
    const before = vi.fn();
    await expect(
      saveQuestComponent(client, context, choice, "request", false, before),
    ).rejects.toThrow("its Player");
    expect(before).not.toHaveBeenCalled();
    expect(repository.attachWorkbookContext).not.toHaveBeenCalled();
  });
  it("finds an accepted creation after an interrupted link, without creating a second page", async () => {
    const original = {
      ...page,
      document: withComponentSource(
        topicWorkbookDocument(topic, context.questTitle),
        context.questId,
        topic,
      ),
      revision: 2,
    };
    const client = setup(original);
    vi.mocked(receipts.findWorkbookSave).mockResolvedValue(original);
    const create = vi.spyOn(repository, "createWorkbook");
    const result = await saveQuestComponent(client, context, choice, "request", true, () => {
      throw new Error("Unexpected creation");
    });
    expect(result.page).toBe(original);
    expect(create).not.toHaveBeenCalled();
    expect(repository.attachWorkbookContext).toHaveBeenCalledOnce();
    vi.mocked(receipts.findWorkbookSave).mockResolvedValue(null);
    await expect(
      saveQuestComponent(client, context, choice, "request", true, () => {}),
    ).rejects.toThrow("No saved page");
    expect(create).not.toHaveBeenCalled();
  });
  it("rebases a non-Skill association on the newest page when two editors save together", async () => {
    const client = setup();
    const newer = {
      ...page,
      revision: 2,
      title: "Edited on my phone",
      document: withPageKeywords(page.document, "phone edit"),
    };
    const save = vi
      .spyOn(repository, "savePage")
      .mockResolvedValueOnce({ status: "conflict", revision: 2, idempotent: false, page: newer })
      .mockImplementationOnce(async (_api, input) => ({
        status: "accepted",
        revision: 3,
        idempotent: false,
        page: { ...newer, ...input, revision: 3 },
      }));
    const result = await saveQuestComponent(
      client,
      context,
      { ...choice, existingPageId: page.id },
      "request",
      false,
      () => {},
    );
    expect(save).toHaveBeenCalledTimes(2);
    expect(result.page.title).toBe(newer.title);
    expect(pageKeywords(result.page.document)).toContain("phone edit");
    expect(componentExplorePages("quest", topic, [result.page], [result.link])).toEqual([
      result.page,
    ]);
  });
  it("rechecks the first-save proposal and reuses a Workbook linked since the dialog opened", async () => {
    const client = setup();
    vi.spyOn(repository, "readWorkbookSnapshot").mockResolvedValue({
      authenticated: true,
      anonymous: true,
      workbooks: [book],
      pages: [page],
    });
    vi.spyOn(repository, "readQuestWorkbookLinks").mockResolvedValue([link]);
    const add = vi
      .spyOn(repository, "createPage")
      .mockImplementation(async (_client, _id, title, document) => ({ ...page, title, document }));
    const create = vi.spyOn(repository, "createWorkbook");
    const before = vi.fn();
    const result = await saveQuestComponent(client, context, choice, "request", false, before);
    expect(add.mock.calls[0][1]).toBe(book.id);
    expect(before).toHaveBeenCalledOnce();
    expect(create).not.toHaveBeenCalled();
    expect(pageKeywords(result.page.document)).toContain("harmony");
  });
  it("links existing Workbook pages without creating copies and identifies the unconfirmed remainder", async () => {
    const existing = {
      ...page,
      document: withComponentSource(page.document, context.questId, topic),
    };
    const client = setup(existing);
    const create = vi.spyOn(repository, "createPage");
    const attach = vi.mocked(repository.attachWorkbookContext);
    attach.mockResolvedValueOnce(link).mockRejectedValueOnce(new Error("interrupted"));
    const confirmed = vi.fn();
    const result = await linkQuestWorkbookPages(
      client,
      context,
      book.id,
      ["first", "second", "last"],
      confirmed,
    );
    expect(result).toEqual({ linked: 1, remaining: ["second", "last"] });
    expect(confirmed).toHaveBeenCalledTimes(1);
    expect(create).not.toHaveBeenCalled();
    const retry = await linkQuestWorkbookPages(
      client,
      context,
      book.id,
      result.remaining,
      confirmed,
    );
    expect(retry).toEqual({ linked: 2, remaining: [] });
    expect(confirmed).toHaveBeenCalledTimes(3);
  });
});
