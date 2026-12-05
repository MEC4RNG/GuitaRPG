import Link from "next/link";
import type { ReactNode } from "react";

import type {
  QuestJourneyAction,
  QuestJourneyStage,
  QuestJourneyStatus,
} from "@/lib/quest/journey-runtime";

import styles from "./quest-journey-footer.module.css";

const stageLinks = {
  MAP: [{ target: "EXPLORE", label: "Explore" }],
  EXPLORE: [
    { target: "MAP", label: "Return to Map" },
    { target: "CRAFT", label: "Continue to Craft" },
  ],
  CRAFT: [{ target: "EXPLORE", label: "Return to Explore" }],
} as const satisfies Record<
  QuestJourneyStage,
  readonly { target: QuestJourneyStage; label: string }[]
>;

const lifecycleOptions = {
  SAVED: ["ABANDON", "ARCHIVE"],
  ACTIVE: ["CONCLUDE", "ABANDON", "ARCHIVE"],
  CONCLUDED: ["REOPEN", "ARCHIVE"],
  ABANDONED: ["REOPEN", "ARCHIVE"],
  ARCHIVED: ["UNARCHIVE"],
} as const satisfies Record<QuestJourneyStatus, readonly QuestJourneyAction[]>;

const lifecycleLabels = {
  CONCLUDE: "Conclude",
  ABANDON: "Stop",
  ARCHIVE: "Archive",
  UNARCHIVE: "Restore",
  REOPEN: "Reopen",
} as const satisfies Record<Exclude<QuestJourneyAction, "START">, string>;

export function QuestJourneyFooter({
  stage,
  status,
  guided,
  disabled,
  practiceHref,
  practiceLabel = guided ? "Practice Objective" : "Practice Quest",
  objectiveNavigation,
  onStage,
  onLifecycle,
}: {
  stage: QuestJourneyStage;
  status: QuestJourneyStatus;
  guided: boolean;
  disabled: boolean;
  practiceHref?: string;
  practiceLabel?: string;
  objectiveNavigation?: ReactNode;
  onStage: (stage: QuestJourneyStage) => void;
  onLifecycle: (action: QuestJourneyAction) => void;
}) {
  const activity = guided ? "Objective" : "Quest";
  const archived = status === "ARCHIVED";

  return (
    <footer className={styles.footer}>
      {(!archived || objectiveNavigation) && (
        <nav className={styles.actions} aria-label={`${activity} navigation`}>
          {!archived &&
            practiceHref &&
            (disabled ? (
              <span className={styles.action} role="link" aria-disabled="true">
                {practiceLabel}
              </span>
            ) : (
              <Link className={styles.action} href={practiceHref}>
                {practiceLabel}
              </Link>
            ))}
          {!archived &&
            stageLinks[stage].map(({ target, label }) => (
              <button
                className={styles.action}
                key={target}
                type="button"
                disabled={disabled}
                onClick={() => onStage(target)}
              >
                {stage === "MAP" ? `${label} this ${activity}` : label}
              </button>
            ))}
          {objectiveNavigation && (
            <div className={styles.actions} inert={disabled}>
              {objectiveNavigation}
            </div>
          )}
        </nav>
      )}
      <details className={styles.options}>
        <summary>Journey options</summary>
        <div className={styles.optionActions}>
          {lifecycleOptions[status].map((action) => (
            <button
              className={styles.action}
              key={action}
              type="button"
              disabled={disabled}
              onClick={() => onLifecycle(action)}
            >
              {lifecycleLabels[action]} {activity}
            </button>
          ))}
        </div>
      </details>
    </footer>
  );
}
