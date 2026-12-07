"use client";

import { type ReactNode, useCallback } from "react";
import { codexPeekPanelId, type ContextualResource, useCodexPeek } from "./codex-peek";

export function ContextualResourceButton({
  resource,
  children,
  className = "text-link",
  ariaLabel,
}: {
  resource: ContextualResource;
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
}) {
  const { activeResourceId, openResource, registerResourceTrigger } = useCodexPeek();
  const id = resource.id;
  const register = useCallback(
    (trigger: HTMLButtonElement | null) => {
      if (trigger) return registerResourceTrigger(trigger, id);
    },
    [id, registerResourceTrigger],
  );
  const expanded = activeResourceId === id;
  return (
    <button
      ref={register}
      type="button"
      className={className}
      aria-label={ariaLabel}
      aria-expanded={expanded}
      aria-controls={expanded ? codexPeekPanelId : undefined}
      onClick={(event) => openResource(resource, event.currentTarget)}
    >
      {children}
    </button>
  );
}
