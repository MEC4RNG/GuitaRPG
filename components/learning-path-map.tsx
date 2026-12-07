"use client";

import Link from "next/link";
import { useCallback, useSyncExternalStore } from "react";

import { CODEX_ENTRIES } from "@/lib/codex/catalog-v1";
import { FIRST_NOTES, LEARNING_PATHS, type LearningPath } from "@/lib/learning-paths/catalog";
import { GET_READY_HREF } from "@/lib/learning-paths/get-ready";
import { getLearningPreparation } from "@/lib/learning-paths/preparation";
import { learningObjectiveHref, learningPathHref } from "@/lib/learning-paths/href";
import { summarizeLearningPathProgress } from "@/lib/learning-paths/progress";
import {
  learningSupportLevel,
  learningSupportLevelLabel,
  type LearningSkillEvidence,
} from "@/lib/learning-paths/support";
import {
  canOpenLearningObjective,
  readLearningPathProgress,
  type LearningPathProgress,
} from "@/lib/learning-paths/repository";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { useCodexPeek } from "./codex-peek";
import { usePlayerProgression, type PlayerProgressionState } from "./use-player-progression";
import { LearningSupportContent } from "./learning-support";

type PathSkills = Record<string, { name: string; href: string }>;
type PathMapProgress = {
  playerId: string;
  steps: LearningPathProgress;
  counts: Record<string, number>;
  evidence?: LearningSkillEvidence;
};

const skillIdSlugs = new Map(
  CODEX_ENTRIES.filter(({ kind }) => kind === "SKILL").map(({ id, slug }) => [id, slug]),
);

function subscribeToObjectiveAnchor(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function objectiveAnchor() {
  return window.location.hash.slice(1);
}

function overviewAnchor() {
  return "";
}

function MapSteps({
  path,
  state,
  skills,
  nextStep,
}: {
  path: LearningPath;
  state: PlayerProgressionState<PathMapProgress>;
  skills: PathSkills;
  nextStep?: string;
}) {
  return (
    <ol className="learning-path-steps" aria-label="Guided Objectives">
      {path.steps.map((step, index) => {
        const progress = state.kind === "player" ? state.value.steps[step.slug] : undefined;
        const skill = skills[step.primarySkill];
        const atNext = step.slug === nextStep;
        let action = "Open Objective";
        if (progress?.cleared) action = "Revisit Objective";
        else if (progress) action = "Resume Objective";
        const locked =
          state.kind === "player" && !canOpenLearningObjective(step, state.value.steps);
        const returnPath = learningPathHref(path.slug, step.slug);
        return (
          <li
            key={step.slug}
            id={step.slug}
            className="learning-path-stop"
            data-cleared={progress?.cleared || undefined}
          >
            <span className="learning-path-marker" aria-hidden="true">
              {index + 1}
            </span>
            <article aria-labelledby={`${step.slug}-title`}>
              <div className="learning-path-stop-heading">
                <p className="learning-path-skill">
                  <Link aria-label={`${skill.name} in the Codex`} href={skill.href}>
                    {skill.name}
                  </Link>
                  <span> · About {step.estimatedMinutes} min</span>
                </p>
                {progress?.cleared ? (
                  <strong className="learning-path-status">Cleared</strong>
                ) : progress ? (
                  <strong className="learning-path-status">In progress</strong>
                ) : locked ? (
                  <strong className="learning-path-status">Prerequisites required</strong>
                ) : atNext ? (
                  <strong className="learning-path-status">Suggested next</strong>
                ) : null}
              </div>
              <h3 id={`${step.slug}-title`}>{step.title}</h3>
              <p>{step.goal}</p>
              <p className="learning-path-connection">{step.connection}</p>
              {step.guide ? (
                <details className="learning-path-criteria">
                  <summary>What counts as a clear</summary>
                  <p>Practice for at least one active minute and meet the musical criteria.</p>
                  <ul>
                    {step.criteria.map((criterion) => (
                      <li key={criterion.metric}>{criterion.label}</li>
                    ))}
                  </ul>
                </details>
              ) : null}
              <div className="learning-path-action">
                {state.kind === "player" && !locked ? (
                  <Link
                    href={learningObjectiveHref(path.slug, step.slug)}
                    className={`sa-button sa-button--${atNext ? "primary" : "secondary"}`}
                    aria-label={`${action}: ${step.title}`}
                  >
                    {action}
                  </Link>
                ) : state.kind === "visitor" || state.kind === "setup" ? (
                  <Link
                    className="sa-button sa-button--secondary"
                    href={`/onboarding?next=${encodeURIComponent(returnPath)}`}
                    aria-label={
                      step.guide
                        ? `Set up a Player: ${step.title}`
                        : `Set up a Player to play ${step.title}`
                    }
                  >
                    {step.guide ? "Set up a Player" : "Set up a Player to play"}
                  </Link>
                ) : null}
              </div>
            </article>
          </li>
        );
      })}
    </ol>
  );
}

export function LearningPathMap({ path, skills }: { path: LearningPath; skills: PathSkills }) {
  const { activeReference, completePeek } = useCodexPeek();
  const readMap = useCallback(
    async (client: ReturnType<typeof createBrowserSupabaseClient>, playerId: string) => {
      const [steps, counts, evidence] = await Promise.all([
        readLearningPathProgress(client, playerId, path),
        Promise.allSettled(
          LEARNING_PATHS.filter((item) => item.slug !== path.slug).map(async (item) => {
            const progress = await readLearningPathProgress(client, playerId, item);
            return [
              item.slug,
              summarizeLearningPathProgress(item, progress).completedStepSlugs.length,
            ] as const;
          }),
        ),
        client
          .from("player_skill_states")
          .select("skill_id,assessment_status")
          .eq("player_id", playerId)
          .overrideTypes<
            { skill_id: string; assessment_status: "UNRATED" | "ESTIMATED" | "ESTABLISHED" }[],
            { merge: false }
          >(),
      ]);
      return {
        playerId,
        steps,
        counts: Object.fromEntries(
          counts.flatMap((result) => (result.status === "fulfilled" ? [result.value] : [])),
        ),
        evidence: evidence.error
          ? undefined
          : Object.fromEntries(
              (evidence.data ?? []).flatMap(({ skill_id, assessment_status }) => {
                const slug = skillIdSlugs.get(skill_id);
                return slug ? [[slug, assessment_status]] : [];
              }),
            ),
      } satisfies PathMapProgress;
    },
    [path],
  );
  const { state, retry } = usePlayerProgression(readMap);
  const progress = state.kind === "player" ? state.value.steps : undefined;
  const summary = progress && summarizeLearningPathProgress(path, progress);
  const cleared = summary?.completedStepSlugs.length;
  const firstNotes = path.slug === FIRST_NOTES.slug;
  const preparation = getLearningPreparation(path.slug);
  const startedStep =
    path.slug === "triad-navigator" && progress
      ? path.steps.find((step) => progress[step.slug] && !progress[step.slug].cleared)
      : undefined;
  const nextStep = startedStep ?? path.steps.find((step) => step.slug === summary?.currentStepSlug);
  const suggestedStep =
    firstNotes && summary?.currentStepSlug === null ? undefined : (nextStep ?? path.steps[0]);
  const openAnchor = useSyncExternalStore(
    subscribeToObjectiveAnchor,
    objectiveAnchor,
    overviewAnchor,
  );
  const supportStep = path.steps.find((step) => step.slug === openAnchor) ?? suggestedStep;
  return (
    <div className="studio-atlas learning-path-map">
      <div className="learning-path-columns">
        <nav className="learning-path-picker" aria-label="Choose a Learning Path">
          <h2>Learning Paths</h2>
          <ul role="list">
            {LEARNING_PATHS.map((item) => {
              const selected = item.slug === path.slug;
              const count = selected
                ? cleared
                : state.kind === "player"
                  ? state.value.counts[item.slug]
                  : undefined;
              return (
                <li key={item.slug}>
                  <Link
                    aria-current={selected ? "page" : undefined}
                    href={learningPathHref(item.slug)}
                    onClick={() => {
                      if (activeReference?.role === "learning_support")
                        completePeek(activeReference);
                    }}
                  >
                    <strong>{item.title}</strong>
                    <span>{learningSupportLevelLabel[learningSupportLevel(item)]}</span>
                    <span>
                      {count === undefined
                        ? `${item.steps.length} guided Objectives`
                        : `${count} / ${item.steps.length} cleared`}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="learning-path-journey">
          <header className="learning-path-hero" data-path={path.slug}>
            <h1>{path.title}</h1>
            <p>{path.description}</p>
            <div className="learning-path-hero-links">
              <Link className="learning-path-jump" href={GET_READY_HREF}>
                Get Ready to Play
              </Link>
              {preparation && (
                <a className="learning-path-jump" href="#before-you-begin">
                  Before You Begin
                </a>
              )}
            </div>
          </header>
          <section aria-labelledby="guided-route-title">
            <div className="learning-path-heading">
              <div>
                <h2 id="guided-route-title">Your route</h2>
                <p>
                  Work through these {path.steps.length} Objectives. A cleared Result marks that
                  stop complete.
                </p>
                {suggestedStep ? (
                  <a className="learning-path-jump" href={`#${suggestedStep.slug}`}>
                    {progress?.[suggestedStep.slug]?.cleared
                      ? "Revisit"
                      : progress?.[suggestedStep.slug]
                        ? "Continue with"
                        : "Try"}{" "}
                    “{suggestedStep.title}”
                  </a>
                ) : (
                  <Link className="learning-path-jump" href="/training">
                    Continue in Training
                  </Link>
                )}
              </div>
              {cleared !== undefined ? (
                <div className="learning-path-progress" role="status">
                  <strong>
                    {cleared === path.steps.length ? "Path complete" : "Path progress"}
                  </strong>
                  <span>
                    {cleared} of {path.steps.length} Objectives cleared
                  </span>
                  <progress
                    value={cleared}
                    max={path.steps.length}
                    aria-label="Objectives cleared"
                  />
                </div>
              ) : null}
            </div>
            {state.kind === "loading" ? (
              <p className="learning-path-notice" role="status">
                Loading your path progress…
              </p>
            ) : null}
            {state.kind === "visitor" || state.kind === "setup" ? (
              <Link
                className="learning-path-jump"
                href={`/profile?account=signin&next=${encodeURIComponent(learningPathHref(path.slug))}`}
              >
                Sign in to an existing Player
              </Link>
            ) : null}
            {state.kind === "error" ? (
              <div className="learning-path-notice" role="alert">
                <p>Your path progress could not load.</p>
                <button type="button" onClick={retry} className="sa-button sa-button--secondary">
                  Retry
                </button>
              </div>
            ) : null}
            <MapSteps
              path={path}
              key={state.kind === "player" ? state.value.playerId : state.kind}
              state={state}
              skills={skills}
              nextStep={nextStep?.slug}
            />
            <nav className="learning-path-index" aria-label="Skills on this path">
              <details open>
                <summary>Skills on this path</summary>
                <ul>
                  {Object.entries(skills).map(([slug, skill]) => (
                    <li key={slug}>
                      <Link href={skill.href} aria-label={`${skill.name} reference`}>
                        {skill.name}
                      </Link>
                      <span>
                        {path.steps.map((step, index) =>
                          step.primarySkill === slug ? (
                            <a
                              key={step.slug}
                              href={`#${step.slug}`}
                              aria-label={`Objective ${index + 1}, ${step.title}`}
                            >
                              Objective {index + 1}
                            </a>
                          ) : null,
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            </nav>
          </section>
        </div>
        <aside className="learning-path-support sa-panel" aria-labelledby="path-support-title">
          <h2 id="path-support-title">Learning Support</h2>
          {supportStep && <p>{supportStep.title}</p>}
          <LearningSupportContent
            path={path}
            step={supportStep}
            evidence={state.kind === "player" ? state.value.evidence : undefined}
            preparationAnchor="before-you-begin"
          />
        </aside>
      </div>
      <aside className="learning-path-elsewhere" aria-label="Other ways to practice">
        <div>
          <h2>Melody references</h2>
          <p>
            Hear Frère Jacques on one string, then try a different ending in Workshop or in the
            starter Workbook.
          </p>
          <Link href="/learn/first-notes">Try the first lesson</Link>
          <Link href="/workbooks/frere-jacques/listen">Open the starter Workbook</Link>
          <Link href="/workshop">Open Workshop</Link>
        </div>
        <div>
          <h2>Explore freely</h2>
          <p>Use Training to find practice guided by your goals and recorded Skill evidence.</p>
          <Link href="/training">Open Training</Link>
          <Link href="/skills">View your Skills</Link>
          <Link href="/generate">Open Quest Generator</Link>
        </div>
      </aside>
    </div>
  );
}
