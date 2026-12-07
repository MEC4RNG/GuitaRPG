"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { workbookContextHref } from "@/lib/workbook/context";
import {
  attachWorkbookContext,
  createQuickNote,
  readWorkbookUser,
  type WorkbookContextLinkRow,
  type WorkbookPageRow,
} from "@/lib/workbook/repository";
import { findWorkbookSave, getWorkbookSaveClient } from "@/lib/workbook/save-page";
import type { WorkbookNoteTarget } from "./workbook-editor-prototype";
import styles from "./guided-quest-notes.module.css";

type NoteStage = "EXPLORE" | "CRAFT";
type NoteDestination = { kind: "quick" } | { kind: "page"; pageId: string; title: string };
type NoteIntent = { requestId: string; destination: NoteDestination };
type NoteDraft = { text: string; pending?: NoteIntent };

function readDraft(key: string): NoteDraft {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (typeof draft?.text !== "string") return { text: "" };
    const { pending, text } = draft;
    if (typeof draft.requestId === "string")
      return { text, pending: { destination: { kind: "quick" }, requestId: draft.requestId } };
    if (typeof pending?.requestId !== "string") return { text };
    const destination = pending.destination;
    if (
      destination?.kind === "quick" ||
      (destination?.kind === "page" &&
        typeof destination.pageId === "string" &&
        typeof destination.title === "string")
    )
      return { text, pending };
    return { text };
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
  currentPage,
  editorPending = false,
  onSaved,
}: {
  playerId: string;
  questId: string;
  stage: NoteStage;
  pages: WorkbookPageRow[];
  links: WorkbookContextLinkRow[];
  archived: boolean;
  objective?: boolean;
  currentPage?: WorkbookNoteTarget | null;
  editorPending?: boolean;
  onSaved: (page: WorkbookPageRow, link: WorkbookContextLinkRow) => void;
}) {
  const storageKey = `sound-uncharted:guided-note:${playerId}:${questId}`;
  const [draft, setDraft] = useState(() => readDraft(storageKey));
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [missingReceipt, setMissingReceipt] = useState(false);
  const savingRef = useRef(false);
  const fieldId = useId();
  const destinationId = useId();
  const recentIds = [
    ...new Set(
      links
        .filter((link) => link.stage === null && link.relationship === "REFERENCE")
        .sort((left, right) => right.created_at.localeCompare(left.created_at))
        .map((link) => link.page_id),
    ),
  ];
  const recent = recentIds
    .map((id) => pages.find((page) => page.id === id))
    .filter((page): page is WorkbookPageRow => Boolean(page))
    .slice(0, 3);
  const activity = objective ? "Objective" : "Quest";
  const pendingDestination = draft.pending?.destination;
  const expectedPageId = pendingDestination?.kind === "page" ? pendingDestination.pageId : null;
  const canAppend =
    !archived &&
    !editorPending &&
    Boolean(currentPage?.editable) &&
    (!expectedPageId || currentPage?.pageId === expectedPageId);
  let destinationLabel = "Open a Workbook page in Edit mode to add a note to it.";
  if (pendingDestination?.kind === "quick") destinationLabel = "Destination: Quick Notes";
  else if (pendingDestination?.kind === "page" && pendingDestination.pageId !== currentPage?.pageId)
    destinationLabel = `Reopen ${pendingDestination.title} in Edit mode to retry.`;
  else if (editorPending)
    destinationLabel = "Wait for the Workbook to show Saved before adding to it.";
  else if (currentPage)
    destinationLabel = currentPage.editable
      ? `Current page: ${currentPage.title}`
      : `${currentPage.title} is read only here. Open it in Edit mode to add a note.`;

  function remember(value: NoteDraft) {
    setDraft(value);
    try {
      if (value.text || value.pending) sessionStorage.setItem(storageKey, JSON.stringify(value));
      else sessionStorage.removeItem(storageKey);
    } catch {
      // The in-memory draft remains available.
    }
  }

  async function save(kind: NoteDestination["kind"]) {
    if (
      savingRef.current ||
      archived ||
      !draft.text.trim() ||
      (pendingDestination && pendingDestination.kind !== kind)
    )
      return;
    const destination: NoteDestination | null =
      pendingDestination ??
      (kind === "quick"
        ? { kind: "quick" }
        : currentPage
          ? { kind: "page", pageId: currentPage.pageId, title: currentPage.title }
          : null);
    if (!destination || (destination.kind === "page" && !canAppend)) return;
    const pending = draft.pending ?? { destination, requestId: crypto.randomUUID() };
    savingRef.current = true;
    setSaving(true);
    setMessage("");
    setMissingReceipt(false);
    try {
      if (destination.kind === "page") {
        if (!currentPage) return;
        remember({ ...draft, pending });
        const result = await currentPage.appendNote({
          pageId: destination.pageId,
          requestId: pending.requestId,
          text: draft.text,
        });
        if (result === "conflict") {
          setMessage("This page changed elsewhere. Review the latest page, then retry the note.");
          return;
        }
        if (result === "blocked") {
          setMessage("Wait for the page to show Saved before adding the note.");
          return;
        }
        remember({ text: "" });
        setMessage(`Added to ${currentPage.title}.`);
        return;
      }
      const api = await getWorkbookSaveClient();
      if (!api || (await readWorkbookUser(api))?.id !== playerId) {
        setMessage(
          `Your Player session changed. Return to this ${activity} as its owner to save the note.`,
        );
        return;
      }
      const { requestId } = pending;
      let page: WorkbookPageRow | null;
      if (draft.pending) {
        page = await findWorkbookSave(api, { ownerId: playerId, requestId });
        if (!page) {
          setMissingReceipt(true);
          setMessage("No saved copy was found. Check again or start a new save with this text.");
          return;
        }
      } else {
        remember({ ...draft, pending });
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
        destination.kind === "page"
          ? "The note save could not be confirmed. Retry to check the same save."
          : `The save or ${activity} link could not be confirmed. Check the save to continue.`,
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <section className={`guided-quest-notes ${styles.notes}`} aria-label={`${activity} notes`}>
      {!archived && (
        <form className={styles.form} onSubmit={(event) => event.preventDefault()}>
          <label htmlFor={fieldId}>Practice note</label>
          <textarea
            id={fieldId}
            rows={3}
            maxLength={4000}
            value={draft.text}
            disabled={saving}
            readOnly={Boolean(draft.pending)}
            placeholder="What did you hear or want to try next?"
            onChange={(event) => {
              remember({ text: event.target.value });
              setMessage("");
            }}
          />
          <p id={destinationId} className={styles.destination}>
            {destinationLabel}
          </p>
          <div className={styles.actions}>
            <button
              className="action-button action-button--secondary"
              type="button"
              aria-describedby={destinationId}
              disabled={
                saving || !draft.text.trim() || !canAppend || pendingDestination?.kind === "quick"
              }
              onClick={() => void save("page")}
            >
              {pendingDestination?.kind === "page"
                ? "Retry Add to Current Page"
                : "Add to Current Page"}
            </button>
            <button
              className="action-button action-button--secondary"
              type="button"
              disabled={saving || !draft.text.trim() || pendingDestination?.kind === "page"}
              onClick={() => void save("quick")}
            >
              {pendingDestination?.kind === "quick" ? "Check save and link" : "Save as Quick Note"}
            </button>
          </div>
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
      {(saving || message) && <p role="status">{saving ? "Saving note…" : message}</p>}
      {recent.length > 0 && (
        <div className={styles.recent}>
          <h3>Recent notes</h3>
          <ul>
            {recent.map((page) => (
              <li key={page.id}>
                <Link className="text-link" href={`/workbooks?page=${page.id}`}>
                  {page.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!archived && (
        <Link className="text-link" href={workbookContextHref(questId, stage, "REFERENCE")}>
          Open or link a Workbook page
        </Link>
      )}
    </section>
  );
}
