"use client";

import Link from "next/link";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import type { CodexKind } from "@/lib/codex/catalog-v1";
import { codexQuestRelevance, findCodexPeekEntry } from "@/lib/codex/peek-v1";
import type { QuestCodexReference } from "@/lib/quest/codex-references";
import { stopMusicalPlayback } from "@/lib/music/playback-owner";

type PeekContextValue = {
  togglePeek: (reference: QuestCodexReference, trigger: HTMLButtonElement) => void;
  registerTrigger: (trigger: HTMLButtonElement, reference: QuestCodexReference) => () => void;
  isActiveReference: (reference: QuestCodexReference) => boolean;
  activeReference: QuestCodexReference | null;
  learningSlot: HTMLDivElement | null;
  completePeek: (expected: QuestCodexReference) => void;
};

const PeekContext = createContext<PeekContextValue | null>(null);

export const codexPeekPanelId = "codex-peek-panel";

function referenceKey(reference: QuestCodexReference) {
  return JSON.stringify([
    reference.kind,
    reference.slug,
    reference.role,
    reference.parameter,
    reference.learningQuestId,
    reference.fullHref,
  ]);
}

type PeekTrigger = { reference: QuestCodexReference; trigger: HTMLButtonElement };

const kindLabel: Record<CodexKind, string> = {
  SKILL: "Skill",
  CONCEPT: "Concept",
  CONTEXT: "Context",
  CONSTRAINT: "Constraint",
};

export function CodexPeekProvider({ children }: { children: ReactNode }) {
  const [reference, setReference] = useState<QuestCodexReference | null>(null);
  const [mobile, setMobile] = useState(false);
  const [learningSlot, setLearningSlot] = useState<HTMLDivElement | null>(null);
  const [panelReferences, setPanelReferences] = useState<PeekTrigger[]>([]);
  const activeReferenceRef = useRef<QuestCodexReference | null>(null);
  const triggers = useRef(new Map<HTMLButtonElement, QuestCodexReference>());
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const restoreFocus = useRef<(() => void) | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const open = reference !== null;
  const activeReferenceKey = reference ? referenceKey(reference) : null;

  const registerTrigger = useCallback((trigger: HTMLButtonElement, item: QuestCodexReference) => {
    triggers.current.set(trigger, item);
    return () => {
      triggers.current.delete(trigger);
    };
  }, []);

  const close = useCallback(() => {
    stopMusicalPlayback();
    const previous = activeReferenceRef.current;
    const origin = triggerRef.current;
    restoreFocus.current = () => {
      let trigger = origin;
      if ((!trigger?.isConnected || !trigger.getClientRects().length) && previous) {
        const key = referenceKey(previous);
        trigger =
          [...triggers.current].find(
            ([button, item]) =>
              button.isConnected && button.getClientRects().length && referenceKey(item) === key,
          )?.[0] ?? null;
      }
      if (trigger?.isConnected && trigger.getClientRects().length) trigger.focus();
      else document.getElementById("main-content")?.focus();
    };
    activeReferenceRef.current = null;
    triggerRef.current = null;
    setReference(null);
    setPanelReferences([]);
  }, []);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 47.99rem)");
    const update = () => setMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!reference) return;
    closeRef.current?.focus();
    if (contentRef.current) contentRef.current.scrollTop = 0;
  }, [mobile, reference]);

  useEffect(() => {
    if (!open || !mobile) return;
    const background = document.querySelector<HTMLElement>(".app-shell__frame");
    background?.setAttribute("inert", "");
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      background?.removeAttribute("inert");
      document.body.style.overflow = previousOverflow;
    };
  }, [mobile, open]);

  useEffect(() => {
    if (open) return;
    const restore = restoreFocus.current;
    restoreFocus.current = null;
    restore?.();
  }, [open]);

  function togglePeek(next: QuestCodexReference, trigger: HTMLButtonElement) {
    stopMusicalPlayback();
    triggerRef.current = trigger;
    const key = referenceKey(next);
    if (activeReferenceRef.current && referenceKey(activeReferenceRef.current) === key) {
      close();
      return;
    }

    // Keep visible choices available inside the mobile sheet and when the desktop
    // inspector covers its right-side Learning Support triggers.
    const visibleReferences = new Map<string, PeekTrigger>();
    for (const [button, item] of triggers.current) {
      if (button.isConnected && button.getClientRects().length) {
        const itemKey = referenceKey(item);
        if (!visibleReferences.has(itemKey)) {
          visibleReferences.set(itemKey, { reference: item, trigger: button });
        }
      }
    }
    visibleReferences.set(key, { reference: next, trigger });
    setPanelReferences([...visibleReferences.values()]);
    activeReferenceRef.current = next;
    setReference(next);
  }

  function completePeek(expected: QuestCodexReference) {
    if (activeReferenceRef.current !== expected) return;
    restoreFocus.current = () => {
      (
        document.getElementById("atlas-quest-canvas") ?? document.getElementById("main-content")
      )?.focus();
    };
    activeReferenceRef.current = null;
    triggerRef.current = null;
    setReference(null);
    setPanelReferences([]);
  }

  // The desktop inspector is nonmodal. Escape also works when focus moves back
  // to the underlying workspace, and the mobile dialog contains Tab navigation.
  useEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented) return;
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (!mobile || event.key !== "Tab") return;
      const focusable = Array.from(
        panel?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], select:not([disabled]), input:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((element) => element.getClientRects().length > 0 && element.tabIndex >= 0);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, mobile, close]);

  const entry = reference ? findCodexPeekEntry(reference) : null;

  return (
    <PeekContext.Provider
      value={{
        togglePeek,
        registerTrigger,
        isActiveReference: (item) => referenceKey(item) === activeReferenceKey,
        activeReference: reference,
        learningSlot,
        completePeek,
      }}
    >
      {children}
      {reference && entry ? (
        <div className="codex-peek-layer" data-mobile={mobile || undefined}>
          <button
            className="codex-peek-backdrop"
            type="button"
            aria-label="Close Codex Peek"
            tabIndex={-1}
            onClick={close}
          />
          <aside
            ref={panelRef}
            id={codexPeekPanelId}
            className="codex-peek"
            role="dialog"
            aria-modal={mobile || undefined}
            aria-labelledby="codex-peek-title"
          >
            <header className="codex-peek__header">
              <div>
                <span className="codex-kind">{kindLabel[entry.kind]}</span>
                <h2 id="codex-peek-title">{reference.name}</h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                className="codex-peek__close"
                aria-label="Close Codex Peek"
                onClick={close}
              >
                <span aria-hidden="true">×</span>
              </button>
            </header>
            <div className="codex-peek__content" ref={contentRef}>
              {mobile || reference.role === "learning_support" ? (
                <div className="codex-peek__references" role="group" aria-label="Codex references">
                  {panelReferences.map(({ reference: item, trigger }) => {
                    const key = referenceKey(item);
                    const expanded = key === activeReferenceKey;
                    return (
                      <button
                        key={key}
                        type="button"
                        className="codex-peek__reference"
                        aria-expanded={expanded}
                        aria-controls={expanded ? codexPeekPanelId : undefined}
                        onClick={() => togglePeek(item, trigger)}
                      >
                        {item.name}
                        {item.parameter ? ` · ${item.parameter}` : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}
              {entry.domain ? (
                <p className="codex-peek__classification">Domain · {entry.domain.name}</p>
              ) : null}
              {typeof entry.metadata.context_family === "string" ? (
                <p className="codex-peek__classification">
                  Context family · {entry.metadata.context_family}
                </p>
              ) : null}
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
                {reference.parameter ? (
                  <dl className="codex-peek__parameter">
                    <dt>Quest parameter</dt>
                    <dd>{reference.parameter}</dd>
                  </dl>
                ) : null}
              </section>
              <div className="codex-peek__learning-slot" ref={setLearningSlot} />
              {entry.relationships.length ? (
                <section>
                  <h3>Related information</h3>
                  <ul>
                    {entry.relationships.slice(0, 5).map((relationship) => (
                      <li
                        key={`${relationship.direction}-${relationship.type}-${relationship.entity.id}`}
                      >
                        {relationship.entity.name} ·{" "}
                        {relationship.type.replaceAll("_", " ").toLocaleLowerCase()}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>
            <footer className="codex-peek__footer">
              <Link
                href={reference.fullHref ?? entry.href}
                target="_blank"
                rel="noopener noreferrer"
                className="action-button action-button--primary"
              >
                Open Full Codex Entry
              </Link>
            </footer>
          </aside>
        </div>
      ) : null}
    </PeekContext.Provider>
  );
}

export function useCodexPeek() {
  const value = useContext(PeekContext);
  if (!value) throw new Error("useCodexPeek must be used within CodexPeekProvider");
  return value;
}
