"use client";

import Link from "next/link";
import { useCallback, useId, useRef, useState, type FormEvent } from "react";

import { ARPEGGIO_CHORDS } from "@/lib/codex/v2/expanded-arpeggios";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type { WorkbookArpeggioPhrase } from "@/lib/workbook/arpeggio-phrase";
import {
  arpeggioWorkbookChoices,
  createArpeggioPage,
  findArpeggioSave,
  getArpeggioSaveClient,
  finishArpeggioSave,
  type ArpeggioPageIntent,
} from "@/lib/workbook/arpeggio-save";
import type { WorkbookClient } from "@/lib/workbook/repository";
import styles from "./arpeggio-workbook-save.module.css";

type Choices = Awaited<ReturnType<typeof arpeggioWorkbookChoices>>;
type SavedPage = Awaited<ReturnType<typeof finishArpeggioSave>> & { workbookTitle: string };
const getClient = () => createBrowserSupabaseClient() as unknown as WorkbookClient;

export function ArpeggioWorkbookSave({ phrase }: { phrase: WorkbookArpeggioPhrase | null }) {
  const panelId = useId();
  const lock = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const focusPicker = useCallback((element: HTMLFormElement | null) => element?.focus(), []);
  const focusSavedLink = useCallback((element: HTMLAnchorElement | null) => element?.focus(), []);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [choices, setChoices] = useState<Choices>();
  const [targetId, setTargetId] = useState("");
  const [newBookName, setNewBookName] = useState("");
  const [pageTitle, setPageTitle] = useState("");
  const [message, setMessage] = useState("");
  const [unconfirmed, setUnconfirmed] = useState<ArpeggioPageIntent | null>(null);
  const [noReceipt, setNoReceipt] = useState(false);
  const [saved, setSaved] = useState<SavedPage | null>(null);

  function setDestinations(next: Choices) {
    setChoices(next);
    setTargetId(next?.books[0]?.id ?? "");
  }

  async function loadPicker() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    if (!open) {
      setOpen(true);
      setSaved(null);
      setChoices(undefined);
      setNewBookName("");
      setPageTitle(
        phrase
          ? `${phrase.root} ${ARPEGGIO_CHORDS[phrase.quality].label.toLowerCase()} arpeggio`
          : "",
      );
    }
    try {
      setDestinations(await arpeggioWorkbookChoices(getClient()));
    } catch {
      setChoices(undefined);
      setMessage("Your workbooks could not be loaded. Try again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (lock.current || !choices || (!phrase && !unconfirmed)) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      const client = await getArpeggioSaveClient();
      const current = client ? await arpeggioWorkbookChoices(client) : null;
      if (!client || !current || current.ownerId !== choices.ownerId) {
        setDestinations(current);
        setUnconfirmed(null);
        setNoReceipt(false);
        setMessage("Your Player session changed. Choose where to save this arpeggio.");
        return;
      }
      let intent: ArpeggioPageIntent;
      let page;
      if (unconfirmed) {
        intent = unconfirmed;
        page = await findArpeggioSave(client, intent);
        if (!page) {
          setNoReceipt(true);
          setMessage("No saved page was found. Check again or start a new save.");
          return;
        }
      } else {
        if (!phrase || !pageTitle.trim()) return;
        const workbookTitle = targetId
          ? current.books.find((book) => book.id === targetId)?.title
          : newBookName.trim();
        if (!workbookTitle) {
          setDestinations(current);
          setMessage("Choose an available workbook or enter a new workbook name.");
          return;
        }
        intent = {
          ownerId: current.ownerId,
          workbookId: targetId || null,
          workbookTitle,
          pageTitle: pageTitle.trim(),
          phrase,
          requestId: crypto.randomUUID(),
        };
        try {
          page = await createArpeggioPage(client, intent);
        } catch (error) {
          // An explicit PostgreSQL rejection rolled back. A lost HTTP response is ambiguous.
          if (
            error instanceof Error &&
            "code" in error &&
            typeof error.code === "string" &&
            /^[0-9A-Z]{5}$/.test(error.code)
          ) {
            setMessage(
              "The workbook could not accept this page. Try again or choose another workbook.",
            );
          } else {
            setUnconfirmed(intent);
            setNoReceipt(false);
            setMessage(
              "The save could not be confirmed. Check for the saved page before trying again.",
            );
          }
          return;
        }
      }
      const accepted = await finishArpeggioSave(client, intent, page);
      setSaved({ ...accepted, workbookTitle: intent.workbookTitle });
      setOpen(false);
      setUnconfirmed(null);
      setNoReceipt(false);
    } catch {
      setMessage(
        unconfirmed
          ? "The save could not be checked. Try again when your connection is available."
          : "Your workbooks could not be reached. Try again.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <div className={styles.save}>
      {!open && (
        <div className="cv2-arpeggio-playback">
          <button
            type="button"
            ref={trigger}
            aria-expanded={false}
            aria-controls={panelId}
            disabled={!phrase}
            onClick={loadPicker}
          >
            Save this arpeggio to a workbook
          </button>
        </div>
      )}
      {open && (
        <form
          aria-label="Save arpeggio to a workbook"
          ref={focusPicker}
          tabIndex={-1}
          id={panelId}
          onSubmit={submit}
        >
          {choices && !unconfirmed && (
            <div className="cv2-arpeggio-controls">
              <label>
                Workbook
                <select
                  value={targetId}
                  disabled={busy}
                  onChange={(event) => setTargetId(event.target.value)}
                >
                  {choices.books.map((book) => (
                    <option key={book.id} value={book.id}>
                      {book.title}
                    </option>
                  ))}
                  <option value="">Create a new workbook</option>
                </select>
              </label>
              {!targetId && (
                <label>
                  New workbook name
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={newBookName}
                    disabled={busy}
                    onChange={(event) => setNewBookName(event.target.value)}
                  />
                </label>
              )}
              <label>
                Page title
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={pageTitle}
                  disabled={busy}
                  onChange={(event) => setPageTitle(event.target.value)}
                />
              </label>
            </div>
          )}
          {choices === null && (
            <p>
              Open{" "}
              <a href="/onboarding?next=/workbooks" target="_blank" rel="noopener noreferrer">
                Player setup in a new tab
              </a>{" "}
              to start as a guest, or{" "}
              <a href="/profile" target="_blank" rel="noopener noreferrer">
                sign in to your Player
              </a>
              . Then return here to load your workbooks.
            </p>
          )}
          {busy && (
            <p role="status">{choices ? "Checking your workbook…" : "Loading workbooks…"}</p>
          )}
          {message && <p role="alert">{message}</p>}
          <div className="cv2-arpeggio-playback">
            {choices ? (
              <button
                type="submit"
                disabled={
                  busy ||
                  (!unconfirmed &&
                    (!phrase || !pageTitle.trim() || (!targetId && !newBookName.trim())))
                }
              >
                {unconfirmed ? "Check saved page" : "Save as new page"}
              </button>
            ) : (
              !busy && (
                <button type="button" onClick={loadPicker}>
                  Load workbooks
                </button>
              )
            )}
            {(!unconfirmed || noReceipt) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (!unconfirmed) {
                    setOpen(false);
                    requestAnimationFrame(() => trigger.current?.focus());
                  }
                  setUnconfirmed(null);
                  setNoReceipt(false);
                  setMessage("");
                }}
              >
                {unconfirmed ? "Start a new save" : "Cancel"}
              </button>
            )}
          </div>
        </form>
      )}
      {saved && (
        <p role="status">
          {saved.warning ? "Arpeggio saved" : `“${saved.title}” saved`} to{" "}
          <strong>{saved.workbookTitle}</strong>. {saved.warning}{" "}
          <Link ref={focusSavedLink} href={`/workbooks?page=${encodeURIComponent(saved.pageId)}`}>
            Open saved page
          </Link>
        </p>
      )}
    </div>
  );
}
