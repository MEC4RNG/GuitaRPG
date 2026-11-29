"use client";

import { useState } from "react";
import { activityLevels } from "@/lib/ux/mec-activity";
import type { LearningLevel } from "@/lib/codex/v2/content";
import type { CodexLessonWorkbookSource } from "@/lib/workbook/lesson-template";

/** Read-only lesson preview. The live Journey owns all navigation and persistence. */
export function CodexPeekLearning({
  lessons,
  initialLevel,
  disabled,
  blockedReason,
  workbooks,
  savedIds,
  targets,
  lockedTargets,
  onTargetChange,
  onAction,
}: {
  lessons: readonly CodexLessonWorkbookSource[];
  initialLevel: LearningLevel;
  disabled: boolean;
  blockedReason: string | null;
  workbooks: readonly { id: string; title: string }[];
  savedIds: readonly string[];
  targets: Readonly<Record<string, string>>;
  lockedTargets: Readonly<Record<string, boolean>>;
  onTargetChange: (id: string, target: string) => void;
  onAction: (id: string, save: boolean) => Promise<boolean>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [level, setLevel] = useState<LearningLevel>(initialLevel);
  const [lessonId, setLessonId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const available = lessons.filter((item) => item.level === level);
  const lesson = available.find((item) => item.moduleId === lessonId) ?? available[0];
  const saved = lesson ? savedIds.includes(lesson.moduleId) : false;
  const locked = lesson ? Boolean(lockedTargets[lesson.moduleId]) : false;

  async function act(save: boolean) {
    if (!lesson || disabled || busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (!(await onAction(lesson.moduleId, save))) {
        setMessage("Could not finish this action. Check the Quest status and retry.");
      }
    } catch {
      setMessage("Could not finish this action. Your accepted Workbook pages are unchanged.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="codex-peek-learning" aria-label="Contextual learning">
      <button
        type="button"
        className="action-button action-button--secondary"
        aria-expanded={expanded}
        onClick={() => setExpanded((value) => !value)}
      >
        How to Explore {expanded ? "▴" : "▾"}
      </button>
      {expanded ? (
        <>
          <p>
            Browse this Quest ingredient without leaving the panel. Draft lesson · preview only.
          </p>
          <label>
            Learning level
            <select
              value={level}
              disabled={busy}
              onChange={(event) => {
                setLevel(event.target.value as LearningLevel);
                setLessonId("");
                setMessage("");
              }}
            >
              {activityLevels.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label} ({lessons.filter((lesson) => lesson.level === item.id).length})
                </option>
              ))}
            </select>
          </label>
          {lesson ? (
            <>
              <label>
                Learning activity
                <select
                  value={lesson.moduleId}
                  disabled={busy}
                  onChange={(event) => {
                    setLessonId(event.target.value);
                    setMessage("");
                  }}
                >
                  {available.map((item) => (
                    <option key={item.moduleId} value={item.moduleId}>
                      {item.title}
                    </option>
                  ))}
                </select>
              </label>
              <div className="codex-peek-lesson">
                <h3>{lesson.title}</h3>
                <p>{lesson.applicationTitle}</p>
                <p>{lesson.explanation}</p>
                <h4>What to discover</h4>
                <ul>
                  {lesson.outcomes.map((outcome, index) => (
                    <li key={index}>{outcome}</li>
                  ))}
                </ul>
                {lesson.exercises.map((exercise, index) => (
                  <section key={index}>
                    <h4>{exercise.title}</h4>
                    <p>{exercise.setup}</p>
                    <ol>
                      {exercise.steps.map((step, stepIndex) => (
                        <li key={stepIndex}>{step}</li>
                      ))}
                    </ol>
                    <p>
                      <strong>Self-check:</strong> {exercise.selfCheck}
                    </p>
                    <p>Suggested exploration: {exercise.suggestedMinutes} min</p>
                  </section>
                ))}
              </div>
              {saved ? (
                <p>A matching saved page is already linked to this Quest ingredient.</p>
              ) : (
                <label>
                  Save to Workbook
                  <select
                    value={targets[lesson.moduleId] ?? ""}
                    disabled={disabled || busy || locked}
                    onChange={(event) => onTargetChange(lesson.moduleId, event.target.value)}
                  >
                    <option value="">Create a new Workbook</option>
                    {workbooks.map((book) => (
                      <option key={book.id} value={book.id}>
                        {book.title}
                      </option>
                    ))}
                  </select>
                  {locked ? <small>Retry uses the same destination.</small> : null}
                </label>
              )}
              <p>
                Opening an activity creates no page. Saving creates no automatic practice evidence.
              </p>
              {blockedReason ? <p role="status">{blockedReason}</p> : null}
              {message ? <p role="alert">{message}</p> : null}
              <button
                type="button"
                className="action-button action-button--secondary"
                disabled={disabled || busy}
                onClick={() => void act(false)}
              >
                Open activity in Explore
              </button>
              <button
                type="button"
                className="action-button action-button--primary"
                disabled={disabled || busy}
                onClick={() => void act(true)}
              >
                {busy ? "Working…" : saved ? "Open saved lesson page" : "Save lesson to Workbook"}
              </button>
            </>
          ) : (
            <p role="status">No draft lessons are available at this level.</p>
          )}
        </>
      ) : null}
    </section>
  );
}
