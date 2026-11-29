import { createClient } from "@supabase/supabase-js";

import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { arpeggioWorkbookDocument, type WorkbookArpeggioPhrase } from "./arpeggio-phrase";
import {
  createPage,
  createWorkbook,
  readWorkbookUser,
  savePage,
  type WorkbookClient,
  type WorkbookPageRow,
  type WorkbookRow,
} from "./repository";

type Destination = Pick<WorkbookRow, "id" | "title" | "archived_at">;

/** Bind identity verification and every write in this save to the same session, even across a tab switch. */
export async function getArpeggioSaveClient(): Promise<WorkbookClient | null> {
  const { auth } = createBrowserSupabaseClient();
  const { data, error } = await auth.getSession();
  if (error) throw new Error("Player session unavailable");
  const accessToken = data.session?.access_token;
  if (!accessToken) return null;
  const { url, publishableKey } = getSupabasePublicEnv();
  const database = createClient(url, publishableKey, { accessToken: async () => accessToken });
  return {
    auth: { getUser: () => auth.getUser(accessToken) },
    from: database.from.bind(database),
    rpc: database.rpc.bind(database),
  } as unknown as WorkbookClient;
}

export async function arpeggioWorkbookChoices(client: WorkbookClient) {
  const user = await readWorkbookUser(client);
  if (!user) return null;
  const books = await client
    .from<Destination[]>("player_workbooks")
    .select("id,title,archived_at")
    .eq("player_id", user.id)
    .eq("kind", "WORKBOOK")
    .order("updated_at", { ascending: false });
  if (books.error) throw new Error("Workbooks unavailable");
  return {
    ownerId: user.id,
    books: (books.data ?? []).filter((book) => !book.archived_at),
  };
}

export type ArpeggioPageIntent = {
  ownerId: string;
  workbookId: string | null;
  workbookTitle: string;
  pageTitle: string;
  phrase: WorkbookArpeggioPhrase;
  requestId: string;
};

export async function createArpeggioPage(client: WorkbookClient, intent: ArpeggioPageIntent) {
  const document = arpeggioWorkbookDocument(intent.phrase);
  return intent.workbookId
    ? createPage(client, intent.workbookId, intent.pageTitle, document, intent.requestId)
    : (
        await createWorkbook(client, intent.workbookTitle, {
          document,
          requestId: intent.requestId,
        })
      ).page;
}

/** The creation RPCs record the request on revision one; reissuing them could create a second page. */
export async function findArpeggioSave(client: WorkbookClient, intent: ArpeggioPageIntent) {
  const revision = await client
    .from<{ page_id: string }>("player_workbook_page_revisions")
    .select("page_id")
    .eq("player_id", intent.ownerId)
    .eq("request_id", intent.requestId)
    .maybeSingle();
  if (revision.error) throw new Error("Save receipt unavailable");
  if (!revision.data) return null;
  const page = await client
    .from<WorkbookPageRow>("player_workbook_pages")
    .select("*")
    .eq("player_id", intent.ownerId)
    .eq("id", revision.data.page_id)
    .maybeSingle();
  if (page.error) throw new Error("Saved page unavailable");
  return page.data;
}

export async function finishArpeggioSave(
  client: WorkbookClient,
  intent: ArpeggioPageIntent,
  page: WorkbookPageRow,
) {
  // A new Workbook is created atomically with its document under the title “First page”.
  // Apply the chosen title only to the original revision. Keep any newer page edits intact.
  if (!intent.workbookId && page.revision === 1 && page.title !== intent.pageTitle) {
    try {
      const saved = await savePage(
        client,
        { ...page, title: intent.pageTitle },
        crypto.randomUUID(),
      );
      if (saved.status === "accepted")
        return { pageId: page.id, title: saved.page.title, warning: "" };
    } catch {
      // The document was already committed even when its separate title update fails.
    }
    return {
      pageId: page.id,
      title: page.title,
      warning: "Open the page to check its title.",
    };
  }
  return { pageId: page.id, title: page.title, warning: "" };
}
