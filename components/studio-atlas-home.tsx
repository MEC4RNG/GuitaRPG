"use client";

import { WorkbookCover } from "./workbook-cover";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import { GET_READY_HREF } from "@/lib/learning-paths/get-ready";
import { learningPathHref } from "@/lib/learning-paths/href";
import { readHomeOverview, type HomeOverview } from "@/lib/ux/home-overview";
import type { HomeLearningPath } from "@/lib/ux/home-learning-path";
import { hasStarterDashboard, homeLearningMode, learningDirection } from "@/lib/ux/learning-home";
import {
  isLearningPreference,
  learningFocusOptions,
  readLearningFocus,
  readLearningInterest,
} from "@/lib/onboarding/learning-preferences";
import type { ProfileSnapshot } from "@/lib/profile/repository";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { journeyStageContent } from "@/lib/quest/journey-presentation";
import {
  AtlasBrand,
  AtlasDomainIcon,
  AtlasStageArtwork,
  AtlasStageMarker,
  AtlasStatus,
  type AtlasDomain,
} from "./studio-atlas-primitives";

const workbookDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

const visitorFeatures: Array<{ title: string; text: string; domain: AtlasDomain }> = [
  {
    title: "Practice with purpose",
    text: "Generate focused guitar quests with musical goals, constraints and a clear challenge to work toward.",
    domain: "technique",
  },
  {
    title: "Explore music on your terms",
    text: "Investigate music theory, technique and musicianship through Map, Explore and Craft, then apply what you discover.",
    domain: "fretboard",
  },
  {
    title: "Build your musical journal",
    text: "Keep personal notes, tablature and chord diagrams together in your own Workbooks.",
    domain: "creativity_expression",
  },
  {
    title: "See your development",
    text: "Record practice and use evidence-informed training recommendations to choose what to work on next.",
    domain: "rhythm",
  },
  {
    title: "Discover the Codex",
    text: "Explore a library of musical skills, concepts and references whenever inspiration strikes.",
    domain: "harmony_theory",
  },
  {
    title: "Make practice your own",
    text: "Set your goals, tuning and challenge preferences so training reflects the music you want to play.",
    domain: "ear_musicianship",
  },
];

type PlayerOverview = Extract<HomeOverview, { kind: "player" }>;
type SessionLink = Pick<PlayerOverview["action"], "label" | "href">;

const independentDestinations = [
  { title: "Learning Paths", href: "/learn/paths" },
  { title: "Practice", href: "/training" },
  { title: "Skills", href: "/skills" },
  { title: "Codex", href: "/codex" },
  { title: "Workshop", href: "/workshop" },
  { title: "RPG Mode", href: "/quests" },
  { title: "Generate Quest", href: "/generate" },
] as const;

function VisitorHero() {
  return (
    <div className="sa-landing-hero">
      <picture className="sa-landing-art">
        <source
          media="(max-width: 40rem)"
          srcSet="/images/studio-atlas/landing/ridge-portrait.webp"
          width={540}
          height={959}
        />
        <source
          media="(max-width: 74.99rem)"
          srcSet="/images/studio-atlas/landing/ridge-medium.webp"
          width={1000}
          height={500}
        />
        <Image
          src="/images/studio-atlas/landing/ridge-wide.webp"
          width={1600}
          height={800}
          alt=""
          loading="eager"
          fetchPriority="high"
          unoptimized
        />
      </picture>
      <div className="sa-landing-title">
        <p className="sa-eyebrow">
          Learn guitar · <span>Play Quests</span>
        </p>
        <h1 id="sa-home-title">Make your next musical discovery.</h1>
      </div>
      <div className="sa-landing-details">
        <p>Play your first notes, develop a skill, or turn today’s practice into a Quest.</p>
        <div className="sa-actions">
          <Link className="sa-button sa-button--primary" href="/onboarding">
            Start playing
          </Link>
          <Link
            className="sa-button sa-button--quiet"
            href="/profile?account=signin"
            aria-label="Sign in to an existing Player"
          >
            <span>
              Sign in<span className="sa-landing-account-detail"> to an existing Player</span>
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}

function BeginnerHero({ session }: { session: SessionLink | null }) {
  return (
    <section className="sa-hero sa-home-hero--player" aria-labelledby="sa-beginner-title">
      <div className="sa-hero-copy">
        <h2 id="sa-beginner-title">Start with your guitar</h2>
        <p>Get comfortable, then use one string to play the opening of Frère Jacques.</p>
        <div className="sa-actions">
          <Link className="sa-button sa-button--primary" href={GET_READY_HREF}>
            Get Ready to Play
          </Link>
          <Link className="sa-button sa-button--secondary" href={learningPathHref("first-notes")}>
            Play Your First Melody
          </Link>
          <Link className="sa-button sa-button--quiet" href="/learn/paths">
            Skip beginner instruction
          </Link>
          {session ? (
            <Link className="sa-button sa-button--quiet" href={session.href}>
              {session.label}
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function LearningPathHero({
  path,
  session,
}: {
  path: HomeLearningPath;
  session: SessionLink | null;
}) {
  return (
    <section className="sa-hero sa-home-hero--player" aria-labelledby="sa-resume-path-title">
      <div className="sa-hero-copy">
        <p className="sa-eyebrow">Learning Path</p>
        <h2 id="sa-resume-path-title">{path.title}</h2>
        <p>
          {path.objective.opened ? "Current Objective" : "Next Objective"} · {path.objective.title}
        </p>
        <div className="sa-home-path-progress">
          <span>
            {path.completed} of {path.total} Objectives completed
          </span>
          <progress
            className="sa-home-progress"
            aria-label={path.title + " progress"}
            max={path.total}
            value={path.completed}
          />
        </div>
        <div className="sa-actions">
          <Link className="sa-button sa-button--primary" href={path.objective.href}>
            Continue Learning Path
          </Link>
          {session ? (
            <Link className="sa-button sa-button--secondary" href={session.href}>
              {session.label}
            </Link>
          ) : null}
          <Link className="sa-button sa-button--quiet" href={path.href}>
            View Learning Path
          </Link>
        </div>
        <div className="sa-home-path-activity">
          <h3>Recent learning activity</h3>
          <p>
            {path.recent.cleared ? "Completed " : "Opened "}
            <Link className="text-link" href={path.recent.href}>
              {path.recent.title}
            </Link>
            {path.recent.at ? (
              <time dateTime={path.recent.at}>
                {" · "}
                {workbookDate.format(new Date(path.recent.at))}
              </time>
            ) : null}
          </p>
        </div>
      </div>
    </section>
  );
}

function PlayerHero({ overview, beginner }: { overview: PlayerOverview; beginner: boolean }) {
  const session = overview.action.kind === "session" ? overview.action : null;
  if (overview.learningPath)
    return <LearningPathHero path={overview.learningPath} session={session} />;
  if (beginner) return <BeginnerHero session={session} />;

  const direction =
    overview.action.kind === "quick" && overview.preferences?.initialized
      ? learningDirection(overview.preferences)
      : null;
  const primary = direction ?? overview.action;
  return (
    <section className="sa-hero sa-home-hero--player">
      <div className="sa-hero-copy">
        <p className="sa-eyebrow">
          {overview.action.kind === "session"
            ? "Resume practice"
            : overview.action.kind === "quest"
              ? "Your Quest"
              : direction
                ? "Your starting point"
                : "Explore"}
        </p>
        <h2>{primary.title}</h2>
        {overview.action.kind === "quest" ? (
          <p className="sa-home-quest-detail">
            <span>{overview.action.detail}</span>
            <AtlasStageMarker stage={overview.action.stage} />
          </p>
        ) : (
          <p>{primary.detail}</p>
        )}
        <div className="sa-actions">
          <Link className="sa-button sa-button--primary" href={primary.href}>
            {primary.label}
          </Link>
          {overview.action.kind === "quest" ||
          (overview.action.kind === "quick" && primary.href !== "/generate") ? (
            <Link className="sa-button sa-button--secondary" href="/generate">
              Quick Quest
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function LearningPreferences({
  profile,
  showDirection,
}: {
  profile: ProfileSnapshot;
  showDirection: boolean;
}) {
  const focus = readLearningFocus(profile.goals);
  const selected = learningFocusOptions.find((option) => option.id === focus);
  const interest = readLearningInterest(profile.goals);
  const experience = (
    {
      NEW_TO_GUITAR: "New to guitar",
      SOME_EXPERIENCE: "Some playing experience",
      EXPERIENCED: "Experienced guitarist",
    } as Record<string, string>
  )[profile.experienceBackground];
  const direction = showDirection ? learningDirection(profile) : null;
  return (
    <section
      className="sa-panel sa-learning-preferences"
      aria-labelledby="sa-learning-preferences-title"
    >
      <div>
        <h2 id="sa-learning-preferences-title">Your learning preferences</h2>
        <p>
          {[experience, selected?.label].filter(Boolean).join(" · ") ||
            "Choose a focus whenever you’re ready."}
        </p>
        {interest ? <p>Music you’d like to play: {interest}</p> : null}
        {direction && direction.href !== "/profile#profile-learning-title" ? (
          <Link className="text-link" href={direction.href}>
            {direction.label}
          </Link>
        ) : null}
      </div>
      <Link className="sa-button sa-button--quiet" href="/profile#profile-learning-title">
        Edit learning preferences
      </Link>
    </section>
  );
}

export function StudioAtlasHome() {
  const [overview, setOverview] = useState<HomeOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const client = createBrowserSupabaseClient();
    let observedOwner: string | null | undefined;
    let observedAnonymous: boolean | undefined;
    let active = true;
    let generation = 0;
    const load = async () => {
      const request = ++generation;
      setOverview(null);
      setFailed(false);
      setExpanded(false);
      try {
        const result = await readHomeOverview(client);
        if (active && request === generation) setOverview(result);
      } catch {
        if (active && request === generation) setFailed(true);
      }
    };
    let timer = window.setTimeout(() => void load(), 0);
    const { data } = client.auth.onAuthStateChange((event, session) => {
      const owner = session?.user.id ?? null;
      const anonymous = session?.user.is_anonymous;
      if (event === "INITIAL_SESSION") {
        observedOwner = owner;
        observedAnonymous = anonymous;
        return;
      }
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      if (event !== "USER_UPDATED" && observedOwner === owner && observedAnonymous === anonymous)
        return;
      observedOwner = owner;
      observedAnonymous = anonymous;
      generation += 1;
      setOverview(null);
      setFailed(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void load(), 0);
    });
    return () => {
      active = false;
      window.clearTimeout(timer);
      data.subscription.unsubscribe();
    };
  }, [attempt]);

  const starter = overview?.kind === "player" && hasStarterDashboard(overview);
  const showModules = !starter || expanded;
  const learningMode = overview?.kind === "player" ? homeLearningMode(overview) : null;
  const goals =
    overview?.kind === "player"
      ? (overview.preferences?.goals.filter((goal) => !isLearningPreference(goal)) ?? [])
      : [];
  return (
    <section
      className={`studio-atlas sa-home${overview?.kind === "visitor" ? " sa-home--visitor" : ""}`}
      aria-labelledby="sa-home-title"
    >
      <header className="sa-header">
        <AtlasBrand />
        <Link className="sa-button sa-button--secondary" href="/profile">
          Player profile
        </Link>
      </header>
      {overview?.kind === "player" ? (
        <h1 className="sa-home-welcome" id="sa-home-title">
          {overview.name ? `Welcome, ${overview.name}` : "Your musical journey"}
        </h1>
      ) : overview?.kind !== "visitor" ? (
        <h1 id="sa-home-title">Your musical journey</h1>
      ) : null}
      {failed ? (
        <section className="sa-panel" role="alert">
          <h2>Your journey is unavailable</h2>
          <p>We could not verify your Player or current practice. Your saved work is unchanged.</p>
          <button
            className="sa-button sa-button--primary"
            type="button"
            onClick={() => setAttempt((value) => value + 1)}
          >
            Retry dashboard
          </button>
        </section>
      ) : !overview ? (
        <p role="status">Loading your musical journey…</p>
      ) : overview.kind === "visitor" ? (
        <VisitorHero />
      ) : overview.kind === "setup" ? (
        <section className="sa-hero">
          <div className="sa-hero-copy">
            <p className="sa-eyebrow">Welcome</p>
            <h2>Make this your learning space</h2>
            <p>
              Tell us how much you’ve played and what you’d like to try. Your Home will suggest a
              place to start.
            </p>
            <div className="sa-actions">
              <Link className="sa-button sa-button--primary" href="/onboarding">
                Continue setup
              </Link>
              <Link className="sa-button sa-button--secondary" href="/onboarding?next=/generate">
                Just play Quests
              </Link>
              <Link className="text-link" href="/profile?account=signin">
                Sign in to an existing Player
              </Link>
              <Link className="text-link" href={GET_READY_HREF}>
                Get Ready to Play
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <>
          <PlayerHero overview={overview} beginner={learningMode === "beginner"} />
          {learningMode === "independent" ? (
            <nav className="sa-actions sa-home-tool-links" aria-label="Learning and RPG tools">
              {independentDestinations.map(({ title, href }) => (
                <Link key={href} className="sa-button sa-button--secondary" href={href}>
                  {title}
                </Link>
              ))}
            </nav>
          ) : null}
          {overview.preferences?.initialized ? (
            <LearningPreferences
              profile={overview.preferences}
              showDirection={
                learningMode === "independent" &&
                overview.action.kind !== "quick" &&
                readLearningFocus(overview.preferences.goals) !== "quests"
              }
            />
          ) : null}
          {overview.anonymous ? (
            <div className="sa-panel sa-home-guest">
              <p>
                You are practicing as a guest. Your starting point is saved for this guest. Confirm
                an email to keep access on another device.
              </p>
              <div className="sa-actions">
                <Link className="sa-button sa-button--secondary" href="/profile?account=protect">
                  Protect your progress
                </Link>
                <Link className="sa-button sa-button--secondary" href="/profile?account=signin">
                  Sign in to an existing Player
                </Link>
              </div>
            </div>
          ) : null}
          {starter ? (
            <button
              type="button"
              className="sa-button sa-button--secondary sa-dashboard-toggle"
              aria-expanded={expanded}
              onClick={() => setExpanded((value) => !value)}
            >
              {expanded ? "Hide full dashboard" : "Show full dashboard"}
            </button>
          ) : null}
          {showModules ? (
            <>
              <div className="sa-component-grid">
                <section className="sa-panel" aria-labelledby="sa-home-training">
                  <p className="sa-eyebrow">Next practice</p>
                  <h2 id="sa-home-training">Today&apos;s training</h2>
                  {overview.training?.uniqueTop ? (
                    <>
                      <h3>{overview.training.uniqueTop.skill}</h3>
                      <p>{overview.training.uniqueTop.intentLabel}</p>
                      <p>{overview.training.uniqueTop.reasons[0]}</p>
                    </>
                  ) : overview.training?.isTopTie ? (
                    <p>Several targets have equal priority. Choose a focus in Training.</p>
                  ) : overview.training ? (
                    <p>No supported recommendation is available yet.</p>
                  ) : (
                    <p>Training recommendations are unavailable.</p>
                  )}
                  <p>
                    Based on stored evidence. Open Training to refresh readiness and select a
                    target.
                  </p>
                  <Link className="sa-button sa-button--secondary" href="/training">
                    Open Training
                  </Link>
                </section>
                <section className="sa-panel" aria-labelledby="sa-home-development">
                  <p className="sa-eyebrow">Recorded development</p>
                  <h2 id="sa-home-development">Your progress</h2>
                  {overview.progress ? (
                    <>
                      <h3>Character Level {overview.progress.progress.level}</h3>
                      <p>{overview.progress.progress.practiceXp.toLocaleString()} practice XP</p>
                      <progress
                        className="sa-home-progress"
                        aria-label="Practice XP toward next Character Level"
                        max={100}
                        value={overview.progress.progress.progressPercent}
                      />
                      <p>
                        {overview.progress.progress.xpIntoLevel.toLocaleString()} /{" "}
                        {overview.progress.progress.xpForNextLevel.toLocaleString()} XP toward next
                        level.
                      </p>
                    </>
                  ) : (
                    <p>Practice XP is unavailable.</p>
                  )}
                  {overview.training?.uniqueTop ? (
                    <>
                      <p>Training focus: {overview.training.uniqueTop.skill}</p>
                      <AtlasStatus
                        kind={
                          overview.training.uniqueTop.source.candidate.skill.assessment_status ===
                          "ESTIMATED"
                            ? "estimated"
                            : overview.training.uniqueTop.source.candidate.skill
                                  .assessment_status === "ESTABLISHED"
                              ? "information"
                              : "unknown"
                        }
                      >
                        {overview.training.uniqueTop.source.candidate.skill.assessment_status}
                        {overview.training.uniqueTop.source.candidate.skill.visible_level
                          ? ` · Level ${overview.training.uniqueTop.source.candidate.skill.visible_level}`
                          : ""}
                      </AtlasStatus>
                    </>
                  ) : null}
                  <p>Practice XP reflects effort, not overall musical ability.</p>
                  <Link className="sa-button sa-button--secondary" href="/character">
                    View development
                  </Link>
                </section>
              </div>
              <section
                className="sa-panel sa-home-workbook-panel"
                aria-labelledby="sa-home-workbooks"
              >
                <div className="sa-home-workbook-header">
                  <h2 id="sa-home-workbooks">Recent Workbooks</h2>
                  <Link className="sa-button sa-button--secondary" href="/workbooks">
                    Open Workbooks
                  </Link>
                </div>
                {overview.workbooks === null ? (
                  <p>Workbook metadata is unavailable.</p>
                ) : overview.workbooks.length === 0 ? (
                  <p>
                    Your musical journal starts here. Capture an idea or save something you learn.
                  </p>
                ) : (
                  <ul className="sa-home-workbook-shelf">
                    {overview.workbooks.map((book) => (
                      <li key={book.id}>
                        <Link
                          className="sa-home-workbook-link"
                          href={`/workbooks?workbook=${book.id}`}
                        >
                          <WorkbookCover id={book.id} kind={book.kind} />
                          <span className="sa-home-workbook-caption">
                            <strong>{book.title}</strong>
                            <time dateTime={book.updated_at}>
                              Updated {workbookDate.format(new Date(book.updated_at))}
                            </time>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          ) : null}
        </>
      )}
      {overview?.kind === "visitor" ? (
        <section aria-labelledby="sa-visitor-features">
          <div className="sa-section-title">
            <h2 id="sa-visitor-features">Make every practice count</h2>
          </div>
          <div className="sa-home-module-grid">
            {visitorFeatures.map((feature) => (
              <article
                className="sa-panel sa-visitor-feature"
                data-domain={feature.domain}
                key={feature.title}
              >
                <span className="sa-domain-icon" aria-hidden="true">
                  <AtlasDomainIcon domain={feature.domain} />
                </span>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </article>
            ))}
          </div>
          <div className="sa-actions sa-visitor-cta">
            <Link className="sa-button sa-button--primary" href="/onboarding">
              Create your Player
            </Link>
            <Link className="sa-button sa-button--secondary" href="/profile?account=signin">
              Sign in to an existing Player
            </Link>
            <Link className="sa-button sa-button--quiet" href={GET_READY_HREF}>
              Get Ready to Play
            </Link>
          </div>
        </section>
      ) : overview?.kind === "player" && showModules ? (
        <>
          <section className="sa-panel sa-home-quest-panel" aria-labelledby="sa-home-quests">
            <div className="sa-home-quest-header">
              <h2 id="sa-home-quests">Recent Quests</h2>
              <Link className="sa-button sa-button--secondary" href="/quests">
                Open Quest library
              </Link>
            </div>
            {overview.recentQuests === null ? (
              <p>Recent Quests are unavailable.</p>
            ) : overview.recentQuests.length === 0 ? (
              <p>Your discoveries will appear here after you save or start a Quest.</p>
            ) : (
              <ul className="sa-home-quests">
                {overview.recentQuests.map((quest) => (
                  <li key={quest.id}>
                    <Link
                      className="sa-home-quest-card"
                      data-stage={journeyStageContent[quest.stage].label}
                      href={`/quest/${quest.id}`}
                    >
                      <span className="sa-home-quest-banner">
                        <AtlasStageArtwork stage={quest.stage} placement="card" />
                        <AtlasStageMarker stage={quest.stage} />
                      </span>
                      <span className="sa-home-quest-caption">
                        <strong>{quest.title}</strong>
                        <span className="sa-home-quest-skill">{quest.skill}</span>
                        <span className="sa-home-quest-status">{quest.status}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <div className="sa-home-module-grid">
            <section className="sa-panel sa-boredom-buster" aria-labelledby="sa-boredom">
              <picture className="sa-daily-quest-art">
                <source
                  type="image/webp"
                  srcSet="/images/studio-atlas/dashboard/daily-waypoint-480.webp 480w, /images/studio-atlas/dashboard/daily-waypoint-960.webp 960w"
                  sizes="auto, (max-width: 48rem) 100vw, 42vw"
                />
                <Image
                  src="/images/studio-atlas/dashboard/daily-waypoint-480.webp"
                  width={480}
                  height={270}
                  alt=""
                  loading="lazy"
                  unoptimized
                />
              </picture>
              <div className="sa-daily-quest-heading">
                <p className="sa-eyebrow">Daily challenge</p>
                <h2 id="sa-boredom">Boredom Buster</h2>
              </div>
              <div className="sa-daily-quest-details">
                <p>
                  Practice one Skill in about 10 minutes. The challenge refreshes at midnight UTC.
                </p>
                {overview.action.kind === "session" ? (
                  <p>Finish or resume your current Session first.</p>
                ) : (
                  <Link className="sa-button sa-button--primary" href="/generate?daily=1">
                    Explore today&apos;s challenge
                  </Link>
                )}
              </div>
            </section>
            <section className="sa-panel" aria-labelledby="sa-codex-discovery">
              <p className="sa-eyebrow">
                Codex discovery · {overview.codex.kind === "SKILL" ? "Skill" : "Concept"}
              </p>
              <h2 id="sa-codex-discovery">{overview.codex.name}</h2>
              <p>{overview.codex.definition}</p>
              <Link className="sa-button sa-button--secondary" href={overview.codex.href}>
                Read Codex entry
              </Link>
            </section>
            <section className="sa-panel" aria-labelledby="sa-practice-setup">
              <p className="sa-eyebrow">Make it yours</p>
              <h2 id="sa-practice-setup">Practice setup</h2>
              {overview.preferences ? (
                <dl className="sa-home-details">
                  <div>
                    <dt>Typical session</dt>
                    <dd>
                      {overview.preferences.typicalSessionMinutes === null
                        ? "Not set"
                        : `${overview.preferences.typicalSessionMinutes} min`}
                    </dd>
                  </div>
                  <div>
                    <dt>Challenge</dt>
                    <dd>
                      {overview.preferences.challengePreference.replaceAll("_", " ").toLowerCase()}
                    </dd>
                  </div>
                  <div>
                    <dt>Default tuning</dt>
                    <dd>
                      {overview.preferences.tunings.find(
                        (tuning) => tuning.id === overview.preferences?.defaultTuningContextId,
                      )?.name ?? "Not set"}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p>Practice preferences are unavailable.</p>
              )}
              <p>Custom warm-up routines are planned.</p>
              <Link
                className="sa-button sa-button--secondary"
                href="/profile#profile-preferences-title"
              >
                Edit practice preferences
              </Link>
            </section>
            <section className="sa-panel" aria-labelledby="sa-learning-path">
              <p className="sa-eyebrow">Your direction</p>
              <h2 id="sa-learning-path">Learning path</h2>
              {overview.preferences === null ? (
                <p>Your goals are unavailable.</p>
              ) : goals.length === 0 ? (
                <p>Choose Skills or musical domains to shape your personal learning direction.</p>
              ) : (
                <ul className="sa-home-goals">
                  {goals.slice(0, 4).map((goal, index) => (
                    <li key={goal.id ?? index}>
                      {goal.kind === "OBJECTIVE"
                        ? goal.objective
                        : ((goal.kind === "SKILL"
                            ? overview.preferences?.skills
                            : overview.preferences?.domains
                          )?.find((entity) => entity.id === goal.targetId)?.name ??
                          "Goal reference unavailable")}
                    </li>
                  ))}
                </ul>
              )}
              <p>
                {overview.training?.uniqueTop
                  ? `Current training focus: ${overview.training.uniqueTop.skill}`
                  : "Explore the Skills library to review your recorded development."}
              </p>
              <div className="sa-actions">
                <Link className="sa-button sa-button--secondary" href="/learn/paths">
                  Open the skill map
                </Link>
                <Link className="sa-button sa-button--quiet" href="/skills">
                  Explore your Skills
                </Link>
                <Link className="sa-button sa-button--quiet" href="/profile#profile-goals-title">
                  Set goals
                </Link>
              </div>
            </section>
          </div>
        </>
      ) : null}
    </section>
  );
}
