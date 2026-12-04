"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { ResultCompletionSurface } from "@/components/result-completion-surface";
import { SessionPracticeSurface } from "@/components/session-practice-surface";
import type { LearningPath, LearningPathStep } from "@/lib/learning-paths/catalog";
import { learningObjectiveHref, learningPathHref } from "@/lib/learning-paths/href";
import {
  canOpenLearningObjective,
  readLearningPathProgress,
  type LearningPathProgress,
} from "@/lib/learning-paths/repository";
import type { QuestJourney } from "@/lib/quest/journey-runtime";
import { startJourneyPractice } from "@/lib/quest/start-journey-practice";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import styles from "./guided-quest-workspace.module.css";

export function ObjectivePathNavigation({
  path,
  step,
  playerId,
  revision,
}: {
  path: LearningPath;
  step: LearningPathStep;
  playerId: string;
  revision: number;
}) {
  const [progress, setProgress] = useState<LearningPathProgress | null>(null);
  const strip = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const track = strip.current;
    const item = track?.querySelector('[aria-current="step"]');
    if (!track || !item) return;
    const visible = track.getBoundingClientRect();
    const current = item.getBoundingClientRect();
    if (current.right > visible.right) track.scrollLeft += current.right - visible.right + 4;
  }, [step.slug]);
  useEffect(() => {
    let active = true;
    void readLearningPathProgress(createBrowserSupabaseClient(), playerId, path)
      .then((value) => {
        if (active) setProgress(value);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [path, playerId, revision]);

  const current = path.steps.findIndex((item) => item.slug === step.slug);
  const completed = path.steps.filter((item) => progress?.[item.slug]?.cleared).length;
  const previous = path.steps[current - 1];
  const next = path.steps[current + 1];
  const available = (item: LearningPathStep) => canOpenLearningObjective(item, progress ?? {});

  return (
    <nav className={styles.pathNavigation} aria-label="Learning Path Objectives">
      <div className={styles.pathHeading}>
        <Link
          className="text-link"
          href={learningPathHref(path.slug, step.slug)}
          aria-label={`${path.title} path overview`}
        >
          {path.title}
        </Link>
        <span aria-live="polite">
          {progress
            ? `${completed} of ${path.steps.length} complete`
            : `Objective ${current + 1} of ${path.steps.length}`}
        </span>
      </div>
      <ol className={styles.pathSteps} ref={strip}>
        {path.steps.map((item, index) => {
          const status = progress?.[item.slug]?.cleared
            ? "Complete"
            : index === current
              ? "Current"
              : !available(item)
                ? "Locked"
                : progress?.[item.slug]
                  ? "Started"
                  : "Available";
          return (
            <li key={item.slug}>
              {index === current || status === "Locked" ? (
                <span aria-current={index === current ? "step" : undefined}>
                  {item.title} <small>{status}</small>
                </span>
              ) : (
                <Link href={learningObjectiveHref(path.slug, item.slug)} prefetch={false}>
                  {item.title} <small>{status}</small>
                </Link>
              )}
            </li>
          );
        })}
      </ol>
      <div className={styles.pathActions}>
        {previous && available(previous) && (
          <Link
            className="text-link"
            href={learningObjectiveHref(path.slug, previous.slug)}
            prefetch={false}
          >
            ← Previous Objective
          </Link>
        )}
        {next && available(next) && (
          <Link
            className="text-link"
            href={learningObjectiveHref(path.slug, next.slug)}
            prefetch={false}
          >
            Next Objective →
          </Link>
        )}
      </div>
    </nav>
  );
}

export function GuidedObjectivePractice({
  journey,
  recentSessions,
  blocked,
  minimumSeconds,
  onRecorded,
}: {
  journey: QuestJourney;
  recentSessions: readonly { id: string; status: string; resultOutcome: string | null }[];
  blocked: boolean;
  minimumSeconds: unknown;
  onRecorded: () => void;
}) {
  const resumable =
    recentSessions.find((session) => session.status !== "ENDED") ??
    (recentSessions[0]?.resultOutcome === null ? recentSessions[0] : undefined);
  const [attempt, setAttempt] = useState(
    () =>
      resumable && {
        id: resumable.id,
        review: resumable.status === "ENDED",
      },
  );
  const [recorded, setRecorded] = useState(false);
  const starting = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  async function start() {
    if (starting.current || blocked) return;
    starting.current = true;
    setPending(true);
    setError(false);
    try {
      const { session } = await startJourneyPractice(createBrowserSupabaseClient(), journey);
      setRecorded(false);
      setAttempt({ id: session.id, review: false });
    } catch {
      setError(true);
    } finally {
      starting.current = false;
      setPending(false);
    }
  }

  return (
    <section className={styles.objectivePractice} aria-label="Objective practice">
      {error && <p role="alert">Practice could not start. Please try again.</p>}
      {(!attempt || recorded) && (
        <>
          {!attempt && (
            <p>
              {typeof minimumSeconds === "number"
                ? `Practice for at least ${minimumSeconds} active seconds, then report what you played.`
                : "Practice, then report what you played."}
            </p>
          )}
          <button
            className="action-button action-button--primary"
            type="button"
            disabled={blocked || pending}
            onClick={() => void start()}
          >
            {pending
              ? "Starting…"
              : recentSessions.length || recorded
                ? "Practice Again"
                : "Start Practice"}
          </button>
        </>
      )}
      {attempt &&
        (attempt.review ? (
          <ResultCompletionSurface
            key={attempt.id}
            sessionId={attempt.id}
            learningPathsEnabled
            onRecorded={() => {
              setRecorded(true);
              onRecorded();
            }}
          />
        ) : (
          <SessionPracticeSurface
            key={attempt.id}
            sessionId={attempt.id}
            onRecordResult={() => setAttempt({ id: attempt.id, review: true })}
          />
        ))}
    </section>
  );
}
