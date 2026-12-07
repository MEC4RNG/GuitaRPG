"use client";

import { useCallback, useEffect, useRef } from "react";

const marker = "soundUnchartedNativeReference";

/** Give a temporary native reader a same-URL history step while it is open. */
export function useContextualBack(onClose: () => void) {
  const close = useRef(onClose);
  const visit = useRef<{ id: string; closing: boolean } | null>(null);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const id = globalThis.crypto.randomUUID();
    const frame = requestAnimationFrame(() => {
      visit.current = { id, closing: false };
      window.history.pushState({ ...window.history.state, [marker]: id }, "", window.location.href);
    });
    function onPop(event: PopStateEvent) {
      if (visit.current?.id !== id || event.state?.[marker] === id) return;
      visit.current = null;
      close.current();
    }
    window.addEventListener("popstate", onPop);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("popstate", onPop);
      if (visit.current?.id !== id) return;
      visit.current = null;
      if (window.history.state?.[marker] === id) {
        const state = { ...window.history.state };
        delete state[marker];
        window.history.replaceState(state, "", window.location.href);
      }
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
