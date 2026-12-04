import Link from "next/link";

import type { LearningPath, LearningPathStep } from "@/lib/learning-paths/catalog";
import { firstNotesLessons } from "@/lib/learning-paths/first-notes-lessons";
import {
  firstMelodyReadyTopic,
  getReadyTopicHref,
  getReadyTopics,
} from "@/lib/learning-paths/get-ready";
import type { QuestJourneyStage } from "@/lib/quest/journey-runtime";
import styles from "./guided-quest-workspace.module.css";

const labels = {
  MAP: { key: "map", heading: "What you’re learning" },
  EXPLORE: { key: "explore", heading: "Try it on your guitar" },
  CRAFT: { key: "craft", heading: "Make it your own" },
} as const;

export function GuidedQuestActivity({
  path,
  step,
  stage,
}: {
  path: LearningPath;
  step: LearningPathStep;
  stage: QuestJourneyStage;
}) {
  const guide = step.guide;
  if (!guide) return null;

  const { key, heading } = labels[stage];
  const lesson =
    stage === "MAP" && path.slug === "first-notes"
      ? firstNotesLessons.find((part) => part.slug === guide.lessonPart)
      : undefined;
  const readiness = lesson ? firstMelodyReadyTopic(step.slug) : undefined;

  return (
    <section className={styles.guidedActivity} aria-labelledby="guided-stage-activity">
      <h2 id="guided-stage-activity">{lesson?.title ?? heading}</h2>
      {lesson && <p>{lesson.intro}</p>}
      <p>{guide.activities[key]}</p>
      {readiness && (
        <Link className="text-link" href={getReadyTopicHref(readiness)}>
          {getReadyTopics[readiness]}
        </Link>
      )}
      {stage === "EXPLORE" && (
        <p>
          <strong>Try again:</strong> {guide.reinforcement.instruction}
        </p>
      )}
    </section>
  );
}
