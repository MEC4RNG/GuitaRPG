"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { getWorkbookSaveClient } from "@/lib/workbook/save-page";
import {
  readWorkbookSnapshot,
  readWorkbookUser,
  savePage,
  type WorkbookPageRow,
  type WorkbookSnapshot,
} from "@/lib/workbook/repository";
import {
  emptyWorkshopDraft,
  pageMaterial,
  restoreWorkshopDraft,
  workshopDocument,
  workshopStages,
  type WorkshopMaterial,
  type WorkshopStage,
} from "@/lib/workshop/material";
import { WorkbookDisplay } from "./workbook-display";
import type { WorkbookEditorPage, WorkbookSaveResult } from "./workbook-editor-prototype";
import { WorkbookCover } from "./workbook-cover";
import { WorkbookPagePicker } from "./workbook-page-picker";
import { WorkbookSave } from "./workbook-save";
import { AtlasStageArtwork, AtlasStageMarker } from "./studio-atlas-primitives";

const Editor = dynamic(
  () => import("./workbook-editor-prototype").then((module) => module.WorkbookEditorPrototype),
  { ssr: false, loading: () => <p role="status">Opening the Page editor…</p> },
);
const stageNames = { map: "Map", explore: "Explore", craft: "Craft" } as const;
const stages = { map: "MAP", explore: "EXPLORE", craft: "CRAFT" } as const;
type Props = {
  material: WorkshopMaterial;
  sourcePageId: string | null;
  initialStage: WorkshopStage;
};
type Library = { owner: string | null; snapshot: WorkbookSnapshot | null };
const emptyLibrary: Library = { owner: null, snapshot: null };

export function WorkshopSurface(props: Props) {
  const [library, setLibrary] = useState<Library>(emptyLibrary);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const requestLibrary = useRef<() => void>(() => {});
  const refreshLibrary = useCallback(() => requestLibrary.current(), []);
  const acceptPage = useCallback((owner: string, page: WorkbookPageRow) => {
    setLibrary((current) =>
      current.owner === owner && current.snapshot
        ? {
            ...current,
            snapshot: {
              ...current.snapshot,
              pages: current.snapshot.pages.map((item) => (item.id === page.id ? page : item)),
            },
          }
        : current,
    );
  }, []);
  useEffect(() => {
    let active = true;
    let generation = 0;
    let owner: string | null | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function read() {
      const request = ++generation;
      try {
        const client = await getWorkbookSaveClient();
        const user = client ? await readWorkbookUser(client) : null;
        const snapshot = client && user ? await readWorkbookSnapshot(client) : null;
        if (!active || generation !== request) return;
        owner = user?.id ?? null;
        setLibrary({ owner, snapshot });
        setState("ready");
      } catch {
        if (active && request === generation) {
          setLibrary(emptyLibrary);
          setState("failed");
        }
      }
    }
    // SDK callbacks run inside its auth lock. Read private Pages after it releases the lock.
    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(() => void read(), 0);
    }
    let unsubscribe: (() => void) | undefined;
    try {
      const { data } = createBrowserSupabaseClient().auth.onAuthStateChange((event, session) => {
        if (event !== "INITIAL_SESSION" && owner === (session?.user.id ?? null)) return;
        owner = session?.user.id ?? null;
        generation++;
        setLibrary(emptyLibrary);
        setState("loading");
        schedule();
      });
      unsubscribe = () => data.subscription.unsubscribe();
    } catch {
      // The public practice material is still usable while private Workbooks are unavailable.
    }
    requestLibrary.current = schedule;
    schedule();
    return () => {
      active = false;
      clearTimeout(timer);
      unsubscribe?.();
      requestLibrary.current = () => {};
    };
  }, []);
  return (
    <WorkshopWorkspace
      key={library.owner ?? (state === "ready" ? "visitor" : state)}
      {...props}
      library={library}
      state={state}
      refreshLibrary={refreshLibrary}
      acceptPage={acceptPage}
    />
  );
}

function ShelfPicker({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  // The picker mounts from a user gesture. Use a native modal on small screens
  // so search results and the on-screen keyboard can share the height.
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
      onCancel={(e) => {
        e.preventDefault();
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

function NoteStrip({ frets }: { frets: number[] }) {
  return (
    <ol className="workshop-notes" aria-label="High E string, frets in playing order">
      {frets.map((fret, i) => (
        <li key={i}>
          <span className="workshop-visually-hidden">Fret </span>
          {fret}
        </li>
      ))}
    </ol>
  );
}

function WorkshopReference({
  material,
  page,
}: {
  material: WorkshopMaterial;
  page?: WorkbookPageRow;
}) {
  return (
    <div className="workshop-reference-body">
      <p>{material.description}</p>
      {material.kind === "melody" && (
        <>
          <NoteStrip frets={[0, 2, 4, 0]} />
          <audio
            controls
            preload="none"
            src="/audio/first-notes/melody.mp3"
            aria-label="Frère Jacques reference, played twice"
          />
        </>
      )}
      {page && <WorkbookDisplay document={page.document} pageId={page.id} />}
      <Link className="text-link" href={material.sourceHref}>
        {material.kind === "page"
          ? "Open original Page"
          : material.kind === "codex"
            ? "Read in Codex"
            : "Open the first melody lesson"}
      </Link>
    </div>
  );
}

function WorkshopWorkspace({
  material: suppliedMaterial,
  sourcePageId,
  initialStage,
  library,
  state,
  refreshLibrary,
  acceptPage,
}: Props & {
  library: Library;
  state: "loading" | "ready" | "failed";
  refreshLibrary: () => void;
  acceptPage: (owner: string, page: WorkbookPageRow) => void;
}) {
  const router = useRouter();
  const query = useSearchParams();
  const activeStage = query.get("stage");
  const stage = workshopStages.includes(activeStage as WorkshopStage)
    ? (activeStage as WorkshopStage)
    : initialStage;
  const draftPageId = query.get("draft");
  const books = library.snapshot?.workbooks.filter((book) => !book.archived_at) ?? [];
  const activePages =
    library.snapshot?.pages.filter((page) => books.some((book) => book.id === page.workbook_id)) ??
    [];
  const sourcePage = activePages.find((page) => page.id === sourcePageId);
  const sourceBook = books.find((book) => book.id === sourcePage?.workbook_id);
  const material =
    sourcePage && sourceBook ? pageMaterial(sourcePage, sourceBook.title) : suppliedMaterial;
  const storageKey = `sound-uncharted:workshop:v1:${library.owner ?? "visitor"}:${sourcePageId ?? material.key}`;
  const [draft, setDraft] = useState(() => {
    if (state !== "ready") return emptyWorkshopDraft();
    try {
      return restoreWorkshopDraft(sessionStorage.getItem(storageKey), material);
    } catch {
      return emptyWorkshopDraft();
    }
  });
  const [selectedBook, setSelectedBook] = useState("");
  const shelfBook = books.find((book) => book.id === selectedBook);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [saveEpoch, setSaveEpoch] = useState(0);
  const displayRef = useRef<HTMLHeadingElement>(null);
  const savedDraft = activePages.find((page) => page.id === draftPageId);
  const experiment = material.experiments[draft.experiment] ?? material.experiments[0];
  const referenceTitle = sourcePageId && !sourcePage ? "Workbook Page" : material.title;
  const sourceUnavailable = Boolean(sourcePageId && !sourcePage);
  const filteredPages = !selectedBook
    ? activePages
    : activePages.filter(
        (page) =>
          page.workbook_id === selectedBook ||
          library.snapshot?.pageLinks?.some(
            (link) => link.workbookId === selectedBook && link.pageId === page.id,
          ),
      );
  useEffect(() => {
    if (state !== "ready" || sourceUnavailable) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(draft));
    } catch {
      /* Saving an explicit Workbook Page remains available. */
    }
  }, [draft, state, sourceUnavailable, storageKey]);
  useEffect(() => {
    if (!pending) return;
    // The editor already guards full-page exits. Next.js handles ordinary sidebar
    // links without unloading, so offer the same choice on client navigation.
    function guardLink(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.target === "_blank" ||
        link.hasAttribute("download")
      )
        return;
      if (
        link.origin === window.location.origin &&
        link.pathname === window.location.pathname &&
        link.search === window.location.search
      )
        return;
      if (!window.confirm("This Page still has unsaved edits. Leave the Workshop?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    document.addEventListener("click", guardLink, true);
    return () => document.removeEventListener("click", guardLink, true);
  }, [pending]);

  function showStage(next: WorkshopStage, draftId?: string | null) {
    if (pending) return;
    const url = new URL(window.location.href);
    url.searchParams.set("stage", next);
    if (draftId !== undefined) {
      if (draftId) url.searchParams.set("draft", draftId);
      else url.searchParams.delete("draft");
    }
    window.history.pushState(null, "", url);
    requestAnimationFrame(() => displayRef.current?.focus());
  }

  const name = stage === "craft" ? "composition" : stage === "map" ? "reference" : "exploration";
  const saveForm = (
    <WorkbookSave
      key={`${stage}:${saveEpoch}`}
      noun={name}
      defaultTitle={
        stage === "map"
          ? material.title
          : `${material.title} · ${stage === "craft" ? "My answer" : experiment.title}`.slice(
              0,
              120,
            )
      }
      expectedOwnerId={library.owner}
      preferredWorkbookId={selectedBook}
      includeQuickNotes
      createDocument={() => workshopDocument(material, stage, draft)}
      onSaved={(id) => {
        if (stage === "craft") showStage("craft", id);
        refreshLibrary();
      }}
    />
  );
  const owner = library.owner;
  const saveEditedPage = useCallback(
    async (page: WorkbookEditorPage, requestId: string): Promise<WorkbookSaveResult> => {
      const client = await getWorkbookSaveClient();
      if (!client || !owner || (await readWorkbookUser(client))?.id !== owner || !page.revision)
        throw new Error("Your Player changed. Reopen this Page.");
      const saved = await savePage(client, { ...page, revision: page.revision }, requestId);
      if (saved.status === "accepted") acceptPage(owner, saved.page);
      return saved.status === "conflict"
        ? { status: "conflict", revision: saved.revision, serverPage: saved.page }
        : { status: "accepted", revision: saved.revision };
    },
    [owner, acceptPage],
  );
  return (
    <article className="studio-atlas workshop" aria-labelledby="workshop-title">
      <header className="workshop-header">
        <h1 id="workshop-title">Workshop</h1>
        <Link className="sa-button sa-button--secondary" href="/workbooks?view=pages">
          All Pages
        </Link>
        <p>Take a musical idea from your first listen to a phrase of your own.</p>
        <picture className="workshop-studio-art">
          <source
            media="(max-width: 40rem)"
            srcSet="/images/studio-atlas/workshop/studio-compact.webp"
            width={360}
            height={338}
          />
          <Image
            src="/images/studio-atlas/workshop/studio-wide.webp"
            width={780}
            height={280}
            loading="eager"
            unoptimized
            alt=""
          />
        </picture>
      </header>
      <section className="workshop-shelf" aria-labelledby="workshop-shelf-title">
        <div className="workshop-shelf-line">
          <h2 id="workshop-shelf-title">Workbook shelf</h2>
          {state === "ready" && library.owner && (
            <>
              {books.length > 0 && (
                <label className="workshop-book-filter">
                  {shelfBook ? (
                    <WorkbookCover id={shelfBook.id} kind={shelfBook.kind} sizes="36px" />
                  ) : null}
                  <span className="workshop-visually-hidden">Choose a Workbook</span>
                  <select
                    value={selectedBook}
                    disabled={pending}
                    onChange={(e) => {
                      setSelectedBook(e.target.value);
                      setPickerOpen(true);
                    }}
                  >
                    <option value="">All Workbooks</option>
                    {books.map((book) => (
                      <option key={book.id} value={book.id}>
                        {book.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {activePages.length > 0 ? (
                <button
                  type="button"
                  disabled={pending}
                  aria-expanded={pickerOpen}
                  onClick={() => setPickerOpen((open) => !open)}
                >
                  {pickerOpen ? "Close Page picker" : "Use an existing Page"}
                </button>
              ) : (
                <span>Your first saved Page will appear here.</span>
              )}
            </>
          )}
          {state === "loading" && <span role="status">Loading your shelf…</span>}
          {state === "failed" && (
            <>
              <span>Your shelf could not be loaded.</span>
              <button type="button" onClick={refreshLibrary}>
                Retry shelf
              </button>
            </>
          )}
          {state === "ready" && !library.owner && (
            <Link className="text-link" href="/onboarding?next=/workshop">
              Set up a Player to save Pages
            </Link>
          )}
        </div>
        {pickerOpen && library.owner && (
          <ShelfPicker onClose={() => setPickerOpen(false)}>
            <WorkbookPagePicker
              compact
              pages={filteredPages}
              workbooks={books}
              disabled={pending}
              onSelect={(page) => {
                setPickerOpen(false);
                router.push(`/workshop?page=${page.id}&stage=${stage}`);
              }}
            />
          </ShelfPicker>
        )}
      </section>
      <nav className="atlas-stage-nav workshop-stages" aria-label="Workshop stages">
        {workshopStages.map((item) => (
          <button
            key={item}
            type="button"
            aria-current={stage === item ? "step" : undefined}
            disabled={pending && item !== stage}
            className="atlas-stage-control"
            data-stage={item}
            onClick={() => showStage(item)}
          >
            <AtlasStageArtwork stage={stages[item]} />
            <span className="atlas-stage-caption">
              <AtlasStageMarker stage={stages[item]} />
            </span>
          </button>
        ))}
      </nav>
      {state === "loading" && stage !== "map" ? (
        <p role="status">Preparing your Workshop…</p>
      ) : sourceUnavailable ? (
        <section className="sa-panel">
          <h2>{state === "loading" ? "Loading your Page…" : "This Page is unavailable"}</h2>
          {state !== "loading" && (
            <>
              <p>Choose an active Page from your shelf, or start with the first melody.</p>
              <Link className="text-link" href="/workshop">
                Open Frère Jacques
              </Link>
            </>
          )}
        </section>
      ) : (
        <div className="workshop-body">
          <section className="workshop-stage-body" aria-labelledby="workshop-stage-title">
            <div className="workshop-stage-heading">
              <p className="sa-eyebrow">{stageNames[stage]}</p>
              <h2 ref={displayRef} tabIndex={-1} id="workshop-stage-title">
                {stage === "map"
                  ? referenceTitle
                  : stage === "explore"
                    ? "Try a musical experiment"
                    : savedDraft
                      ? savedDraft.title
                      : "Make it your own"}
              </h2>
            </div>
            {stage === "map" && (
              <>
                <WorkshopReference material={material} page={sourcePage} />
                {material.instructions.some((line) => line !== material.description) && (
                  <ol>
                    {material.instructions
                      .filter((line) => line !== material.description)
                      .map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                  </ol>
                )}
                <div className="workshop-actions">
                  <button
                    className="sa-button sa-button--primary"
                    type="button"
                    onClick={() => showStage("explore")}
                  >
                    Explore this idea
                  </button>
                </div>
                {material.kind !== "page" && saveForm}
              </>
            )}
            {stage !== "map" && (
              <details className="workshop-reference">
                <summary>Reference · {referenceTitle}</summary>
                <WorkshopReference material={material} page={sourcePage} />
              </details>
            )}
            {stage === "explore" && (
              <>
                <label>
                  Choose an experiment
                  <select
                    value={draft.experiment}
                    onChange={(e) => setDraft({ ...draft, experiment: Number(e.target.value) })}
                  >
                    {material.experiments.map((option, i) => (
                      <option key={i} value={i}>
                        {option.title}
                      </option>
                    ))}
                  </select>
                </label>
                <p>{experiment.prompt}</p>
                {material.kind === "melody" && draft.experiment === 0 && (
                  <>
                    <label>
                      Final note
                      <select
                        value={draft.ending}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            ending: Number(e.target.value),
                            frets:
                              draft.frets.join(",") === [0, 2, 4, draft.ending].join(",")
                                ? [0, 2, 4, Number(e.target.value)]
                                : draft.frets,
                          })
                        }
                      >
                        <option value={0}>Open E</option>
                        <option value={2}>Fret 2 · F♯</option>
                        <option value={4}>Fret 4 · G♯</option>
                      </select>
                    </label>
                    <NoteStrip frets={[0, 2, 4, draft.ending]} />
                  </>
                )}
                <label>
                  What did you notice?
                  <textarea
                    value={draft.observation}
                    maxLength={2000}
                    rows={2}
                    onChange={(e) => setDraft({ ...draft, observation: e.target.value })}
                  />
                </label>
                <button
                  className="sa-button sa-button--primary"
                  type="button"
                  onClick={() => showStage("craft")}
                >
                  Take this idea to Craft
                </button>
                {saveForm}
              </>
            )}
            {stage === "craft" && (
              <>
                <div className="workshop-carry">
                  <strong>From Explore · {experiment.title}</strong>
                  {material.kind === "melody" && (
                    <NoteStrip frets={[0, 2, 4, draft.experiment === 0 ? draft.ending : 0]} />
                  )}
                  {draft.observation && <p>{draft.observation}</p>}
                </div>
                {draftPageId && !savedDraft ? (
                  <div role="status">
                    {state === "loading" ? (
                      <p>Opening the saved Page…</p>
                    ) : (
                      <>
                        <p>This saved Page is unavailable in your shelf.</p>
                        <button type="button" onClick={() => showStage("craft", null)}>
                          Return to my idea
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  !savedDraft && (
                    <>
                      {material.kind === "melody" && (
                        <fieldset>
                          <legend>Write a four-note answer on high E</legend>
                          <div className="workshop-answer">
                            {draft.frets.map((fret, i) => (
                              <label key={i}>
                                Beat {i + 1}
                                <select
                                  value={fret}
                                  onChange={(e) =>
                                    setDraft({
                                      ...draft,
                                      frets: draft.frets.map((note, n) =>
                                        n === i ? Number(e.target.value) : note,
                                      ),
                                    })
                                  }
                                >
                                  {Array.from({ length: 25 }, (_, n) => (
                                    <option value={n} key={n}>
                                      {n === 0 ? "0 · Open" : n}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            ))}
                          </div>
                        </fieldset>
                      )}
                      <label>
                        {material.kind === "melody"
                          ? "Composition notes"
                          : "Describe your musical answer"}
                        <textarea
                          rows={3}
                          value={draft.answer}
                          maxLength={2000}
                          onChange={(e) => setDraft({ ...draft, answer: e.target.value })}
                        />
                      </label>
                      <p className="workshop-hint">
                        Save a Page to continue in the full tablature and chord editor.
                      </p>
                      {saveForm}
                      {sourcePage && (
                        <button type="button" onClick={() => showStage("craft", sourcePage.id)}>
                          Edit the original Page
                        </button>
                      )}
                    </>
                  )
                )}
              </>
            )}
          </section>
          {savedDraft && (stage === "craft" || pending) && (
            <section
              hidden={stage !== "craft"}
              aria-label="Craft Page editor"
              className="workshop-editor"
            >
              <Editor
                key={savedDraft.id}
                singlePage
                persistent
                initialPages={[savedDraft]}
                initialActivePageId={savedDraft.id}
                workbookTitle={
                  books.find((book) => book.id === savedDraft.workbook_id)?.title ?? "Workbook"
                }
                onSavePage={saveEditedPage}
                onPendingChange={setPending}
              />
              <div className="workshop-actions">
                <Link
                  className="text-link"
                  href={`/workbooks?view=pages&page=${savedDraft.id}`}
                  onClick={(e) => {
                    if (pending) e.preventDefault();
                  }}
                >
                  View in All Pages
                </Link>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setDraft((current) => ({
                      ...current,
                      answer: "",
                      frets: [0, 2, 4, current.experiment === 0 ? current.ending : 0],
                    }));
                    setSaveEpoch((n) => n + 1);
                    showStage("craft", null);
                  }}
                >
                  Start another answer
                </button>
              </div>
            </section>
          )}
        </div>
      )}
    </article>
  );
}
