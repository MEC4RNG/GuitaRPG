"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import {
  starterReaderHref,
  starterWorkbook,
  starterWorkshopHref,
} from "@/lib/workbook/frere-jacques";
import type { WorkbookPageLink } from "@/lib/workbook/page-reference";
import type { WorkbookPageRow, WorkbookRow } from "@/lib/workbook/repository";
import type { WorkshopStage } from "@/lib/workshop/material";
import { WorkbookCover } from "./workbook-cover";
import { WorkbookPagePicker } from "./workbook-page-picker";

function ShelfPicker({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const [compact] = useState(() => window.matchMedia("(max-width: 600px)").matches);
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = modal.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  if (!compact) return children;
  return (
    <dialog
      ref={modal}
      className="workshop-page-sheet"
      aria-labelledby="workshop-sheet-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="workshop-shelf-line">
        <h2 id="workshop-sheet-title">Choose a Page</h2>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
      {children}
    </dialog>
  );
}

type NavigationProps = {
  stage: WorkshopStage;
  isStarter: boolean;
  books: WorkbookRow[];
  pages: WorkbookPageRow[];
  links?: WorkbookPageLink[];
  currentPage?: WorkbookPageRow;
  selectedBook: string;
  onSelectBook: (id: string) => void;
  owner: string | null;
  state: "loading" | "ready" | "failed";
  onRetry: () => void;
  pending: boolean;
};

export function WorkshopWorkbookNavigation({
  stage,
  isStarter,
  books,
  pages,
  links,
  currentPage,
  selectedBook,
  onSelectBook,
  owner,
  state,
  onRetry,
  pending,
}: NavigationProps) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const starterPage =
    starterWorkbook.pages.find((page) => page.stage === stage) ?? starterWorkbook.pages[0];
  const filteredPages = !selectedBook
    ? pages
    : pages.filter(
        (page) =>
          page.workbook_id === selectedBook ||
          links?.some((link) => link.workbookId === selectedBook && link.pageId === page.id),
      );
  const currentTitle = isStarter
    ? starterWorkbook.title
    : books.find((book) => book.id === currentPage?.workbook_id)?.title;
  function selectBook(id: string) {
    setPickerOpen(false);
    onSelectBook(selectedBook === id ? "" : id);
  }
  function closeNavigation() {
    setExpanded(false);
    setPickerOpen(false);
  }

  return (
    <nav className="workshop-shelf" aria-label="Workbook navigation">
      <h2 className="workshop-shelf-heading">Workbooks</h2>
      <button
        className="workshop-shelf-toggle"
        type="button"
        aria-label="Workbooks"
        aria-expanded={expanded}
        aria-controls="workshop-books"
        onClick={() => setExpanded(!expanded)}
      >
        <span>Workbooks</span>
        {currentTitle && (
          <span className="workshop-current-book" dir="auto">
            {currentTitle}
          </span>
        )}
      </button>
      <div id="workshop-books" className="workshop-books" data-expanded={expanded}>
        <div className="workshop-starter">
          <Link
            className="workshop-starter-title"
            href={starterWorkshopHref(starterWorkbook.pages[0])}
            onNavigate={closeNavigation}
          >
            <WorkbookCover id={starterWorkbook.id} kind="WORKBOOK" sizes="44px" />
            <span>
              <small>Starter Workbook</small>
              <strong>{starterWorkbook.title}</strong>
            </span>
          </Link>
          <ol className="workshop-chapters">
            {starterWorkbook.pages.map((page) => (
              <li key={page.slug}>
                <Link
                  href={starterWorkshopHref(page)}
                  aria-current={isStarter && page.stage === stage ? "page" : undefined}
                  onNavigate={closeNavigation}
                >
                  {page.title}
                </Link>
              </li>
            ))}
          </ol>
          <Link
            className="text-link workshop-reader-link"
            href={starterReaderHref(isStarter ? starterPage : starterWorkbook.pages[0])}
          >
            Open starter Workbook
          </Link>
        </div>
        <section className="workshop-owned-books" aria-labelledby="workshop-owned-title">
          <h3 id="workshop-owned-title">Your Workbooks</h3>
          {state === "loading" && <p role="status">Loading your shelf…</p>}
          {state === "failed" && (
            <>
              <p>Your shelf could not be loaded.</p>
              <button type="button" className="text-link" onClick={onRetry}>
                Retry shelf
              </button>
            </>
          )}
          {state === "ready" && !owner && (
            <Link className="text-link" href="/onboarding?next=/workshop">
              Set up a Player to save Pages
            </Link>
          )}
          {state === "ready" && owner && (
            <>
              {books.length ? (
                <ul className="workshop-book-list">
                  {books.map((book) => (
                    <li key={book.id}>
                      <button
                        className="workshop-book-button"
                        type="button"
                        disabled={pending}
                        onClick={() => selectBook(book.id)}
                        aria-expanded={selectedBook === book.id}
                      >
                        <WorkbookCover id={book.id} kind={book.kind} sizes="30px" />
                        <span dir="auto">{book.title}</span>
                      </button>
                      {selectedBook === book.id &&
                        (filteredPages.length ? (
                          <ul className="workshop-page-list">
                            {filteredPages.map((page) => (
                              <li key={page.id}>
                                <Link
                                  href={`/workshop?page=${page.id}&stage=${stage}`}
                                  aria-current={page.id === currentPage?.id ? "page" : undefined}
                                  onNavigate={closeNavigation}
                                  dir="auto"
                                >
                                  {page.title}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="workshop-empty-book">No pages yet.</p>
                        ))}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Your saved Workbooks will appear here.</p>
              )}
              {pages.length > 0 && (
                <button
                  className="text-link"
                  type="button"
                  disabled={pending}
                  aria-expanded={pickerOpen}
                  onClick={() => setPickerOpen(!pickerOpen)}
                >
                  {pickerOpen ? "Close Page picker" : "Use an existing Page"}
                </button>
              )}
            </>
          )}
        </section>
        {pickerOpen && owner && (
          <ShelfPicker onClose={() => setPickerOpen(false)}>
            <WorkbookPagePicker
              compact
              pages={filteredPages}
              workbooks={books}
              disabled={pending}
              onSelect={(page) => {
                closeNavigation();
                router.push(`/workshop?page=${page.id}&stage=${stage}`);
              }}
            />
          </ShelfPicker>
        )}
      </div>
    </nav>
  );
}
