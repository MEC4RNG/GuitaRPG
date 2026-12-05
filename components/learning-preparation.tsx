import Link from "next/link";

import { getReadyTopicHref, getReadyTopics } from "@/lib/learning-paths/get-ready";
import type { LearningPreparation } from "@/lib/learning-paths/preparation";
import styles from "./learning-preparation.module.css";

export function LearningPreparationContent({ preparation }: { preparation: LearningPreparation }) {
  const topics = Array.from(new Set([...preparation.focusTopics, ...preparation.topics]));
  return (
    <div className={styles.content}>
      <p>{preparation.introduction}</p>
      {preparation.sections.map((section) => (
        <details key={section.title}>
          <summary>{section.title}</summary>
          <p>{section.summary}</p>
          {section.steps?.length ? (
            <ol>
              {section.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          ) : null}
          <Link className="text-link" href={getReadyTopicHref(section.topic)}>
            {getReadyTopics[section.topic]}
          </Link>
        </details>
      ))}
      <ul aria-label="Get Ready to Play resources">
        {topics.map((topic) => (
          <li key={topic}>
            <Link className="text-link" href={getReadyTopicHref(topic)}>
              {getReadyTopics[topic]}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
