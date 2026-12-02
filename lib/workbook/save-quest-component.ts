import { topicWorkbookDocument, type JourneyTopic } from "@/lib/quest/journey-topics";
import { buildLessonWorkbookDocument, type CodexLessonWorkbookSource } from "./lesson-template";
import { recentQuestWorkbook, withComponentSource, withPageKeywords } from "./quest-component";
import { referencedPageId } from "./page-reference";
import { findWorkbookSave } from "./save-page";
import {
  attachExploreModulePage,
  attachWorkbookContext,
  createPage,
  createQuickNote,
  createWorkbook,
  readOwnedQuestWorkbookContext,
  readQuestWorkbookLinks,
  readWorkbookSnapshot,
  readWorkbookUser,
  savePage,
  type WorkbookClient,
  type WorkbookPageRow,
  type WorkbookRow,
} from "./repository";

export type ComponentSaveChoice = {
  destination: string;
  workbookName: string;
  title: string;
  tags: string;
  existingPageId: string;
};
type Context = {
  playerId: string;
  questId: string;
  questTitle: string;
  topic: JourneyTopic;
  lesson?: CodexLessonWorkbookSource | null;
};

async function readBook(client: WorkbookClient, owner: string, id: string) {
  const result = await client
    .from<WorkbookRow>("player_workbooks")
    .select("*")
    .eq("player_id", owner)
    .eq("id", id)
    .maybeSingle();
  if (result.error || !result.data || result.data.archived_at)
    throw new Error("Choose an active Workbook.");
  return result.data;
}

async function getPage(client: WorkbookClient, owner: string, id: string) {
  const result = await client
    .from<WorkbookPageRow>("player_workbook_pages")
    .select("*")
    .eq("player_id", owner)
    .eq("id", id)
    .maybeSingle();
  if (result.error || !result.data) throw new Error("That page could not be loaded.");
  return result.data;
}

async function addComponent(client: WorkbookClient, context: Context, original: WorkbookPageRow) {
  let page = original;
  for (let attempt = 0; attempt < 3; attempt++) {
    const document = withComponentSource(page.document, context.questId, context.topic);
    if (document === page.document) return page;
    const result = await savePage(client, { ...page, document }, crypto.randomUUID());
    page = result.page;
    if (result.status === "accepted") return page;
    // Rebase only our association on the current revision, including any new music or text.
  }
  throw new Error("This page is being edited. Try linking it again in a moment.");
}

async function checkQuest(client: WorkbookClient, { playerId, questId }: Context) {
  if (
    (await readWorkbookUser(client))?.id !== playerId ||
    !(await readOwnedQuestWorkbookContext(client, questId))
  ) {
    throw new Error("Reopen this Quest with its Player before saving.");
  }
}

async function attachPage(client: WorkbookClient, context: Context, page: WorkbookPageRow) {
  const { questId, topic } = context;
  if (referencedPageId(page.document)) throw new Error("Choose the original page.");
  page = await addComponent(client, context, page);
  const link = topic.moduleKey
    ? await attachExploreModulePage(client, page.id, questId, topic.moduleKey)
    : await attachWorkbookContext(client, {
        pageId: page.id,
        questId,
        stage: "EXPLORE",
        relationship: "APPLIES_TO",
      });
  return { page, link };
}

/** Apply only to the original pages the Player saw and confirmed. An interrupted batch
 * leaves accepted references available in the rail, and can safely reattach the remainder. */
export async function linkQuestWorkbookPages(
  client: WorkbookClient,
  context: Context,
  workbookId: string,
  pageIds: readonly string[],
  onLinked: (result: Awaited<ReturnType<typeof attachPage>> & { book: WorkbookRow }) => void,
) {
  await checkQuest(client, context);
  const book = await readBook(client, context.playerId, workbookId);
  if (book.kind !== "WORKBOOK") throw new Error("Choose a player-created Workbook.");
  let linked = 0;
  const ids = [...new Set(pageIds)];
  for (const id of ids) {
    try {
      const page = await getPage(client, context.playerId, id);
      if (page.workbook_id !== book.id) throw new Error("This page changed Workbooks.");
      onLinked({ book, ...(await attachPage(client, context, page)) });
      linked++;
    } catch {
      return { linked, remaining: ids.slice(linked) };
    }
  }
  return { linked, remaining: [] as string[] };
}

export async function saveQuestComponent(
  client: WorkbookClient,
  context: Context,
  choice: ComponentSaveChoice,
  requestId: string,
  recovering: boolean,
  beforeCreate: () => void,
) {
  const { questId, playerId, questTitle, topic } = context;
  await checkQuest(client, context);
  let page: WorkbookPageRow | null;
  let book: WorkbookRow;
  if (choice.existingPageId) {
    page = await getPage(client, playerId, choice.existingPageId);
    book = await readBook(client, playerId, page.workbook_id);
  } else {
    page = await findWorkbookSave(client, { ownerId: playerId, requestId });
    if (page) {
      book = await readBook(client, playerId, page.workbook_id);
    } else {
      if (recovering)
        throw new Error(
          "No saved page was found for this attempt. Check again or start a new save.",
        );
      const title = choice.title.trim();
      if (!title || title.length > 120)
        throw new Error("Give the page a title of up to 120 characters.");
      const source = context.lesson
        ? buildLessonWorkbookDocument(context.lesson)
        : topicWorkbookDocument(topic, questTitle);
      const document = withComponentSource(withPageKeywords(source, choice.tags), questId, topic);
      let destination = choice.destination;
      // Two tabs accepting the first-save proposal should reuse the first completed save.
      if (destination === "quest") {
        const [library, links] = await Promise.all([
          readWorkbookSnapshot(client),
          readQuestWorkbookLinks(client, questId),
        ]);
        destination =
          recentQuestWorkbook(questId, library.workbooks, library.pages, links)?.id ?? "new";
      }
      if (destination === "new") {
        const name = choice.workbookName.trim();
        if (!name || name.length > 120)
          throw new Error("Give the Workbook a name of up to 120 characters.");
        beforeCreate();
        ({ workbook: book, page } = await createWorkbook(client, name, { document, requestId }));
      } else if (destination === "quick-notes") {
        const quick = await client
          .from<Pick<WorkbookRow, "archived_at">>("player_workbooks")
          .select("archived_at")
          .eq("player_id", playerId)
          .eq("kind", "QUICK_NOTES")
          .maybeSingle();
        if (quick.error || quick.data?.archived_at) throw new Error("Choose an active Workbook.");
        beforeCreate();
        ({ workbook: book, page } = await createQuickNote(client, { title, document, requestId }));
      } else {
        book = await readBook(client, playerId, destination);
        beforeCreate();
        page = await createPage(client, book.id, title, document, requestId);
      }
    }
    // Workbook creation supplies the first page in the same transaction, initially titled First page.
    if (page.revision === 1 && page.title !== choice.title.trim()) {
      const renamed = await savePage(
        client,
        { ...page, title: choice.title.trim() },
        crypto.randomUUID(),
      );
      page = renamed.page;
    }
  }
  return { book, ...(await attachPage(client, context, page)) };
}
