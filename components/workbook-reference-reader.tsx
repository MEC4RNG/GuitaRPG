"use client";

import { useEffect, useId, useRef, type RefObject } from "react";
import { stopMusicalPlayback } from "@/lib/music/playback-owner";
import type { WorkbookDocumentV1 } from "@/lib/workbook/document-v1";
import { useContextualBack } from "./use-contextual-back";
import { WorkbookDisplay } from "./workbook-display";
import styles from "./workbook-reference-reader.module.css";

export type ReferenceOpeningPosition = {
  viewport: ScrollToOptions;
  container?: { element: HTMLElement; position: ScrollToOptions };
};

export function referenceOpeningPosition(container?: HTMLElement | null): ReferenceOpeningPosition {
  return {
    viewport: { left: window.scrollX, top: window.scrollY, behavior: "instant" },
    container: container
      ? {
          element: container,
          position: { left: container.scrollLeft, top: container.scrollTop, behavior: "instant" },
        }
      : undefined,
  };
}

export function WorkbookReferenceReader({
  document: workbookDocument,
  pageTitle,
  pageId,
  workbookTitle,
  returnFocus,
  openingPosition,
  onClose,
}: {
  document: WorkbookDocumentV1;
  pageTitle: string;
  pageId?: string;
  workbookTitle: string;
  returnFocus?: RefObject<HTMLButtonElement | null>;
  openingPosition?: ReferenceOpeningPosition;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const dismiss = useContextualBack(onClose);
  useEffect(() => {
    const element = dialog.current;
    const opener = returnFocus?.current ?? document.activeElement;
    if (!element) return;
    element.showModal();
    return () => {
      stopMusicalPlayback();
      if (element.open) element.close();
      if (!(opener instanceof HTMLElement)) return;
      // Run after the inline document and the browser's history position are restored.
      requestAnimationFrame(() => {
        if (!opener.isConnected || document.querySelector("dialog[open]")) return;
        opener.focus({ preventScroll: true });
        if (openingPosition) {
          const container = openingPosition.container;
          if (container?.element.isConnected) container.element.scrollTo(container.position);
          window.scrollTo(openingPosition.viewport);
        }
      });
    };
  }, [openingPosition, returnFocus]);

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
        dismiss();
      }}
    >
      <header>
        <div>
          <p>{workbookTitle}</p>
          <h2 id={titleId}>{pageTitle}</h2>
        </div>
        <button type="button" className="action-button action-button--secondary" onClick={dismiss}>
          Close reference reader
        </button>
      </header>
      <div className={styles.content} tabIndex={0} role="region" aria-label="Reference document">
        <WorkbookDisplay document={workbookDocument} pageId={pageId} />
      </div>
    </dialog>
  );
}
