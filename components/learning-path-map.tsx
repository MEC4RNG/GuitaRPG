"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  FIRST_NOTES,
  LEARNING_PATHS,
  type LearningPath,
  type LearningPathStep,
} from "@/lib/learning-paths/catalog";
import { learningPathHref } from "@/lib/learning-paths/href";
import { summarizeLearningPathProgress } from "@/lib/learning-paths/progress";
import {
  openLearningPathStep,
  readLearningPathProgress,
  type LearningPathProgress,
} from "@/lib/learning-paths/repository";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { usePlayerProgression, type PlayerProgressionState } from "./use-player-progression";

type PathSkills = Record<string, { name: string; href: string }>;
type PathMapProgress = { playerId: string; steps: LearningPathProgress };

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
  const router = useRouter();
  const opening = useRef(false);
  const active = useRef(true);
  const [openingSlug, setOpeningSlug] = useState<string>();
  const [failedSlug, setFailedSlug] = useState<string>();

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  async function open(step: LearningPathStep) {
    if (state.kind !== "player" || opening.current) return;
    opening.current = true;
    setOpeningSlug(step.slug);
    setFailedSlug(undefined);
    try {
      const id = await openLearningPathStep(
        createBrowserSupabaseClient(),
        state.value.playerId,
        path,
        step,
      );
      if (active.current) router.push(`/quest/${id}`);
    } catch {
      if (!active.current) return;
      opening.current = false;
      setOpeningSlug(undefined);
      setFailedSlug(step.slug);
    }
  }

  return (
    <ol className="learning-path-steps" aria-label="Guided Quests">
      {path.steps.map((step, index) => {
        const progress = state.kind === "player" ? state.value.steps[step.slug] : undefined;
        const skill = skills[step.primarySkill];
        const atNext = step.slug === nextStep;
        let action = "Open Quest";
        if (progress?.cleared) action = "Revisit Quest";
        else if (progress) action = "Resume Quest";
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
                {state.kind === "player" ? (
                  <button
                    type="button"
                    className={`sa-button sa-button--${atNext ? "primary" : "secondary"}`}
                    aria-label={`${action}: ${step.title}`}
                    aria-busy={openingSlug === step.slug || undefined}
                    disabled={Boolean(openingSlug)}
                    onClick={() => void open(step)}
                  >
                    {openingSlug === step.slug ? "Opening Quest…" : action}
                  </button>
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
                {failedSlug === step.slug ? (
                  <p role="alert">This Quest could not open. Try opening it again.</p>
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
  const readMap = useCallback(
    async (client: ReturnType<typeof createBrowserSupabaseClient>, playerId: string) => ({
      playerId,
      steps: await readLearningPathProgress(client, playerId, path),
    }),
    [path],
  );
  const { state, retry } = usePlayerProgression(readMap);
  const progress = state.kind === "player" ? state.value.steps : undefined;
  const summary = progress && summarizeLearningPathProgress(path, progress);
  const cleared = summary?.completedStepSlugs.length;
  const firstNotes = path.slug === FIRST_NOTES.slug;
  const startedStep =
    path.slug === "triad-navigator" && progress
      ? path.steps.find((step) => progress[step.slug] && !progress[step.slug].cleared)
      : undefined;
  const nextStep = startedStep ?? path.steps.find((step) => step.slug === summary?.currentStepSlug);
  const suggestedStep =
    firstNotes && summary?.currentStepSlug === null ? undefined : (nextStep ?? path.steps[0]);
  return (
    <div className="studio-atlas learning-path-map">
      <nav className="learning-path-picker" aria-label="Choose a Learning Path">
        {LEARNING_PATHS.map((item) => (
          <Link
            key={item.slug}
            aria-current={item.slug === path.slug ? "page" : undefined}
            href={learningPathHref(item.slug)}
          >
            <strong>{item.title}</strong>
            <span>{item.steps.length} guided Quests</span>
          </Link>
        ))}
      </nav>
      <header className="learning-path-hero" data-path={path.slug}>
        <p className="sa-eyebrow">Learning Paths · Skill map</p>
        <h1>{path.title}</h1>
        <p>{path.description}</p>
      </header>
      <section aria-labelledby="guided-route-title">
        <div className="learning-path-heading">
          <div>
            <h2 id="guided-route-title">Your route</h2>
            <p>
              Try these {path.steps.length} Quests in order or start with any Skill. A cleared
              Result marks that stop complete.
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
              <strong>{cleared === path.steps.length ? "Path complete" : "Path progress"}</strong>
              <span>
                {cleared} of {path.steps.length} Quests cleared
              </span>
              <progress value={cleared} max={path.steps.length} aria-label="Quests cleared" />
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
        <div className="learning-path-columns">
          <nav className="learning-path-index" aria-labelledby="path-skill-index-title">
            <h3 id="path-skill-index-title">Skills on this path</h3>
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
                          aria-label={`Quest ${index + 1}, ${step.title}`}
                        >
                          Quest {index + 1}
                        </a>
                      ) : null,
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </nav>
          <MapSteps
            path={path}
            key={state.kind === "player" ? state.value.playerId : state.kind}
            state={state}
            skills={skills}
            nextStep={nextStep?.slug}
          />
        </div>
      </section>
      <aside className="learning-path-elsewhere" aria-label="Other ways to practice">
        <div>
          <h2>First Notes references</h2>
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
