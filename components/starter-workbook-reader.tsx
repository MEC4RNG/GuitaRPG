"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { stopMusicalPlayback } from "@/lib/music/playback-owner";
import {
  starterReaderHref,
  starterWorkbook,
  starterWorkshopHref,
} from "@/lib/workbook/frere-jacques";
import { WorkbookCover } from "./workbook-cover";
import { WorkbookDisplay } from "./workbook-display";
import {
  WorkbookReferenceReader,
  referenceOpeningPosition,
  type ReferenceOpeningPosition,
} from "./workbook-reference-reader";
import { WorkbookSave } from "./workbook-save";
import styles from "./starter-workbook.module.css";

export function StarterWorkbookReader({
  slug,
  initialExpanded = false,
}: {
  slug: (typeof starterWorkbook.pages)[number]["slug"];
  initialExpanded?: boolean;
}) {
  const page = starterWorkbook.pages.find((item) => item.slug === slug)!;
  const [reader, setReader] = useState<ReferenceOpeningPosition | true | null>(
    initialExpanded ? true : null,
  );
  const expandButton = useRef<HTMLButtonElement>(null);
  const stageName = { map: "Map", explore: "Explore", craft: "Craft" }[page.stage];
  return (
    <section className={`studio-atlas ${styles.reader}`} aria-labelledby="starter-title">
      <header className={styles.header}>
        <div className={styles.cover}>
          <WorkbookCover id={starterWorkbook.id} kind="WORKBOOK" sizes="68px" />
        </div>
        <div>
          <p className="sa-eyebrow">Starter Workbook</p>
          <h1 id="starter-title">{starterWorkbook.title}</h1>
        </div>
        <Link href="/workbooks" className="sa-button sa-button--secondary">
          Workbook shelf
        </Link>
      </header>
      <div className={styles.spread}>
        <nav className={styles.pages} aria-label="Workbook pages">
          <h2>Pages</h2>
          {starterWorkbook.pages.map((item) => (
            <Link
              href={starterReaderHref(item)}
              key={item.slug}
              aria-current={item.slug === slug ? "page" : undefined}
            >
              {item.title}
            </Link>
          ))}
        </nav>
        <section className={styles.page} aria-labelledby="starter-page-title">
          <h2 id="starter-page-title">{page.title}</h2>
          <button
            ref={expandButton}
            type="button"
            className="text-link"
            onClick={() => {
              stopMusicalPlayback();
              setReader(referenceOpeningPosition());
            }}
          >
            Expand reference
          </button>
          {reader ? (
            <WorkbookReferenceReader
              document={page.document}
              pageTitle={page.title}
              workbookTitle={starterWorkbook.title}
              returnFocus={expandButton}
              openingPosition={reader === true ? undefined : reader}
              onClose={() => setReader(null)}
            />
          ) : (
            <WorkbookDisplay document={page.document} />
          )}
          {page.stage === "explore" && (
            <Link className="text-link" href="/codex/skills/interval_recognition">
              Interval Recognition in the Codex
            </Link>
          )}
          <div className={styles.actions}>
            <Link href={starterWorkshopHref(page)} className="sa-button sa-button--primary">
              Open {stageName} in Workshop
            </Link>
            <WorkbookSave
              noun="page"
              defaultTitle={`${starterWorkbook.title} · ${page.title}`}
              includeQuickNotes
              createDocument={() => structuredClone(page.document)}
            />
          </div>
        </section>
      </div>
    </section>
  );
}
