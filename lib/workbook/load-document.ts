import { getOptionalSupabasePublicEnv } from "@/lib/supabase/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { parseWorkbookDocument } from "@/lib/workbook/document-v1";

export async function loadOwnedWorkbookDocument(pageId: string) {
  if (!getOptionalSupabasePublicEnv()) throw new Error("Workbooks are unavailable");
  const client = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await client.auth.getUser();
  if (authError && authError.name !== "AuthSessionMissingError") throw authError;
  if (!user) return null;
  const { data, error } = await client
    .from("player_workbook_pages")
    .select("document, player_workbooks!inner(archived_at)")
    .eq("id", pageId)
    .eq("player_id", user.id)
    .is("player_workbooks.archived_at", null)
    .maybeSingle();
  if (error) throw new Error("The Workbook page could not be loaded. Please try again.");
  return data ? parseWorkbookDocument(data.document) : null;
}
