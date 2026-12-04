import { identifyLearningPathObjective } from "@/lib/learning-paths/catalog";
import { learningObjectiveHref } from "@/lib/learning-paths/href";

import {
  parseWorkbookDocument,
  starterWorkbookDocument,
  type WorkbookDocumentV1,
} from "./document-v1";

import { partitionWorkbookPages, referencedPageId, type WorkbookPageLink } from "./page-reference";
export type { WorkbookPageLink } from "./page-reference";

type ErrorValue = { message: string; code?: string; name?: string } | null;
type Result<T> = PromiseLike<{ data: T | null; error: ErrorValue }>;
type Query<T> = Result<T> & {
  select(columns: string): Query<T>;
  eq(column: string, value: string | boolean): Query<T>;
  order(column: string, options?: { ascending?: boolean }): Query<T>;
  range(from: number, to: number): Query<T>;
  maybeSingle(): Result<T>;
};

export type WorkbookClient = {
  auth: {
    getUser(): PromiseLike<{
      data: { user: { id: string; is_anonymous?: boolean } | null };
      error?: ErrorValue;
    }>;
  };
  from<T = unknown>(table: string): Query<T>;
  rpc(name: string, parameters?: Record<string, unknown>): Result<unknown>;
};

export type WorkbookRow = {
  id: string;
  player_id: string;
  title: string;
  description: string | null;
  kind: "WORKBOOK" | "QUICK_NOTES";
  archived_at: string | null;
  revision: number;
  created_at: string;
  updated_at: string;
};

export type WorkbookPageRow = {
  id: string;
  workbook_id: string;
  title: string;
  position: number;
  document: WorkbookDocumentV1;
  revision: number;
  created_at: string;
  updated_at: string;
};

export type WorkbookRevisionRow = {
  id: string;
  page_id: string;
  revision: number;
  title: string;
  document: WorkbookDocumentV1;
  created_at: string;
};

export type WorkbookContextStage = "MAP" | "EXPLORE" | "CRAFT";
export type WorkbookContextRelationship = "REFERENCE" | "CREATED_DURING" | "APPLIES_TO";
export type WorkbookContextLinkRow = {
  id: string;
  player_id: string;
  page_id: string;
  quest_id: string;
  stage: WorkbookContextStage | null;
  relationship: WorkbookContextRelationship;
  session_id: string | null;
  module_key: string | null;
  created_at: string;
};

export type ExploreModuleOrderRow = {
  player_id: string;
  quest_id: string;
  module_keys: string[];
  updated_at: string;
};

export type WorkbookSnapshot = {
  authenticated: boolean;
  anonymous: boolean;
  workbooks: WorkbookRow[];
  pages: WorkbookPageRow[];
  pageLinks?: WorkbookPageLink[];
};

function fail(error: ErrorValue, message: string) {
  if (error) throw Object.assign(new Error(`${message}: ${error.message}`), { code: error.code });
}

export async function readWorkbookUser(client: WorkbookClient) {
  const { data, error } = await client.auth.getUser();
  if (error?.name === "AuthSessionMissingError") return null;
  if (error) throw new Error("We couldn't prepare your Player session. Please try again.");
  return data.user;
}

// Query in a stable order and below PostgREST's configured maximum response size.
async function readAllRows<T>(query: () => Query<T[]>, unavailable: string): Promise<T[]> {
  const result: T[] = [];
  const batch = 250;
  for (let offset = 0; ; offset += batch) {
    const { data, error } = await query().range(offset, offset + batch - 1);
    fail(error, unavailable);
    result.push(...(data ?? []));
    if (!data || data.length < batch) return result;
  }
}

export async function readWorkbookSnapshot(client: WorkbookClient): Promise<WorkbookSnapshot> {
  const user = await readWorkbookUser(client);
  if (!user) return { authenticated: false, anonymous: false, workbooks: [], pages: [] };
  const [workbooks, pages] = await Promise.all([
    readAllRows(
      () =>
        client
          .from<WorkbookRow[]>("player_workbooks")
          .select("*")
          .eq("player_id", user.id)
          .order("updated_at", { ascending: false })
          .order("id"),
      "Workbooks could not be loaded",
    ),
    readAllRows(
      () =>
        client
          .from<WorkbookPageRow[]>("player_workbook_pages")
          .select("*")
          .eq("player_id", user.id)
          .order("position")
          .order("id"),
      "Workbook pages could not be loaded",
    ),
  ]);
  return {
    authenticated: true,
    anonymous: Boolean(user.is_anonymous),
    workbooks,
    ...partitionWorkbookPages(pages),
  };
}

export async function createWorkbook(
  client: WorkbookClient,
  title: string,
  options: { document?: WorkbookDocumentV1; requestId?: string } = {},
) {
  const result = await client.rpc("create_player_workbook_v1", {
    p_title: title,
    p_description: null,
    p_kind: "WORKBOOK",
    p_document: parseWorkbookDocument(options.document ?? starterWorkbookDocument()),
    p_request_id: options.requestId ?? crypto.randomUUID(),
  });
  fail(result.error, "Workbook could not be created");
  return result.data as { workbook: WorkbookRow; page: WorkbookPageRow };
}

export async function createQuickNote(
  client: WorkbookClient,
  options: { title?: string; document?: WorkbookDocumentV1; requestId?: string } = {},
) {
  const result = await client.rpc("create_player_quick_note_v1", {
    p_title: options.title ?? null,
    p_document: parseWorkbookDocument(options.document ?? starterWorkbookDocument()),
    p_request_id: options.requestId ?? crypto.randomUUID(),
  });
  fail(result.error, "Quick Note could not be created");
  return result.data as { workbook: WorkbookRow; page: WorkbookPageRow };
}

export async function updateWorkbook(
  client: WorkbookClient,
  workbook: WorkbookRow,
  changes: { title?: string; description?: string | null; archived?: boolean },
) {
  const result = await client.rpc("update_player_workbook_v1", {
    p_workbook_id: workbook.id,
    p_expected_revision: workbook.revision,
    p_title: changes.title ?? workbook.title,
    p_description: changes.description ?? workbook.description,
    p_archived: changes.archived ?? Boolean(workbook.archived_at),
  });
  fail(result.error, "Workbook could not be updated");
  return result.data as WorkbookRow;
}

export async function createPage(
  client: WorkbookClient,
  workbookId: string,
  title: string,
  document: WorkbookDocumentV1,
  requestId: string = crypto.randomUUID(),
) {
  const result = await client.rpc("create_player_workbook_page_v1", {
    p_workbook_id: workbookId,
    p_title: title,
    p_document: parseWorkbookDocument(document),
    p_request_id: requestId,
  });
  fail(result.error, "Page could not be created");
  return result.data as WorkbookPageRow;
}

export async function duplicatePage(
  client: WorkbookClient,
  pageId: string,
  requestId: string = crypto.randomUUID(),
) {
  const result = await client.rpc("duplicate_player_workbook_page_v1", {
    p_page_id: pageId,
    p_request_id: requestId,
  });
  fail(result.error, "Page could not be duplicated");
  return result.data as WorkbookPageRow;
}

export async function deletePage(client: WorkbookClient, pageId: string) {
  const result = await client.rpc("delete_player_workbook_page_v1", { p_page_id: pageId });
  fail(result.error, "Page could not be deleted");
}

export async function reorderPages(client: WorkbookClient, workbookId: string, pageIds: string[]) {
  // The editor orders original Pages. The database also counts reference rows.
  const rows = await readAllRows(
    () =>
      client
        .from<Pick<WorkbookPageRow, "id" | "document">[]>("player_workbook_pages")
        .select("id,document")
        .eq("workbook_id", workbookId)
        .order("position")
        .order("id"),
    "Page order could not be loaded",
  );
  const originals = new Set(
    rows.filter((row) => !referencedPageId(row.document)).map((row) => row.id),
  );
  if (
    originals.size !== pageIds.length ||
    new Set(pageIds).size !== pageIds.length ||
    pageIds.some((id) => !originals.has(id))
  )
    throw new Error("The Pages in this Workbook have changed. Reload it before reordering.");
  let next = 0;
  const result = await client.rpc("reorder_player_workbook_pages_v1", {
    p_workbook_id: workbookId,
    p_page_ids: rows.map((row) => (originals.has(row.id) ? pageIds[next++] : row.id)),
  });
  fail(result.error, "Page order could not be saved");
}

export async function savePage(
  client: WorkbookClient,
  page: Pick<WorkbookPageRow, "id" | "title" | "document" | "revision">,
  requestId: string,
) {
  const result = await client.rpc("save_player_workbook_page_v1", {
    p_page_id: page.id,
    p_expected_revision: page.revision,
    p_title: page.title,
    p_document: parseWorkbookDocument(page.document),
    p_request_id: requestId,
  });
  fail(result.error, "Page could not be saved");
  return result.data as {
    status: "accepted" | "conflict";
    revision: number;
    idempotent: boolean;
    page: WorkbookPageRow;
  };
}

export async function readRevisions(client: WorkbookClient, pageId: string) {
  const result = await client
    .from<WorkbookRevisionRow[]>("player_workbook_page_revisions")
    .select("*")
    .eq("page_id", pageId)
    .order("revision", { ascending: false });
  fail(result.error, "Revision history could not be loaded");
  return result.data ?? [];
}

export async function restoreRevision(
  client: WorkbookClient,
  pageId: string,
  revision: number,
  expectedRevision: number,
) {
  const result = await client.rpc("restore_player_workbook_page_revision_v1", {
    p_page_id: pageId,
    p_revision: revision,
    p_expected_revision: expectedRevision,
    p_request_id: crypto.randomUUID(),
  });
  fail(result.error, "Revision could not be restored");
  return result.data as {
    status: "accepted" | "conflict";
    revision: number;
    page: WorkbookPageRow;
  };
}

export async function readPageWorkbookLinks(client: WorkbookClient, pageId: string) {
  const result = await client
    .from<WorkbookContextLinkRow[]>("player_workbook_context_links")
    .select("*")
    .eq("page_id", pageId)
    .order("created_at");
  fail(result.error, "Workbook page links could not be loaded");
  return result.data ?? [];
}

export async function readQuestWorkbookLinks(client: WorkbookClient, questId: string) {
  const result = await client
    .from<WorkbookContextLinkRow[]>("player_workbook_context_links")
    .select("*")
    .eq("quest_id", questId)
    .order("created_at");
  fail(result.error, "Quest Workbook links could not be loaded");
  return result.data ?? [];
}

export async function readOwnedQuestWorkbookContext(client: WorkbookClient, questId: string) {
  const result = await client
    .from<Parameters<typeof identifyLearningPathObjective>[0] & { title: string }>("quests")
    .select("title,slug,origin,generation_mode,metadata")
    .eq("id", questId)
    .maybeSingle();
  fail(result.error, "Quest context could not be loaded");
  if (!result.data) return null;
  const guided = identifyLearningPathObjective(result.data);
  if (guided)
    return {
      title: guided.step.title,
      href: learningObjectiveHref(guided.path.slug, guided.step.slug),
      kind: "Objective" as const,
    };
  return {
    title: result.data.title.trim() || "Quest Journey",
    href: `/quest/${questId}`,
    kind: "Quest" as const,
  };
}

export async function readExploreModuleOrder(client: WorkbookClient, questId: string) {
  const result = await client
    .from<ExploreModuleOrderRow>("player_quest_explore_module_orders")
    .select("*")
    .eq("quest_id", questId)
    .maybeSingle();
  fail(result.error, "Explore module order could not be loaded");
  return result.data?.module_keys ?? null;
}

export async function saveExploreModuleOrder(
  client: WorkbookClient,
  questId: string,
  moduleKeys: string[],
) {
  const result = await client.rpc("save_player_quest_explore_module_order_v1", {
    p_quest_id: questId,
    p_module_keys: moduleKeys,
  });
  fail(result.error, "Explore module order could not be saved");
  return result.data as string[];
}

export async function attachExploreModulePage(
  client: WorkbookClient,
  pageId: string,
  questId: string,
  moduleKey: string,
) {
  const result = await client.rpc("attach_player_workbook_explore_module_v1", {
    p_page_id: pageId,
    p_quest_id: questId,
    p_module_key: moduleKey,
  });
  fail(result.error, "Workbook page could not be assigned to this Explore module");
  return result.data as WorkbookContextLinkRow;
}

export async function assignExploreModulePage(
  client: WorkbookClient,
  linkId: string,
  moduleKey: string,
) {
  const result = await client.rpc("assign_player_workbook_explore_module_v1", {
    p_link_id: linkId,
    p_module_key: moduleKey,
  });
  fail(result.error, "Explore page assignment could not be saved");
  return result.data as WorkbookContextLinkRow;
}

export async function attachWorkbookContext(
  client: WorkbookClient,
  context: {
    pageId: string;
    questId: string;
    stage: WorkbookContextStage | null;
    relationship: WorkbookContextRelationship;
    sessionId?: string | null;
  },
) {
  const result = await client.rpc("attach_player_workbook_context_v1", {
    p_page_id: context.pageId,
    p_quest_id: context.questId,
    p_stage: context.stage,
    p_relationship: context.relationship,
    p_session_id: context.sessionId ?? null,
  });
  fail(result.error, "Workbook page could not be linked");
  return result.data as WorkbookContextLinkRow;
}

export async function detachWorkbookContext(client: WorkbookClient, linkId: string) {
  const result = await client.rpc("detach_player_workbook_context_v1", { p_link_id: linkId });
  fail(result.error, "Workbook page could not be unlinked");
  return Boolean(result.data);
}
