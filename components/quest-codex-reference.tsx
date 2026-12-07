import Link from "next/link";
import { type ReactNode, useCallback } from "react";
import { codexPeekPanelId, useOptionalCodexPeek } from "@/components/codex-peek";
import type { QuestCodexReference } from "@/lib/quest/codex-references";

export function CodexReferenceLink({
  reference,
  children,
  ariaLabel,
}: {
  reference: QuestCodexReference;
  children?: ReactNode;
  ariaLabel?: string;
}) {
  const peek = useOptionalCodexPeek();
  const registerTrigger = peek?.registerTrigger;
  const register = useCallback(
    (trigger: HTMLButtonElement | null) => {
      if (trigger) return registerTrigger?.(trigger, reference);
    },
    [reference, registerTrigger],
  );
  const expanded = peek?.isActiveReference(reference) ?? false;
  let name = children ?? reference.name;
  if (reference.href && !peek) {
    name = (
      <Link className="inline-link" href={reference.fullHref ?? reference.href}>
        {name}
      </Link>
    );
  } else if (reference.href && peek) {
    name = (
      <button
        ref={register}
        className="quest-codex-link"
        type="button"
        aria-label={ariaLabel ?? `Open Codex Peek for ${reference.name}`}
        aria-expanded={expanded}
        aria-controls={expanded ? codexPeekPanelId : undefined}
        onClick={(event) => peek.togglePeek(reference, event.currentTarget)}
      >
        {name}
      </button>
    );
  }
  return (
    <>
      {name}
      {reference.parameter ? <span> · {reference.parameter}</span> : null}
    </>
  );
}

export function CodexReferenceList({
  references,
  empty = "None",
}: {
  references: QuestCodexReference[];
  empty?: string;
}) {
  if (!references.length) return empty;
  return references.map((reference, index) => (
    <span key={`${reference.role}-${reference.slug}`}>
      {index ? ", " : null}
      <CodexReferenceLink reference={reference} />
    </span>
  ));
}
