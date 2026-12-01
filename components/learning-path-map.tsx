"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { TRIAD_NAVIGATOR, type LearningPathStep } from "@/lib/learning-paths/catalog";
import { openLearningPathStep, readLearningPathProgress } from "@/lib/learning-paths/repository";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { usePlayerProgression, type PlayerProgressionState } from "./use-player-progression";

const path = TRIAD_NAVIGATOR;
type PathSkills = Record<string, { name: string; href: string }>;

async function readMap(client: ReturnType<typeof createBrowserSupabaseClient>, playerId: string) {
  return { playerId, steps: await readLearningPathProgress(client, playerId, path) };
}

function MapSteps({
  state,
  skills,
  nextStep,
}: {
  state: PlayerProgressionState<Awaited<ReturnType<typeof readMap>>>;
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
        const returnPath = `/learn/paths#${step.slug}`;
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
                    aria-label={`Set up a Player to play ${step.title}`}
                  >
                    Set up a Player to play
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

export function LearningPathMap({ skills }: { skills: PathSkills }) {
  const { state, retry } = usePlayerProgression(readMap);
  const progress = state.kind === "player" ? state.value.steps : undefined;
  const cleared = progress
    ? path.steps.filter((step) => progress[step.slug]?.cleared).length
    : undefined;
  const nextStep = progress
    ? (path.steps.find((step) => progress[step.slug] && !progress[step.slug].cleared) ??
      path.steps.find((step) => !progress[step.slug]?.cleared))
    : undefined;
  const suggestedStep = nextStep ?? path.steps[0];
  return (
    <div className="studio-atlas learning-path-map">
      <header className="learning-path-hero">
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
            <a className="learning-path-jump" href={`#${suggestedStep.slug}`}>
              {progress?.[suggestedStep.slug]?.cleared
                ? "Revisit"
                : progress?.[suggestedStep.slug]
                  ? "Continue with"
                  : "Try"}{" "}
              “{suggestedStep.title}”
            </a>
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
            key={state.kind === "player" ? state.value.playerId : state.kind}
            state={state}
            skills={skills}
            nextStep={nextStep?.slug}
          />
        </div>
      </section>
      <aside className="learning-path-elsewhere" aria-label="Other ways to practice">
        <div>
          <h2>First notes</h2>
          <p>
            New to the guitar? Play Frère Jacques on one string and follow the tune into its
            Workbook.
          </p>
          <Link href="/learn/first-notes">Try the first lesson</Link>
          <Link href="/workbooks/frere-jacques/listen">Open the starter Workbook</Link>
        </div>
        <div>
          <h2>Explore freely</h2>
          <p>Generate a stand-alone Quest or check your recorded Skill proficiency.</p>
          <Link href="/generate">Open Quest Generator</Link>
          <Link href="/skills">View your Skills</Link>
        </div>
      </aside>
    </div>
  );
}
