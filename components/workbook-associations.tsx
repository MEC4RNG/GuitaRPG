"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CODEX_ENTRIES } from "@/lib/codex/catalog-v1";
import {
  readOwnedQuestWorkbookContext,
  readPageWorkbookLinks,
  type WorkbookClient,
  type WorkbookContextLinkRow,
  type WorkbookRow,
} from "@/lib/workbook/repository";
import { useContextualNavigationGuard } from "./codex-peek";
import { CodexReferenceLink } from "./quest-codex-reference";

type ActivityContext = NonNullable<Awaited<ReturnType<typeof readOwnedQuestWorkbookContext>>>;

export function WorkbookAssociations({
  pageId,
  getClient,
  refreshKey,
  home,
  linkedBooks,
  onRemoveLink,
  disabled = false,
}: {
  pageId: string;
  getClient: () => WorkbookClient;
  refreshKey: string;
  home: WorkbookRow;
  linkedBooks: WorkbookRow[];
  onRemoveLink?: (workbookId: string) => void;
  disabled?: boolean;
}) {
  useContextualNavigationGuard(disabled);
  const [snapshot, setSnapshot] = useState<{
    key: string;
    links: WorkbookContextLinkRow[];
    activities: Record<string, ActivityContext | null>;
    error: boolean;
  } | null>(null);
  const key = `${pageId}:${refreshKey}`;
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const links = await readPageWorkbookLinks(getClient(), pageId);
        if (active) setSnapshot({ key, links, activities: {}, error: false });
        const ids = [...new Set(links.map((link) => link.quest_id))];
        // Bound concurrent lookups; every association remains in the list.
        for (let start = 0; start < ids.length; start += 8) {
          const activities = await Promise.all(
            ids.slice(start, start + 8).map(async (id) => {
              try {
                const quest = await readOwnedQuestWorkbookContext(getClient(), id);
                return [id, quest] as const;
              } catch {
                return [id, null] as const;
              }
            }),
          );
          if (!active) return;
          setSnapshot((current) =>
            current?.key === key
              ? {
                  ...current,
                  activities: { ...current.activities, ...Object.fromEntries(activities) },
                }
              : current,
          );
        }
      } catch {
        if (active) setSnapshot({ key, links: [], activities: {}, error: true });
      }
    })();
    return () => {
      active = false;
    };
  }, [getClient, key, pageId]);
  const current = snapshot?.key === key ? snapshot : null;
  const links = current?.links ?? [];
  const questIds = [...new Set(links.map((link) => link.quest_id))];
  const activityContexts = Object.values(current?.activities ?? {});
  const questCount = activityContexts.filter((activity) => activity?.kind === "Quest").length;
  const objectiveCount = activityContexts.filter(
    (activity) => activity?.kind === "Objective",
  ).length;
  const skills = [...new Set(links.flatMap((link) => (link.module_key ? [link.module_key] : [])))];
  return (
    <details className="workbook-associations">
      <summary>
        Used in · {linkedBooks.length + 1} {linkedBooks.length ? "Workbooks" : "Workbook"}
        {questCount ? ` · ${questCount} ${questCount === 1 ? "Quest" : "Quests"}` : ""}
        {objectiveCount
          ? ` · ${objectiveCount} ${objectiveCount === 1 ? "Objective" : "Objectives"}`
          : ""}
      </summary>
      <div className="workbook-associations__groups">
        <div>
          <h3>Workbooks</h3>
          <ul>
            <li>
              {home.archived_at ? (
                <span>{home.title} (archived)</span>
              ) : (
                <Link
                  href={`/workbooks?workbook=${home.id}`}
                  onClick={(e) => {
                    if (disabled) e.preventDefault();
                  }}
                  aria-disabled={disabled}
                >
                  {home.title}
                </Link>
              )}{" "}
              <small>Home Workbook</small>
            </li>
            {linkedBooks.map((book) => (
              <li key={book.id}>
                {book.archived_at ? (
                  <span>{book.title} (archived)</span>
                ) : (
                  <Link
                    href={`/workbooks?workbook=${book.id}`}
                    aria-disabled={disabled}
                    onClick={(e) => {
                      if (disabled) e.preventDefault();
                    }}
                  >
                    {book.title}
                  </Link>
                )}
                {onRemoveLink && !book.archived_at && (
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`Remove link from ${book.title}`}
                    onClick={() => onRemoveLink(book.id)}
                  >
                    Remove link
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
        {!current ? (
          <p>Loading activity connections…</p>
        ) : current.error ? (
          <p>Activity connections could not be loaded.</p>
        ) : !links.length ? (
          <p>No linked activities.</p>
        ) : (
          <>
            <div>
              <h3>Objectives and Quests</h3>
              <ul>
                {questIds.map((id) => (
                  <li key={id}>
                    <Link
                      href={current.activities[id]?.href ?? `/quest/${id}`}
                      aria-disabled={disabled}
                      onClick={(event) => {
                        if (disabled) event.preventDefault();
                      }}
                    >
                      {current.activities[id]?.title ?? "Linked activity"}
                    </Link>
                    <small>
                      {[
                        ...new Set(
                          links
                            .filter((link) => link.quest_id === id)
                            .map(
                              (link) => link.stage ?? current.activities[id]?.kind ?? "Activity",
                            ),
                        ),
                      ].join(" · ")}
                    </small>
                  </li>
                ))}
              </ul>
            </div>
            {skills.length ? (
              <div>
                <h3>Linked Skills</h3>
                <ul>
                  {skills.map((slug) => {
                    const entry = CODEX_ENTRIES.find(
                      (item) => item.kind === "SKILL" && item.slug === slug,
                    );
                    return (
                      <li key={slug}>
                        {entry ? (
                          <CodexReferenceLink
                            reference={{
                              kind: entry.kind,
                              slug: entry.slug,
                              name: entry.name,
                              href: entry.href,
                              role: "learning_support",
                            }}
                          />
                        ) : (
                          slug.replaceAll("_", " ")
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </>
        )}
      </div>
    </details>
  );
}
