import { getReadyTopicHref, getReadyTopics } from "@/lib/learning-paths/get-ready";
import type { LearningPreparation } from "@/lib/learning-paths/preparation";
import { ContextualResourceButton } from "./contextual-resource-button";
import { GetReadyTopicContent } from "./get-ready-topic-content";
import styles from "./learning-preparation.module.css";

export function LearningPreparationTopic({ topic }: { topic: keyof typeof getReadyTopics }) {
  const label = getReadyTopics[topic];
  const expanded = topic === "read-guitar-tablature" || topic === "get-comfortable";
  return (
    <ContextualResourceButton
      resource={{
        id: `get-ready:${topic}`,
        title: label,
        category: "Get Ready to Play",
        presentation: expanded ? "expanded" : "peek",
        fullHref: getReadyTopicHref(topic),
        body: (
          <div className={styles.guide}>
            <GetReadyTopicContent topic={topic} />
          </div>
        ),
      }}
    >
      {label}
    </ContextualResourceButton>
  );
}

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
          <LearningPreparationTopic topic={section.topic} />
        </details>
      ))}
      <ul aria-label="Get Ready to Play resources">
        {topics.map((topic) => (
          <li key={topic}>
            <LearningPreparationTopic topic={topic} />
          </li>
        ))}
      </ul>
    </div>
  );
}
