import type { ReactNode } from "react";

import styles from "./quest-workspace-information.module.css";

export function QuestWorkspaceInformation({
  objective,
  skills,
  requirements,
  practiceActivity,
  sessionCount,
  activeSession = false,
}: {
  objective: ReactNode;
  skills: ReactNode;
  requirements: ReactNode;
  practiceActivity: ReactNode;
  sessionCount: number;
  activeSession?: boolean;
}) {
  return (
    <aside
      className={styles.information}
      aria-label="Workspace information"
      data-workspace-information
    >
      <div className={styles.group}>
        <details>
          <summary>Objective</summary>
          <div className={styles.body}>{objective}</div>
        </details>
        <details open>
          <summary>Skills</summary>
          <div className={styles.body}>{skills}</div>
        </details>
        <details>
          <summary>Requirements</summary>
          <div className={styles.body}>{requirements}</div>
        </details>
      </div>
      <details className={styles.practice} open={activeSession}>
        <summary>
          <span className={styles.practiceLabel}>
            Practice Activity
            <small>
              {sessionCount} {sessionCount === 1 ? "Session" : "Sessions"}
              {activeSession ? " · Resume available" : ""}
            </small>
          </span>
        </summary>
        <div className={styles.body}>{practiceActivity}</div>
      </details>
    </aside>
  );
}
