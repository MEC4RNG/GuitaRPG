"use client";

import { useEffect, useId, useRef, type RefObject } from "react";
import { stopMusicalPlayback } from "@/lib/music/playback-owner";
import type { WorkbookDocumentV1 } from "@/lib/workbook/document-v1";
import { WorkbookDisplay } from "./workbook-display";
import styles from "./workbook-reference-reader.module.css";

export function WorkbookReferenceReader({
  document: workbookDocument,
  pageTitle,
  pageId,
  workbookTitle,
  returnFocus,
  onClose,
}: {
  document: WorkbookDocumentV1;
  pageTitle: string;
  pageId?: string;
  workbookTitle: string;
  returnFocus?: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    const opener = returnFocus?.current ?? document.activeElement;
    if (!element) return;
    element.showModal();
    return () => {
      stopMusicalPlayback();
      if (element.open) element.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, [returnFocus]);

  return (
    <dialog
      ref={dialog}
      className={styles.reader}
      aria-labelledby={titleId}
      onKeyDown={(event) => {
        if (event.key === "Escape") event.stopPropagation();
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header>
        <div>
          <p>{workbookTitle}</p>
          <h2 id={titleId}>{pageTitle}</h2>
        </div>
        <button type="button" className="action-button action-button--secondary" onClick={onClose}>
          Close reference reader
        </button>
      </header>
      <div className={styles.content} tabIndex={0} role="region" aria-label="Reference document">
        <WorkbookDisplay document={workbookDocument} pageId={pageId} />
      </div>
    </dialog>
  );
}
