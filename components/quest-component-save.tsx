"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import type { JourneyTopic } from "@/lib/quest/journey-topics";
import type { CodexLessonWorkbookSource } from "@/lib/workbook/lesson-template";
import { componentExplorePages, recentQuestWorkbook } from "@/lib/workbook/quest-component";
import {
  linkQuestWorkbookPages,
  saveQuestComponent,
  type ComponentSaveChoice,
} from "@/lib/workbook/save-quest-component";
import { getWorkbookSaveClient } from "@/lib/workbook/save-page";
import type {
  WorkbookContextLinkRow,
  WorkbookPageRow,
  WorkbookRow,
} from "@/lib/workbook/repository";
import { WorkbookPagePicker } from "./workbook-page-picker";
import styles from "./quest-component-save.module.css";

type Props = {
  mode: "add" | "bookmark";
  questId: string;
  questTitle: string;
  playerId: string;
  topic: JourneyTopic;
  lesson?: CodexLessonWorkbookSource | null;
  workbooks: WorkbookRow[];
  pages: WorkbookPageRow[];
  links: WorkbookContextLinkRow[];
  disabled?: boolean;
  triggerLabel?: string;
  hideTrigger?: boolean;
  onSaved: (workbook: WorkbookRow, page: WorkbookPageRow, link: WorkbookContextLinkRow) => void;
};

type Receipt = { requestId: string; choice: ComponentSaveChoice };

function readReceipt(key: string): Receipt | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? "null");
    return typeof value?.requestId === "string" &&
      ["destination", "workbookName", "title", "tags", "existingPageId"].every(
        (field) => typeof value.choice?.[field] === "string",
      )
      ? value
      : null;
  } catch {
    return null;
  }
}

export function QuestComponentSave(props: Props) {
  const { playerId, questId, topic, mode, lesson } = props;
  const storageKey = JSON.stringify([
    "sound-uncharted:component-save:v1",
    playerId,
    questId,
    topic.key,
    mode,
    lesson?.moduleId,
  ]);
  return <ComponentSaveDialog key={storageKey} {...props} storageKey={storageKey} />;
}

function ComponentSaveDialog(props: Props & { storageKey: string }) {
  const { mode, topic, lesson, questId, playerId, pages, workbooks, links, storageKey } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const busy = useRef(false);
  const labelId = useId();
  const [form, setForm] = useState<ComponentSaveChoice | null>(null);
  const [source, setSource] = useState<"new" | "page" | "workbook">("new");
  const [sourceBookId, setSourceBookId] = useState("");
  const linkExisting = source === "page";
  const activeBooks = workbooks.filter((book) => book.kind === "WORKBOOK" && !book.archived_at);
  const sourceBook = activeBooks.find((book) => book.id === sourceBookId);
  const bookPages =
    source === "workbook" ? pages.filter((page) => page.workbook_id === sourceBookId) : [];
  const alreadyLinked = new Set(
    (bookPages.length ? componentExplorePages(questId, topic, bookPages, links) : []).map(
      (page) => page.id,
    ),
  );
  const toLink = bookPages.filter((page) => !alreadyLinked.has(page.id));
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState("");
  const label =
    props.triggerLabel ??
    (mode === "bookmark" ? "Save activity to Workbook" : `Add page to ${topic.name}`);

  function remember(value: Receipt | null) {
    setReceipt(value);
    try {
      if (value) sessionStorage.setItem(storageKey, JSON.stringify(value));
      else sessionStorage.removeItem(storageKey);
    } catch {
      /* A blocked storage policy still allows retry while this dialog is mounted. */
    }
  }
  function open() {
    const previous = readReceipt(storageKey) ?? receipt;
    const current = recentQuestWorkbook(questId, workbooks, pages, links);
    setReceipt(previous);
    setForm(
      previous?.choice ?? {
        destination: current?.id ?? "quest",
        workbookName: props.questTitle.slice(0, 120),
        title: (lesson?.title ?? topic.name).slice(0, 120),
        tags: "",
        existingPageId: "",
      },
    );
    setSource("new");
    setSourceBookId(current?.id ?? activeBooks[0]?.id ?? "");
    setSaved("");
    setMessage(previous ? "Check the previous save to finish linking your page." : "");
    dialog.current?.showModal();
  }
  function field(key: keyof ComponentSaveChoice, value: string) {
    setForm((current) => current && { ...current, [key]: value });
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!form || busy.current || props.disabled || (linkExisting && !form.existingPageId)) return;
    busy.current = true;
    setPending(true);
    setMessage("");
    const choice = receipt?.choice ?? {
      ...form,
      existingPageId: linkExisting ? form.existingPageId : "",
    };
    const requestId = receipt?.requestId ?? crypto.randomUUID();
    try {
      const client = await getWorkbookSaveClient();
      if (!client) throw new Error("Reopen the Quest with your Player before saving.");
      if (source === "workbook") {
        if (!sourceBook || !toLink.length) return;
        const result = await linkQuestWorkbookPages(
          client,
          props,
          sourceBook.id,
          toLink.map((page) => page.id),
          ({ book, page, link }) => props.onSaved(book, page, link),
        );
        if (result.remaining.length) {
          setMessage(
            `${alreadyLinked.size + result.linked} of ${bookPages.length} pages confirmed. Check the remaining ${result.remaining.length} and retry.`,
          );
        } else {
          setSaved(
            `Linked ${result.linked} ${result.linked === 1 ? "page" : "pages"} from “${sourceBook.title}” to ${topic.name}.`,
          );
        }
        return;
      }
      const write = () =>
        saveQuestComponent(client, props, choice, requestId, Boolean(receipt), () =>
          remember({ requestId, choice }),
        );
      // Serialize independent, explicit saves from this browser while selecting the Quest's default Workbook.
      const result = navigator.locks
        ? await navigator.locks.request(`quest-workbook:${playerId}:${questId}`, write)
        : await write();
      remember(null);
      setSaved(`“${result.page.title}” is linked to ${topic.name} in ${result.book.title}.`);
      props.onSaved(result.book, result.page, result.link);
    } catch (error) {
      setMessage(
        error instanceof Error && !error.message.includes(":")
          ? error.message
          : "Your save could not be confirmed. Check the saved page or try again.",
      );
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  const selected = pages.find((page) => page.id === form?.existingPageId);
  return (
    <>
      <button
        type="button"
        className={props.triggerLabel ? `text-link ${styles.discoveryTrigger}` : styles.trigger}
        aria-label={label}
        title={label}
        disabled={props.disabled}
        hidden={props.hideTrigger}
        onClick={open}
      >
        {props.triggerLabel ? (
          props.triggerLabel
        ) : mode === "bookmark" ? (
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            aria-hidden="true"
          >
            <path d="M6 4h12v16l-6-4-6 4z" />
          </svg>
        ) : (
          <span aria-hidden="true">+</span>
        )}
      </button>
      <dialog
        aria-labelledby={labelId}
        ref={dialog}
        className={styles.dialog}
        onCancel={(event) => {
          if (busy.current) event.preventDefault();
        }}
      >
        <h2 id={labelId}>{label}</h2>
        {saved ? (
          <>
            <p role="status">{saved}</p>
            <button
              type="button"
              className="action-button action-button--primary"
              onClick={() => dialog.current?.close()}
            >
              Done
            </button>
          </>
        ) : (
          form && (
            <form onSubmit={(event) => void submit(event)}>
              {mode === "add" && !receipt && (
                <div className={styles.modes} role="group" aria-label="Page source">
                  <button
                    type="button"
                    aria-pressed={source === "new"}
                    disabled={pending}
                    onClick={() => {
                      setSource("new");
                      setMessage("");
                    }}
                  >
                    New page
                  </button>
                  <button
                    type="button"
                    aria-pressed={linkExisting}
                    disabled={pending}
                    onClick={() => {
                      setSource("page");
                      setMessage("");
                    }}
                  >
                    Link existing page
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    aria-pressed={source === "workbook"}
                    onClick={() => {
                      setSource("workbook");
                      setMessage("");
                    }}
                  >
                    Link a Workbook
                  </button>
                </div>
              )}
              {source === "workbook" ? (
                <fieldset disabled={pending}>
                  <label>
                    Source Workbook
                    <select
                      value={sourceBookId}
                      onChange={(event) => {
                        setSourceBookId(event.target.value);
                        setMessage("");
                      }}
                    >
                      {!activeBooks.length && <option value="">No active Workbooks</option>}
                      {activeBooks.map((book) => (
                        <option key={book.id} value={book.id}>
                          {book.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  {sourceBook && (
                    <>
                      <p>
                        {toLink.length} {toLink.length === 1 ? "page" : "pages"} to link ·{" "}
                        {alreadyLinked.size} already linked
                      </p>
                      <p>
                        These pages stay in their home Workbook and appear as references in Craft.
                        Future pages can be added here.
                      </p>
                      {!topic.moduleKey && toLink.length > 0 && (
                        <small>The component name will be added to each linked page.</small>
                      )}
                      {toLink.length > 0 && (
                        <details>
                          <summary>Pages to link</summary>
                          <ul>
                            {toLink.map((page) => (
                              <li key={page.id}>{page.title}</li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </>
                  )}
                </fieldset>
              ) : linkExisting ? (
                <>
                  <WorkbookPagePicker
                    compact
                    pages={pages}
                    workbooks={workbooks}
                    disabled={pending}
                    onSelect={(page) => field("existingPageId", page.id)}
                  />
                  {selected && <p>Selected page · {selected.title}</p>}
                  {!topic.moduleKey && (
                    <p>The component name will be added to the page so you can find it in Craft.</p>
                  )}
                </>
              ) : (
                <fieldset disabled={pending || Boolean(receipt)}>
                  <label>
                    Page title
                    <input
                      required
                      maxLength={120}
                      value={form.title}
                      onChange={(e) => field("title", e.target.value)}
                    />
                  </label>
                  <label>
                    Workbook
                    <select
                      value={form.destination}
                      onChange={(e) => field("destination", e.target.value)}
                    >
                      {form.destination === "quest" && (
                        <option value="quest">New Quest Workbook</option>
                      )}
                      {workbooks
                        .filter((book) => book.kind === "WORKBOOK" && !book.archived_at)
                        .map((book) => (
                          <option key={book.id} value={book.id}>
                            {book.title}
                          </option>
                        ))}
                      <option value="new">New Workbook…</option>
                      {!workbooks.some(
                        (book) => book.kind === "QUICK_NOTES" && book.archived_at,
                      ) && <option value="quick-notes">Quick Notes</option>}
                    </select>
                  </label>
                  {(form.destination === "new" || form.destination === "quest") && (
                    <label>
                      Workbook name
                      <input
                        required
                        maxLength={120}
                        value={form.workbookName}
                        onChange={(e) =>
                          setForm({ ...form, workbookName: e.target.value, destination: "new" })
                        }
                      />
                    </label>
                  )}
                  <label>
                    Tags
                    <input
                      maxLength={240}
                      value={form.tags}
                      placeholder="e.g. triads, ear training"
                      onChange={(e) => field("tags", e.target.value)}
                    />
                  </label>
                  <small>Separate tags with commas. Find them later on your Workbook shelf.</small>
                </fieldset>
              )}
              {message && <p role="status">{message}</p>}
              <div className={styles.actions}>
                <button
                  className="action-button action-button--primary"
                  type="submit"
                  disabled={
                    pending ||
                    (linkExisting && !selected) ||
                    (source === "workbook" && !toLink.length)
                  }
                >
                  {pending
                    ? "Saving…"
                    : source === "workbook"
                      ? `Link ${toLink.length} ${toLink.length === 1 ? "page" : "pages"}`
                      : receipt
                        ? "Check saved page"
                        : linkExisting
                          ? "Link page"
                          : "Save page"}
                </button>
                {receipt && message.startsWith("No saved page") && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      remember(null);
                      setMessage("");
                    }}
                  >
                    Start a new save
                  </button>
                )}
                <button
                  className="action-button action-button--secondary"
                  type="button"
                  disabled={pending}
                  onClick={() => dialog.current?.close()}
                >
                  Cancel
                </button>
              </div>
            </form>
          )
        )}
      </dialog>
    </>
  );
}
