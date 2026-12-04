import { useCallback } from "react";
import { codexPeekPanelId, useCodexPeek } from "@/components/codex-peek";
import type { QuestCodexReference } from "@/lib/quest/codex-references";

export function CodexReferenceLink({ reference }: { reference: QuestCodexReference }) {
  const { togglePeek, registerTrigger, isActiveReference } = useCodexPeek();
  const register = useCallback(
    (trigger: HTMLButtonElement | null) => {
      if (trigger) return registerTrigger(trigger, reference);
    },
    [reference, registerTrigger],
  );
  const expanded = isActiveReference(reference);
  const name = reference.href ? (
    <button
      ref={register}
      className="quest-codex-link"
      type="button"
      aria-label={`Open Codex Peek for ${reference.name}`}
      aria-expanded={expanded}
      aria-controls={expanded ? codexPeekPanelId : undefined}
      onClick={(event) => togglePeek(reference, event.currentTarget)}
    >
      {reference.name}
    </button>
  ) : (
    reference.name
  );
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
