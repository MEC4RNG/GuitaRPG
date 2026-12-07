"use client";

import Link from "next/link";
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";

import type { CodexKind } from "@/lib/codex/catalog-v1";
import { codexQuestRelevance, findCodexPeekEntry } from "@/lib/codex/peek-v1";
import { resolveCodexReference, type QuestCodexReference } from "@/lib/quest/codex-references";
import styles from "./contextual-reference.module.css";
import {
  type ContextualResource,
  pageTitle,
  referenceKey,
  useContextualReference,
  visibleElement,
} from "./use-contextual-reference";

export type { ContextualResource } from "./use-contextual-reference";

type PeekContextValue = {
  togglePeek: (reference: QuestCodexReference, trigger: HTMLElement) => void;
  registerTrigger: (trigger: HTMLElement, reference: QuestCodexReference) => () => void;
  isActiveReference: (reference: QuestCodexReference) => boolean;
  activeReference: QuestCodexReference | null;
  learningSlot: HTMLDivElement | null;
  completePeek: (expected: QuestCodexReference) => void;
  contextualOpen: boolean;
  activeResourceId: string | null;
  openResource: (resource: ContextualResource, trigger: HTMLElement) => void;
  registerResourceTrigger: (trigger: HTMLElement, id: string) => () => void;
  dismissContextual: (options?: { restoreFocus?: boolean }) => void;
  setNavigationBlocker: (token: symbol, blocked: boolean) => void;
};

const PeekContext = createContext<PeekContextValue | null>(null);

export const codexPeekPanelId = "codex-peek-panel";

const kindLabel: Record<CodexKind, string> = {
  SKILL: "Skill",
  CONCEPT: "Concept",
  CONTEXT: "Context",
  CONSTRAINT: "Constraint",
};

export function CodexPeekProvider({ children }: { children: ReactNode }) {
  const {
    activate,
    completePeek,
    contentRef,
    dismissContextual,
    goBack,
    navigateFull,
    navigationBlocked,
    panelRef,
    registerResourceTrigger,
    registerTrigger,
    restoredControl,
    setNavigationBlocker,
    shown,
  } = useContextualReference();
  const [mobile, setMobile] = useState(false);
  const [learningSlot, setLearningSlot] = useState<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const active = shown?.page;
  const reference = active?.type === "codex" ? active.reference : null;
  const resource = active?.type === "resource" ? active.resource : null;
  const entry = reference ? findCodexPeekEntry(reference) : null;
  const popover = resource?.presentation === "popover";
  const expanded = resource?.presentation === "expanded";
  const mobileSheet = mobile && !popover;
  const modal = mobileSheet || expanded;
  const modalOpen = Boolean(shown && modal);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 47.99rem)");
    const update = () => setMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!shown) return;
    if (contentRef.current) contentRef.current.scrollTop = shown.contentTop;
    (restoredControl(shown.restoreOpener) ?? closeRef.current)?.focus({ preventScroll: true });
  }, [contentRef, mobile, restoredControl, shown]);

  useEffect(() => {
    if (!modalOpen) return;
    const background = document.querySelector<HTMLElement>(".app-shell__frame");
    const wasInert = background?.hasAttribute("inert");
    background?.setAttribute("inert", "");
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      if (!wasInert) background?.removeAttribute("inert");
      document.body.style.overflow = previousOverflow;
    };
  }, [modalOpen]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!shown || !panel) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || document.querySelector("dialog[open]")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        dismissContextual();
        return;
      }
      if (!modal || event.key !== "Tab") return;
      const focusable = Array.from(
        panel?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], select:not([disabled]), input:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((element) => visibleElement(element) && element.tabIndex >= 0);
      const first = focusable[0];
      const last = focusable.at(-1);
      if (event.shiftKey && first && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && last && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [shown, modal, dismissContextual, panelRef]);

  function togglePeek(next: QuestCodexReference, trigger: HTMLElement) {
    if (findCodexPeekEntry(next)) activate({ type: "codex", reference: next }, trigger);
  }

  const fullHref = resource?.fullHref ?? reference?.fullHref ?? entry?.href;
  const fullAction = resource?.fullAction;
  const title = active ? pageTitle(active) : null;
  const closeLabel = reference ? "Close Codex Peek" : "Close reference";
  const related = entry?.relationships.filter(({ entity }) => entity.href).slice(0, 5) ?? [];
  const chooseFrom = shown?.references ?? [];
  const previous = shown?.trail.at(-1);

  return (
    <PeekContext.Provider
      value={{
        togglePeek,
        registerTrigger,
        isActiveReference: (item) =>
          Boolean(reference && referenceKey(item) === referenceKey(reference)),
        activeReference: reference,
        learningSlot,
        completePeek,
        contextualOpen: Boolean(shown),
        activeResourceId: resource?.id ?? null,
        openResource: (next, trigger) => activate({ type: "resource", resource: next }, trigger),
        registerResourceTrigger,
        dismissContextual,
        setNavigationBlocker,
      }}
    >
      {children}
      {shown && title ? (
        <div
          className={"codex-peek-layer" + (expanded ? " " + styles.expandedLayer : "")}
          data-mobile={mobileSheet || undefined}
        >
          <button
            className="codex-peek-backdrop"
            type="button"
            aria-label={closeLabel}
            tabIndex={-1}
            onClick={() => dismissContextual()}
          />
          <aside
            ref={panelRef}
            id={codexPeekPanelId}
            className={
              "codex-peek" +
              (popover ? " " + styles.popover : expanded ? " " + styles.expanded : "")
            }
            style={
              popover
                ? {
                    left:
                      "clamp(0.75rem, " +
                      shown.anchor.left +
                      "px, max(0.75rem, calc(100vw - 27rem)))",
                    top:
                      "clamp(0.75rem, " +
                      (shown.anchor.bottom + 8) +
                      "px, max(0.75rem, calc(100dvh - 25rem)))",
                  }
                : undefined
            }
            role="dialog"
            aria-modal={modal || undefined}
            aria-labelledby="codex-peek-title"
          >
            <header className="codex-peek__header">
              <div className={styles.title}>
                {previous && (
                  <button type="button" className="text-link" onClick={goBack}>
                    Back to {pageTitle(previous.page)}
                  </button>
                )}
                <span className="codex-kind">
                  {entry ? kindLabel[entry.kind] : resource?.category}
                </span>
                <h2 id="codex-peek-title">{title}</h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                className="codex-peek__close"
                aria-label={closeLabel}
                onClick={() => dismissContextual()}
              >
                <span aria-hidden="true">×</span>
              </button>
            </header>
            <div className="codex-peek__content" ref={contentRef}>
              {reference && entry ? (
                <>
                  {mobile || reference.role === "learning_support" ? (
                    <div
                      className="codex-peek__references"
                      role="group"
                      aria-label="Codex references"
                    >
                      {chooseFrom.map(({ reference: item, trigger }) => {
                        const key = referenceKey(item);
                        const selected = key === referenceKey(reference);
                        return (
                          <button
                            key={key}
                            type="button"
                            className="codex-peek__reference"
                            aria-expanded={selected}
                            aria-controls={selected ? codexPeekPanelId : undefined}
                            onClick={() => togglePeek(item, trigger)}
                          >
                            {item.name}
                            {item.parameter ? " · " + item.parameter : null}
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                  {entry.domain && (
                    <p className="codex-peek__classification">Domain · {entry.domain.name}</p>
                  )}
                  {typeof entry.metadata.context_family === "string" && (
                    <p className="codex-peek__classification">
                      Context family · {entry.metadata.context_family}
                    </p>
                  )}
                  <section>
                    <h3>Definition</h3>
                    <p>{entry.definition}</p>
                  </section>
                  <section>
                    <h3>
                      {reference.role === "workshop_reference"
                        ? "In this Workshop"
                        : reference.role === "learning_support"
                          ? "Learning support"
                          : "In this Quest"}
                    </h3>
                    <p>{codexQuestRelevance(reference.role)}</p>
                    {reference.parameter && (
                      <dl className="codex-peek__parameter">
                        <dt>Quest parameter</dt>
                        <dd>{reference.parameter}</dd>
                      </dl>
                    )}
                  </section>
                  <div className="codex-peek__learning-slot" ref={setLearningSlot} />
                  {related.length > 0 && (
                    <section>
                      <h3>Related information</h3>
                      <ul>
                        {related.map(({ direction, type, entity }) => {
                          const relatedReference = resolveCodexReference(
                            entity.kind,
                            entity,
                            "learning_support",
                          );
                          return (
                            <li key={[direction, type, entity.id].join("-")}>
                              <button
                                className="text-link"
                                type="button"
                                data-contextual-target={referenceKey(relatedReference)}
                                onClick={(event) =>
                                  activate(
                                    { type: "codex", reference: relatedReference },
                                    event.currentTarget,
                                    true,
                                  )
                                }
                              >
                                {entity.name}
                              </button>
                              {" · "}
                              {type.replaceAll("_", " ").toLocaleLowerCase()}
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  )}
                </>
              ) : (
                resource?.body
              )}
            </div>
            {(fullHref || fullAction) && (
              <footer className="codex-peek__footer">
                {navigationBlocked ? (
                  <p role="status">Finish your current save or practice to open the full page.</p>
                ) : fullAction ? (
                  <button
                    type="button"
                    className="action-button action-button--primary"
                    onClick={() => navigateFull(fullAction.run)}
                  >
                    {fullAction.label}
                  </button>
                ) : fullHref ? (
                  <Link
                    href={fullHref}
                    className="action-button action-button--primary"
                    onNavigate={(event) => {
                      event.preventDefault();
                      navigateFull(fullHref);
                    }}
                  >
                    {reference ? "Open Full Codex Entry" : "Open Full Page"}
                  </Link>
                ) : null}
              </footer>
            )}
          </aside>
        </div>
      ) : null}
    </PeekContext.Provider>
  );
}

export function useCodexPeek() {
  const value = useOptionalCodexPeek();
  if (!value) throw new Error("useCodexPeek must be used within CodexPeekProvider");
  return value;
}

export function useOptionalCodexPeek() {
  return useContext(PeekContext);
}

export function useContextualNavigationGuard(blocked: boolean) {
  const setNavigationBlocker = useOptionalCodexPeek()?.setNavigationBlocker;
  const token = useRef(Symbol("contextual-navigation"));
  useEffect(() => {
    if (!setNavigationBlocker) return;
    const key = token.current;
    setNavigationBlocker(key, blocked);
    return () => setNavigationBlocker(key, false);
  }, [blocked, setNavigationBlocker]);
}
