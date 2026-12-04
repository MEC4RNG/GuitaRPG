"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect } from "react";

import type { LearningPath, LearningPathStep } from "@/lib/learning-paths/catalog";
import { learningObjectiveHref, learningPathHref } from "@/lib/learning-paths/href";
import {
  LearningObjectivePrerequisiteError,
  openLearningPathStep,
} from "@/lib/learning-paths/repository";
import type { createBrowserSupabaseClient } from "@/lib/supabase/client";

import { usePlayerProgression } from "./use-player-progression";

type OpeningResult = { questId: string } | { questId: null };

export function LearningObjectiveOpening({
  path,
  step,
}: {
  path: LearningPath;
  step: LearningPathStep;
}) {
  const router = useRouter();
  const open = useCallback(
    async (
      client: ReturnType<typeof createBrowserSupabaseClient>,
      playerId: string,
    ): Promise<OpeningResult> => {
      try {
        return { questId: await openLearningPathStep(client, playerId, path, step) };
      } catch (error) {
        if (error instanceof LearningObjectivePrerequisiteError) return { questId: null };
        throw error;
      }
    },
    [path, step],
  );
  const { state, retry } = usePlayerProgression(open);
  const questId = state.kind === "player" ? state.value.questId : undefined;
  const returnPath = encodeURIComponent(learningObjectiveHref(path.slug, step.slug));
  const prerequisites = path.steps.filter((item) => step.prerequisiteSlugs?.includes(item.slug));

  useEffect(() => {
    if (questId) router.replace(`/quest/${questId}`);
  }, [questId, router]);

  return (
    <div className="studio-atlas learning-path-map">
      <section className="sa-panel" aria-labelledby="objective-opening-title">
        <p className="sa-eyebrow">{path.title} · Objective</p>
        <h1 id="objective-opening-title">{step.title}</h1>
        <p>{step.goal}</p>
        {state.kind === "loading" || questId ? <p role="status">Opening Objective…</p> : null}
        {state.kind === "visitor" || state.kind === "setup" ? (
          <div className="sa-actions">
            <Link className="sa-button sa-button--primary" href={`/onboarding?next=${returnPath}`}>
              Set up a Player
            </Link>
            <Link
              className="sa-button sa-button--secondary"
              href={`/profile?account=signin&next=${returnPath}`}
            >
              Sign in to an existing Player
            </Link>
          </div>
        ) : null}
        {questId === null ? (
          <div role="status">
            <p>Clear these Objectives to unlock {step.title}.</p>
            <ul>
              {prerequisites.map((item) => (
                <li key={item.slug}>
                  <Link href={learningObjectiveHref(path.slug, item.slug)}>{item.title}</Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {state.kind === "error" ? (
          <div role="alert">
            <p>This Objective could not open.</p>
            <button type="button" className="sa-button sa-button--secondary" onClick={retry}>
              Try again
            </button>
          </div>
        ) : null}
        <Link href={learningPathHref(path.slug, step.slug)}>Back to Path</Link>
      </section>
    </div>
  );
}
