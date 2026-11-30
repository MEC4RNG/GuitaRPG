import { pageReferenceDocument, referencedPageId } from "./page-reference";
import {
  createPage,
  deletePage,
  readWorkbookUser,
  type WorkbookClient,
  type WorkbookPageRow,
  type WorkbookRow,
} from "./repository";
import { findWorkbookSave } from "./save-page";

async function currentOwner(client: WorkbookClient) {
  const user = await readWorkbookUser(client);
  if (!user) throw new Error("Sign in or start a guest Player to use your Pages.");
  return user.id;
}

async function readMaterial(
  client: WorkbookClient,
  ownerId: string,
  pageId: string,
  workbookId: string,
) {
  const [original, destination] = await Promise.all([
    client
      .from<WorkbookPageRow & { player_workbooks: { archived_at: string | null } }>(
        "player_workbook_pages",
      )
      .select("*,player_workbooks!inner(archived_at)")
      .eq("player_id", ownerId)
      .eq("id", pageId)
      .maybeSingle(),
    client
      .from<Pick<WorkbookRow, "id" | "archived_at">>("player_workbooks")
      .select("id,archived_at")
      .eq("player_id", ownerId)
      .eq("id", workbookId)
      .maybeSingle(),
  ]);
  if (original.error || destination.error)
    throw new Error("Your Page and Workbook could not be loaded.");
  const page = original.data;
  if (
    !page ||
    !page.player_workbooks ||
    page.player_workbooks.archived_at ||
    referencedPageId(page.document)
  )
    throw new Error("Choose a Page in an active Workbook.");
  if (!destination.data || destination.data.archived_at)
    throw new Error("Choose an active destination Workbook.");
  return page;
}

async function referenceRows(client: WorkbookClient, pageId: string, workbookId: string) {
  const result = await client
    .from<Pick<WorkbookPageRow, "id" | "document">[]>("player_workbook_pages")
    .select("id,document")
    .eq("workbook_id", workbookId)
    .eq("document->blocks->0->original->>pageId", pageId)
    .order("id");
  if (result.error) throw new Error("Workbook links could not be loaded.");
  return (result.data ?? []).filter((row) => referencedPageId(row.document) === pageId);
}

export async function addPageLink(client: WorkbookClient, pageId: string, workbookId: string) {
  const ownerId = await currentOwner(client);
  const page = await readMaterial(client, ownerId, pageId, workbookId);
  if (page.workbook_id === workbookId) throw new Error("This is the Page’s home Workbook.");
  if ((await referenceRows(client, pageId, workbookId)).length) return;
  try {
    const title = `Link to ${Array.from(page.title).slice(0, 112).join("")}`;
    await createPage(client, workbookId, title, pageReferenceDocument(pageId));
  } catch (error) {
    // The write can reach the server even when its response does not reach the browser.
    if (!(await referenceRows(client, pageId, workbookId)).length) throw error;
  }
}

export async function removePageLink(client: WorkbookClient, pageId: string, workbookId: string) {
  // Remove only dedicated references. An overlapping create from another device can
  // produce more than one backing row for the same logical link.
  const rows = await referenceRows(client, pageId, workbookId);
  for (const row of rows) {
    try {
      await deletePage(client, row.id);
    } catch (error) {
      if (
        (await referenceRows(client, pageId, workbookId)).some(
          (remaining) => remaining.id === row.id,
        )
      )
        throw error;
    }
  }
}

export async function makePageVariation(
  client: WorkbookClient,
  pageId: string,
  workbookId: string,
  requestId: string,
  title?: string,
): Promise<WorkbookPageRow> {
  const ownerId = await currentOwner(client);
  const intent = { ownerId, requestId };
  const previous = await findWorkbookSave(client, intent);
  if (previous) {
    if (previous.workbook_id !== workbookId)
      throw new Error("This save belongs to a different Workbook.");
    return previous;
  }
  const page = await readMaterial(client, ownerId, pageId, workbookId);
  const name =
    title === undefined
      ? `${Array.from(page.title).slice(0, 110).join("")} variation`
      : title.trim();
  if (!name || Array.from(name).length > 120)
    throw new Error("Enter a Page title of up to 120 characters.");
  try {
    return await createPage(client, workbookId, name, page.document, requestId);
  } catch (error) {
    const accepted = await findWorkbookSave(client, intent);
    if (accepted && accepted.workbook_id === workbookId) return accepted;
    throw error;
  }
}
