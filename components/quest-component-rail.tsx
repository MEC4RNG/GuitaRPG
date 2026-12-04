"use client";

import { useState, type ReactNode } from "react";
import type { JourneyTopic } from "@/lib/quest/journey-topics";
import type { QuestJourneyStage } from "@/lib/quest/journey-runtime";
import type { WorkbookPageRow } from "@/lib/workbook/repository";
import styles from "./guided-quest-workspace.module.css";

const stageLabels = { MAP: "Map", EXPLORE: "Explore", CRAFT: "Craft" };

export function QuestComponentRail({
  stage,
  objective = false,
  topics,
  current,
  activePageId,
  blocked,
  readOnly,
  children,
  pagesFor,
  renderAdd,
  onSelect,
  onOpenPage,
  order,
  onReorder,
  onReset,
  unassigned,
}: {
  stage: QuestJourneyStage;
  objective?: boolean;
  topics: JourneyTopic[];
  current: JourneyTopic;
  activePageId: string | null;
  blocked: boolean;
  readOnly: boolean;
  children?: ReactNode;
  pagesFor: (topic: JourneyTopic) => WorkbookPageRow[];
  renderAdd: (topic: JourneyTopic) => ReactNode;
  onSelect: (topic: JourneyTopic) => void;
  onOpenPage: (topic: JourneyTopic, page: WorkbookPageRow) => void;
  order: string[];
  onReorder: (next: string[]) => void;
  onReset?: () => void;
  unassigned?: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <section className={styles.rail} aria-labelledby="quest-components-title">
      <header className={styles.railHeading}>
        <h2 id="quest-components-title">
          {stageLabels[stage]} the {objective ? "Objective" : "Quest"}
        </h2>
        <button
          type="button"
          className={styles.mobileToggle}
          aria-expanded={mobileOpen}
          aria-controls="quest-components-list"
          onClick={() => setMobileOpen(!mobileOpen)}
        >
          {mobileOpen ? "Hide components" : "Show components"}
        </button>
      </header>
      <div className={styles.railBody} id="quest-components-list" data-mobile-open={mobileOpen}>
        {topics.map((topic) => {
          const active = current.key === topic.key;
          const expanded = active && collapsed !== topic.key;
          const panelId = `component-${topic.key}`;
          const pages = pagesFor(topic);
          const index = topic.moduleKey ? order.indexOf(topic.moduleKey) : -1;
          return (
            <div className={styles.component} key={topic.key} data-current={active || undefined}>
              <button
                type="button"
                className={styles.componentTitle}
                aria-label={topic.name}
                aria-expanded={expanded}
                aria-controls={panelId}
                disabled={blocked}
                onClick={() => {
                  setCollapsed(expanded ? topic.key : null);
                  if (!active) onSelect(topic);
                }}
              >
                <span>
                  <small>{topic.roles.join(" · ")}</small>
                  <strong>{topic.name}</strong>
                </span>
                <span className={styles.chevron} aria-hidden="true">
                  {expanded ? "▾" : "▸"}
                </span>
              </button>
              <div className={styles.componentBody} id={panelId} hidden={!expanded}>
                {expanded && (
                  <>
                    {stage === "EXPLORE" && children}
                    {stage === "MAP" && <p>{topic.codex?.definition ?? topic.questDetails[0]}</p>}
                    {pages.length > 0 ? (
                      <ul className={styles.pageList} aria-label={`Pages for ${topic.name}`}>
                        {pages.map((page) => (
                          <li key={page.id}>
                            <button
                              type="button"
                              aria-current={page.id === activePageId ? "page" : undefined}
                              disabled={blocked}
                              onClick={() => onOpenPage(topic, page)}
                            >
                              {page.title}
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>
                        {stage === "CRAFT"
                          ? "Explore pages saved to this component will appear here."
                          : "No linked pages yet."}
                      </p>
                    )}
                    {renderAdd(topic)}
                    {stage === "EXPLORE" && index >= 0 && order.length > 1 && (
                      <div
                        className={styles.reorder}
                        role="group"
                        aria-label={`Reorder ${topic.name}`}
                      >
                        {[-1, 1].map((delta) => (
                          <button
                            key={delta}
                            type="button"
                            disabled={blocked || readOnly || !order[index + delta]}
                            aria-label={`Move ${topic.name} ${delta < 0 ? "earlier" : "later"}`}
                            onClick={() => {
                              const next = [...order];
                              [next[index], next[index + delta]] = [
                                next[index + delta],
                                next[index],
                              ];
                              onReorder(next);
                            }}
                          >
                            {delta < 0 ? "↑ Earlier" : "↓ Later"}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
        {stage === "EXPLORE" && onReset && (
          <button
            type="button"
            className="text-link"
            disabled={blocked || readOnly}
            onClick={onReset}
          >
            Reset to Suggested Order
          </button>
        )}
        {unassigned}
      </div>
    </section>
  );
}
