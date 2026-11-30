"use client";

import { useMemo, useState } from "react";
import type { WorkbookPageRow, WorkbookRow } from "@/lib/workbook/repository";
import type { WorkbookDocumentV1 } from "@/lib/workbook/document-v1";
import { describeActivity, readActivityBlock } from "@/lib/workbook/codex-activity";
import { readArpeggioBlock } from "@/lib/workbook/arpeggio-phrase";
import styles from "./workbook-page-picker.module.css";

function searchableContents(document: WorkbookDocumentV1) {
  return document.blocks
    .flatMap((block): string[] => {
      switch (block.type) {
        case "heading":
        case "paragraph":
          return [block.content.map((run) => run.text).join("")];
        case "bullet_list":
        case "ordered_list":
          return block.items.map((item) => item.map((run) => run.text).join(""));
        case "chord_diagram":
          return [`Chord diagram · ${block.name}`];
        case "guitar_tab":
          return [`Guitar tablature · ${block.tuning.display_name}`];
        case "unsupported": {
          const activity = readActivityBlock(block.original);
          if (activity) return [describeActivity(activity).title];
          const phrase = readArpeggioBlock(block.original);
          return phrase ? [`${phrase.root} arpeggio · ${phrase.bpm} BPM`] : [];
        }
      }
      return [];
    })
    .filter((line) => line.trim())
    .join(" · ");
}

export function WorkbookPagePicker({
  pages,
  workbooks,
  onSelect,
  disabled = false,
  preferredPageIds = [],
  searchLabel = "Search Pages",
  compact = false,
}: {
  pages: WorkbookPageRow[];
  workbooks: WorkbookRow[];
  onSelect: (page: WorkbookPageRow) => void;
  disabled?: boolean;
  preferredPageIds?: readonly string[];
  searchLabel?: string;
  compact?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [includeArchived, setIncludeArchived] = useState(false);
  const index = useMemo(() => {
    const homes = new Map(
      workbooks
        .filter((book) => !book.archived_at || (!compact && includeArchived))
        .map((book) => [book.id, book]),
    );
    return pages
      .flatMap((page) => {
        const home = homes.get(page.workbook_id);
        return home ? [{ page, home, description: searchableContents(page.document) }] : [];
      })
      .sort(
        (a, b) =>
          b.page.updated_at.localeCompare(a.page.updated_at) ||
          a.page.title.localeCompare(b.page.title) ||
          a.page.id.localeCompare(b.page.id),
      );
  }, [pages, workbooks, compact, includeArchived]);
  const filter = query.trim().toLocaleLowerCase();
  const preferred = new Set(preferredPageIds);
  const matches = index.filter(
    ({ page, home, description }) =>
      !filter ||
      [page.title, home.title, description].some((text) =>
        text.toLocaleLowerCase().includes(filter),
      ),
  );
  const rows = preferred.size
    ? [
        ...matches.filter(({ page }) => preferred.has(page.id)),
        ...matches.filter(({ page }) => !preferred.has(page.id)),
      ]
    : matches;
  return (
    <div className={styles.picker} data-compact={compact}>
      <label className={styles.search}>
        {searchLabel}
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Page title, Workbook, or musical material"
        />
      </label>
      {!compact && workbooks.some((book) => book.archived_at) && (
        <label className={styles.includeArchived}>
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(event) => setIncludeArchived(event.target.checked)}
          />{" "}
          Include archived Workbooks
        </label>
      )}
      {rows.length ? (
        <>
          {!compact && (
            <p className={styles.count}>
              {rows.length} {rows.length === 1 ? "Page" : "Pages"} · Recently edited first
            </p>
          )}
          <ul className={styles.list} aria-label="Available Pages">
            {rows.map(({ page, home, description }) => (
              <li key={page.id}>
                <button type="button" onClick={() => onSelect(page)} disabled={disabled}>
                  <span className={styles.title}>{page.title}</span>
                  <span className={styles.home}>
                    {home.title}
                    {home.archived_at ? " · Archived" : ""}
                  </span>
                  {!compact && description && (
                    <span className={styles.description}>{description.slice(0, 150)}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className={styles.count}>
          {filter ? "No Pages match your search." : "No Pages available here yet."}
        </p>
      )}
    </div>
  );
}
