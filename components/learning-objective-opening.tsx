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
import { ensureQuestJourney, setQuestJourneyStage } from "@/lib/quest/journey-repository";

import { usePlayerProgression } from "./use-player-progression";

type OpeningResult = { questId: string } | { questId: null };

export function LearningObjectiveOpening({
  path,
  step,
  stage,
}: {
  path: LearningPath;
  step: LearningPathStep;
  stage?: "map" | "explore" | "craft";
}) {
  const router = useRouter();
  const open = useCallback(
    async (
      client: ReturnType<typeof createBrowserSupabaseClient>,
      playerId: string,
    ): Promise<OpeningResult> => {
      try {
        const questId = await openLearningPathStep(client, playerId, path, step);
        if (stage) {
          const journey = await ensureQuestJourney(client, questId);
          const requested = { map: "MAP", explore: "EXPLORE", craft: "CRAFT" } as const;
          if (
            journey.playerId === playerId &&
            journey.lifecycleStatus !== "ARCHIVED" &&
            journey.currentStage !== requested[stage]
          ) {
            const { data: active, error } = await client
              .from("practice_sessions")
              .select("id")
              .eq("player_id", playerId)
              .eq("quest_id", questId)
              .in("status", ["ACTIVE", "PAUSED"])
              .limit(1);
            if (error) throw error;
            if (!active?.length) await setQuestJourneyStage(client, questId, requested[stage]);
          }
        }
        return { questId };
      } catch (error) {
        if (error instanceof LearningObjectivePrerequisiteError) return { questId: null };
        throw error;
      }
    },
    [path, step, stage],
  );
  const { state, retry } = usePlayerProgression(open);
  const questId = state.kind === "player" ? state.value.questId : undefined;
  const objectivePath = learningObjectiveHref(path.slug, step.slug);
  const returnPath = encodeURIComponent(stage ? `${objectivePath}?stage=${stage}` : objectivePath);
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
