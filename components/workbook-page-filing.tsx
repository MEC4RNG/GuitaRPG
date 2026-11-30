"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { addPageLink, makePageVariation, removePageLink } from "@/lib/workbook/page-library";
import {
  readWorkbookUser,
  type WorkbookClient,
  type WorkbookPageRow,
  type WorkbookRow,
} from "@/lib/workbook/repository";
import { getWorkbookSaveClient } from "@/lib/workbook/save-page";
import { WorkbookAssociations } from "./workbook-associations";

export function WorkbookPageFiling({
  page,
  home,
  workbooks,
  linkedBooks,
  getClient,
  disabled,
  onMembershipChange,
  onVariation,
}: {
  page: WorkbookPageRow;
  home: WorkbookRow;
  workbooks: WorkbookRow[];
  linkedBooks: WorkbookRow[];
  getClient: () => WorkbookClient;
  disabled: boolean;
  onMembershipChange: (workbookId: string, linked: boolean) => void;
  onVariation: (page: WorkbookPageRow) => void;
}) {
  const [mode, setMode] = useState<"link" | "variation" | null>(null);
  const [target, setTarget] = useState("");
  const [title, setTitle] = useState(`${page.title.slice(0, 108)} variation`);
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const receipt = useRef<{ key: string; id: string } | null>(null);
  const [notice, setNotice] = useState("");
  const [created, setCreated] = useState<WorkbookPageRow | null>(null);
  const destinations = workbooks.filter(
    (book) =>
      !book.archived_at &&
      book.kind === "WORKBOOK" &&
      (mode === "variation" ||
        (book.id !== home.id && !linkedBooks.some((linked) => linked.id === book.id))),
  );
  const destination = destinations.find((book) => book.id === target);
  const locked = disabled || busy;
  const run = async (action: "link" | "variation" | "remove", workbookId: string) => {
    if (working.current || disabled) return;
    working.current = true;
    setBusy(true);
    setNotice("");
    setCreated(null);
    try {
      const client = await getWorkbookSaveClient();
      if (!client || (await readWorkbookUser(client))?.id !== home.player_id) {
        setNotice("Your Player has changed. Reload your Workbooks before continuing.");
        return;
      }
      if (action === "variation") {
        const key = JSON.stringify([page.id, workbookId, title.trim()]);
        if (receipt.current?.key !== key) receipt.current = { key, id: crypto.randomUUID() };
        const newPage = await makePageVariation(
          client,
          page.id,
          workbookId,
          receipt.current.id,
          title.trim(),
        );
        receipt.current = null;
        onVariation(newPage);
        setCreated(newPage);
        setNotice("Variation saved.");
      } else {
        if (action === "link") await addPageLink(client, page.id, workbookId);
        else await removePageLink(client, page.id, workbookId);
        onMembershipChange(workbookId, action === "link");
        const name = workbooks.find((book) => book.id === workbookId)?.title ?? "Workbook";
        setNotice(
          action === "link"
            ? `Page linked to ${name}.`
            : `Link removed from ${name}. The original stays in ${home.title}.`,
        );
      }
      setMode(null);
      setTarget("");
    } catch {
      setNotice("The change could not be confirmed. Try again.");
    } finally {
      working.current = false;
      setBusy(false);
    }
  };
  return (
    <section className="workbook-page-filing" aria-label="Organize this Page">
      <WorkbookAssociations
        pageId={page.id}
        getClient={getClient}
        refreshKey=""
        home={home}
        linkedBooks={linkedBooks}
        disabled={locked}
        onRemoveLink={(id) => void run("remove", id)}
      />
      {!home.archived_at && (
        <div className="workbook-page-filing__actions">
          {(["link", "variation"] as const).map((intent) => (
            <button
              key={intent}
              type="button"
              disabled={locked}
              aria-pressed={mode === intent}
              onClick={() => {
                setMode(mode === intent ? null : intent);
                if (intent === "variation" && mode !== "variation")
                  setTitle(`${Array.from(page.title).slice(0, 110).join("")} variation`);
                setTarget("");
                setNotice("");
                setCreated(null);
              }}
            >
              {intent === "link" ? "Add link to Workbook" : "Make a variation"}
            </button>
          ))}
        </div>
      )}
      {mode && !home.archived_at && (
        <form
          className="workbook-page-filing__form"
          onSubmit={(event) => {
            event.preventDefault();
            if (destination && !locked) void run(mode, destination.id);
          }}
        >
          <p>
            {mode === "link"
              ? "Edits to this Page appear in every Workbook that links to it."
              : "Start with a copy of this Page and edit it independently."}
          </p>
          {destinations.length ? (
            <>
              <label>
                Destination Workbook
                <select
                  value={target}
                  required
                  onChange={(e) => setTarget(e.target.value)}
                  disabled={locked}
                >
                  <option value="">Choose a Workbook</option>
                  {destinations.map((book) => (
                    <option key={book.id} value={book.id}>
                      {book.title}
                    </option>
                  ))}
                </select>
              </label>
              {mode === "variation" && (
                <label>
                  Variation title
                  <input
                    maxLength={120}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    disabled={locked}
                  />
                </label>
              )}
              <button
                type="submit"
                disabled={locked || !destination || (mode === "variation" && !title.trim())}
              >
                {mode === "link" ? "Add link" : "Create variation"}
              </button>
            </>
          ) : (
            <p>
              {mode === "link"
                ? "There are no other available Workbooks for this link."
                : "Create a Workbook to hold this variation."}{" "}
              <Link href="/workbooks">Go to Workbook Shelf</Link>
            </p>
          )}
        </form>
      )}
      <p role="status" className="workbook-filing-status">
        {notice}{" "}
        {created && (
          <Link href={`/workbooks?view=pages&page=${created.id}`}>Open {created.title}</Link>
        )}
      </p>
    </section>
  );
}
