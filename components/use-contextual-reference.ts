import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";

import { stopMusicalPlayback } from "@/lib/music/playback-owner";
import type { QuestCodexReference } from "@/lib/quest/codex-references";

export type ContextualResource = {
  id: string;
  title: string;
  category: string;
  body: ReactNode;
  fullHref?: string;
  fullAction?: { label: string; run: () => void };
  presentation?: "peek" | "expanded" | "popover";
};

type Page =
  | { type: "codex"; reference: QuestCodexReference }
  | { type: "resource"; resource: ContextualResource };
type ReferenceOpener = { element: HTMLElement; key: string };
type Destination = { page: Page; scrollTop: number; opener: ReferenceOpener };
type RegisteredReference = { reference: QuestCodexReference; trigger: HTMLElement };
type Visit = {
  id: string;
  pathname: string;
  page: Page;
  trail: Destination[];
  trigger: HTMLElement;
  triggerKey: string;
  references: RegisteredReference[];
  scrollX: number;
  scrollY: number;
  contentTop: number;
  restoreOpener?: ReferenceOpener;
  anchor: DOMRect;
};

const historyKey = "soundUnchartedContextualReference";

export function referenceKey(reference: QuestCodexReference) {
  return JSON.stringify([
    reference.kind,
    reference.slug,
    reference.role,
    reference.parameter,
    reference.learningQuestId,
    reference.fullHref,
  ]);
}

export function pageTitle(page: Page) {
  return page.type === "codex" ? page.reference.name : page.resource.title;
}

function pageKey(page: Page) {
  return page.type === "codex" ? referenceKey(page.reference) : page.resource.id;
}

export function visibleElement(element: HTMLElement | null | undefined): element is HTMLElement {
  return Boolean(element?.isConnected && element.getClientRects().length);
}

export function useContextualReference() {
  const pathname = usePathname();
  const router = useRouter();
  const [visit, setVisit] = useState<Visit | null>(null);
  const [navigationBlockers, setNavigationBlockers] = useState<ReadonlySet<symbol>>(new Set());
  const visitRef = useRef<Visit | null>(null);
  const triggers = useRef(new Map<HTMLElement, QuestCodexReference>());
  const resourceTriggers = useRef(new Map<HTMLElement, string>());
  const panelRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const afterBack = useRef<(() => void) | null>(null);
  const shown = visit?.pathname === pathname ? visit : null;

  const registerTrigger = useCallback((trigger: HTMLElement, item: QuestCodexReference) => {
    triggers.current.set(trigger, item);
    return () => {
      triggers.current.delete(trigger);
    };
  }, []);
  const registerResourceTrigger = useCallback((trigger: HTMLElement, id: string) => {
    resourceTriggers.current.set(trigger, id);
    return () => {
      resourceTriggers.current.delete(trigger);
    };
  }, []);
  const setNavigationBlocker = useCallback((token: symbol, blocked: boolean) => {
    setNavigationBlockers((previous) => {
      if (previous.has(token) === blocked) return previous;
      const next = new Set(previous);
      if (blocked) next.add(token);
      else next.delete(token);
      return next;
    });
  }, []);

  const restoredControl = useCallback((opener?: ReferenceOpener) => {
    const panel = panelRef.current;
    if (!opener || !panel) return undefined;
    const canRestore = (control: HTMLElement) =>
      panel.contains(control) && visibleElement(control) && !control.matches(":disabled");
    if (canRestore(opener.element)) return opener.element;
    return (
      [...resourceTriggers.current].find(
        ([control, id]) => id === opener.key && canRestore(control),
      )?.[0] ??
      [...triggers.current].find(
        ([control, reference]) => referenceKey(reference) === opener.key && canRestore(control),
      )?.[0] ??
      [...panel.querySelectorAll<HTMLElement>("[data-contextual-target]")].find(
        (control) => control.dataset.contextualTarget === opener.key && canRestore(control),
      )
    );
  }, []);

  const clearVisit = useCallback((restoreFocus: boolean) => {
    const previous = visitRef.current;
    if (!previous) return;
    stopMusicalPlayback();
    visitRef.current = null;
    setVisit(null);
    if (!restoreFocus) return;
    requestAnimationFrame(() => {
      if (visitRef.current || window.location.pathname !== previous.pathname) return;
      const origin = visibleElement(previous.trigger)
        ? previous.trigger
        : ([...triggers.current].find(
            ([trigger, item]) =>
              visibleElement(trigger) && referenceKey(item) === previous.triggerKey,
          )?.[0] ??
          [...resourceTriggers.current].find(
            ([trigger, id]) => visibleElement(trigger) && id === previous.triggerKey,
          )?.[0]);
      const fallback =
        document.getElementById("atlas-quest-canvas") ?? document.getElementById("main-content");
      (origin ?? fallback)?.focus({ preventScroll: true });
      window.scrollTo({ top: previous.scrollY, left: previous.scrollX, behavior: "instant" });
    });
  }, []);

  const dismissContextual = useCallback(
    ({ restoreFocus = true } = {}) => {
      if (afterBack.current || !visitRef.current) return;
      if (window.history.state?.[historyKey] === visitRef.current.id) {
        afterBack.current = () => clearVisit(restoreFocus);
        window.history.back();
      } else clearVisit(restoreFocus);
    },
    [clearVisit],
  );

  function navigateFull(destination: string | (() => void)) {
    if (navigationBlockers.size || afterBack.current || !visitRef.current) return;
    const ownsHistoryEntry = window.history.state?.[historyKey] === visitRef.current.id;
    if (typeof destination === "string") {
      // Use the temporary reference entry for the destination so Back returns
      // to the workspace without racing the App Router's popstate restoration.
      clearVisit(false);
      if (ownsHistoryEntry) router.replace(destination);
      else router.push(destination);
      return;
    }
    const fullPage = () => {
      clearVisit(false);
      destination();
    };
    if (ownsHistoryEntry) {
      afterBack.current = fullPage;
      window.history.back();
    } else fullPage();
  }

  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      const action = afterBack.current;
      afterBack.current = null;
      const openVisit = visitRef.current;
      if (action) action();
      else if (openVisit && event.state?.[historyKey] !== openVisit.id)
        clearVisit(window.location.pathname === openVisit.pathname);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [clearVisit]);

  useEffect(() => {
    const old = visitRef.current;
    if (!old || old.pathname === pathname) return;
    const frame = requestAnimationFrame(() => {
      if (visitRef.current === old) clearVisit(false);
    });
    return () => cancelAnimationFrame(frame);
  }, [clearVisit, pathname]);

  function activate(page: Page, trigger: HTMLElement, nested = false) {
    if (afterBack.current || document.querySelector("dialog[open]")) return;
    const current = visitRef.current;
    const previous = current?.pathname === pathname ? current : null;
    if (previous && pageKey(previous.page) === pageKey(page)) {
      dismissContextual();
      return;
    }
    const isNested = previous && (nested || panelRef.current?.contains(trigger));
    const id = previous?.id ?? globalThis.crypto.randomUUID();
    if (!previous) {
      window.history.pushState(
        { ...window.history.state, [historyKey]: id },
        "",
        window.location.href,
      );
    }
    stopMusicalPlayback();
    const references = new Map<string, RegisteredReference>();
    for (const [button, item] of triggers.current) {
      if (visibleElement(button))
        references.set(referenceKey(item), { reference: item, trigger: button });
    }
    for (const item of previous?.references ?? []) {
      if (!references.has(referenceKey(item.reference)))
        references.set(referenceKey(item.reference), item);
    }
    if (page.type === "codex")
      references.set(pageKey(page), { reference: page.reference, trigger });
    const next: Visit = {
      id,
      pathname,
      page,
      trail: isNested
        ? [
            ...previous.trail,
            {
              page: previous.page,
              scrollTop: contentRef.current?.scrollTop ?? 0,
              opener: { element: trigger, key: pageKey(page) },
            },
          ]
        : (previous?.trail ?? []),
      trigger: isNested ? previous.trigger : trigger,
      triggerKey: isNested ? previous.triggerKey : pageKey(page),
      references: [...references.values()],
      scrollX: previous?.scrollX ?? window.scrollX,
      scrollY: previous?.scrollY ?? window.scrollY,
      contentTop: 0,
      anchor: isNested ? previous.anchor : trigger.getBoundingClientRect(),
    };
    visitRef.current = next;
    setVisit(next);
  }

  function completePeek(expected: QuestCodexReference) {
    const page = visitRef.current?.page;
    if (page?.type !== "codex" || page.reference !== expected) return;
    dismissContextual({ restoreFocus: false });
  }

  function goBack() {
    if (!shown) return;
    const previous = shown.trail.at(-1);
    if (!previous) return;
    stopMusicalPlayback();
    const next = {
      ...shown,
      page: previous.page,
      trail: shown.trail.slice(0, -1),
      contentTop: previous.scrollTop,
      restoreOpener: previous.opener,
    };
    visitRef.current = next;
    setVisit(next);
  }

  return {
    activate,
    completePeek,
    contentRef,
    dismissContextual,
    goBack,
    navigateFull,
    navigationBlocked: navigationBlockers.size > 0,
    panelRef,
    registerResourceTrigger,
    registerTrigger,
    restoredControl,
    setNavigationBlocker,
    shown,
  };
}
