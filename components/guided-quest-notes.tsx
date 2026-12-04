"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { workbookContextHref } from "@/lib/workbook/context";
import {
  attachWorkbookContext,
  createQuickNote,
  readWorkbookUser,
  type WorkbookContextLinkRow,
  type WorkbookPageRow,
} from "@/lib/workbook/repository";
import { findWorkbookSave, getWorkbookSaveClient } from "@/lib/workbook/save-page";

type NoteStage = "EXPLORE" | "CRAFT";
type NoteDraft = { text: string; requestId?: string };

function readDraft(key: string): NoteDraft {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (
      typeof draft?.text === "string" &&
      (draft.requestId === undefined || typeof draft.requestId === "string")
    ) {
      return { text: draft.text, requestId: draft.requestId };
    }
  } catch {
    // The note can still be written and saved with browser storage unavailable.
  }
  return { text: "" };
}

export function GuidedQuestNotes({
  playerId,
  questId,
  stage,
  pages,
  links,
  archived,
  objective = false,
  onSaved,
}: {
  playerId: string;
  questId: string;
  stage: NoteStage;
  pages: WorkbookPageRow[];
  links: WorkbookContextLinkRow[];
  archived: boolean;
  objective?: boolean;
  onSaved: (page: WorkbookPageRow, link: WorkbookContextLinkRow) => void;
}) {
  const storageKey = `sound-uncharted:guided-note:${playerId}:${questId}`;
  const [draft, setDraft] = useState(() => readDraft(storageKey));
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [missingReceipt, setMissingReceipt] = useState(false);
  const savingRef = useRef(false);
  const linkedIds = new Set(links.map((item) => item.page_id));
  const linkedPages = pages.filter((page) => linkedIds.has(page.id));
  const activity = objective ? "Objective" : "Quest";

  function remember(value: NoteDraft) {
    setDraft(value);
    try {
      if (value.text || value.requestId) sessionStorage.setItem(storageKey, JSON.stringify(value));
      else sessionStorage.removeItem(storageKey);
    } catch {
      // The in-memory draft remains available.
    }
  }

  async function save() {
    if (savingRef.current || archived || !draft.text.trim()) return;
    savingRef.current = true;
    setSaving(true);
    setMessage("");
    setMissingReceipt(false);
    try {
      const api = await getWorkbookSaveClient();
      if (!api || (await readWorkbookUser(api))?.id !== playerId) {
        setMessage(
          `Your Player session changed. Return to this ${activity} as its owner to save the note.`,
        );
        return;
      }
      const requestId = draft.requestId ?? crypto.randomUUID();
      const intent = { ...draft, requestId };
      let page: WorkbookPageRow | null;
      if (draft.requestId) {
        page = await findWorkbookSave(api, { ownerId: playerId, requestId });
        if (!page) {
          setMissingReceipt(true);
          setMessage("No saved copy was found. Check again or start a new save with this text.");
          return;
        }
      } else {
        remember(intent);
        page = (
          await createQuickNote(api, {
            title: draft.text.trim().split("\n")[0].slice(0, 80),
            requestId,
            document: {
              type: "GUITARPG_WORKBOOK_DOCUMENT_V1",
              schema_version: 1,
              blocks: [
                {
                  id: crypto.randomUUID(),
                  version: 1,
                  type: "paragraph",
                  content: [{ text: draft.text.trim() }],
                },
              ],
            },
          })
        ).page;
      }
      const link = await attachWorkbookContext(api, {
        questId,
        pageId: page.id,
        stage: null,
        relationship: "REFERENCE",
      });
      onSaved(page, link);
      remember({ text: "" });
      setMessage("Saved in Quick Notes.");
    } catch {
      setMessage(
        `The save or ${activity} link could not be confirmed. Check the save to continue.`,
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <section className="guided-quest-notes" aria-label={`${activity} notes`}>
      {!archived && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <label htmlFor="guided-practice-note">Practice note</label>
          <textarea
            id="guided-practice-note"
            rows={3}
            maxLength={4000}
            value={draft.text}
            disabled={saving || Boolean(draft.requestId)}
            placeholder="What did you hear or want to try next?"
            onChange={(event) => {
              remember({ text: event.target.value });
              setMessage("");
            }}
          />
          <button
            className="action-button action-button--secondary"
            type="submit"
            disabled={saving || !draft.text.trim()}
          >
            {saving ? "Saving…" : draft.requestId ? "Check save and link" : "Save to Quick Notes"}
          </button>
          {missingReceipt && (
            <button
              type="button"
              className="text-link"
              onClick={() => {
                remember({ text: draft.text });
                setMissingReceipt(false);
                setMessage("");
              }}
            >
              Start a new save
            </button>
          )}
        </form>
      )}
      {message && <p role="status">{message}</p>}
      <h3>Linked Workbook pages</h3>
      {linkedPages.length ? (
        <ul>
          {linkedPages.map((page) => {
            const link = links.find((item) => item.page_id === page.id)!;
            const excerpt = page.document.blocks.find((block) => block.type === "paragraph");
            const text =
              excerpt?.type === "paragraph"
                ? excerpt.content.map((part) => part.text).join("")
                : "";
            return (
              <li key={page.id}>
                <Link
                  className="text-link"
                  href={
                    link.stage
                      ? workbookContextHref(questId, link.stage, link.relationship, {
                          pageId: page.id,
                        })
                      : `/workbooks?page=${page.id}`
                  }
                >
                  {page.title}
                </Link>
                {text && text !== page.title && <p>{text}</p>}
              </li>
            );
          })}
        </ul>
      ) : (
        <p>No Workbook pages are linked to this {activity} yet.</p>
      )}
      {!archived && (
        <Link className="text-link" href={workbookContextHref(questId, stage, "REFERENCE")}>
          Open or link a Workbook page
        </Link>
      )}
    </section>
  );
}
