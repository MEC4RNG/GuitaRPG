"use client";

import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

const marker = "soundUnchartedNativeReference";

/** Give a temporary native reader a same-URL history step while it is open. */
export function useContextualBack(onClose: () => void) {
  const close = useRef(onClose);
  const visit = useRef<{ id: string; closing: boolean } | null>(null);
  const attached = useRef(false);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useLayoutEffect(() => {
    const id = visit.current?.id ?? globalThis.crypto.randomUUID();
    if (!visit.current) {
      visit.current = { id, closing: false };
      window.history.pushState({ ...window.history.state, [marker]: id }, "", window.location.href);
    }
    attached.current = true;
    function onPop(event: PopStateEvent) {
      if (visit.current?.id !== id || event.state?.[marker] === id) return;
      visit.current = null;
      close.current();
    }
    window.addEventListener("popstate", onPop);
    return () => {
      attached.current = false;
      window.removeEventListener("popstate", onPop);
      // Development effect replay reattaches before the microtask.
      queueMicrotask(() => {
        if (attached.current || visit.current?.id !== id) return;
        visit.current = null;
        if (window.history.state?.[marker] === id) {
          const state = { ...window.history.state };
          delete state[marker];
          window.history.replaceState(state, "", window.location.href);
        }
      });
    };
  }, []);

  return useCallback(() => {
    const current = visit.current;
    if (current?.closing) return;
    if (current && window.history.state?.[marker] === current.id) {
      current.closing = true;
      window.history.back();
    } else close.current();
  }, []);
}
