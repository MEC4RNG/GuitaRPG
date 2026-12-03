import Link from "next/link";

import type { LearningPath, LearningPathStep } from "@/lib/learning-paths/catalog";
import { learningPathHref } from "@/lib/learning-paths/href";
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
  const lessonHref =
    guide.lessonPart === "open"
      ? "/learn/first-notes"
      : `/learn/first-notes?part=${guide.lessonPart}`;
  const next = guide.next;
  const suggestedStep =
    next.kind === "STEP" ? path.steps.find((step) => step.slug === next.stepSlug) : null;

  return (
    <section className={styles.guidedActivity} aria-labelledby="guided-stage-activity">
      <h2 id="guided-stage-activity">{heading}</h2>
      <p>{guide.activities[key]}</p>
      {stage === "MAP" && (
        <>
          <Link className="text-link" href={lessonHref}>
            Open the First Notes lesson
          </Link>
          {suggestedStep ? (
            <p>
              After a clear, try{" "}
              <Link className="text-link" href={learningPathHref(path.slug, suggestedStep.slug)}>
                {suggestedStep.title}
              </Link>
              .
            </p>
          ) : next.kind === "TRAINING" ? (
            <Link className="text-link" href="/training">
              Continue in Training after a clear
            </Link>
          ) : null}
        </>
      )}
      {stage === "EXPLORE" && (
        <p>
          <strong>Try again:</strong> {guide.reinforcement.instruction}
        </p>
      )}
    </section>
  );
}
