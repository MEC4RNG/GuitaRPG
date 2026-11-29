"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { PageHeader } from "./page-header";
import { LearningPreferenceFields } from "./learning-preference-fields";
import {
  isLearningPreference,
  readLearningFocus,
  readLearningInterest,
  withLearningPreference,
  type LearningFocus,
} from "@/lib/onboarding/learning-preferences";
import {
  readProfileSnapshot,
  saveProfileSnapshot,
  type ProfileClient,
  type ProfileGoal,
  type ProfileGoalKind,
  type ProfileSnapshot,
} from "@/lib/profile/repository";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { safeErrorMessage } from "@/lib/ux/safe-error";

import { AccountRecoveryPanel } from "./account-recovery-panel";

const profileClient = () => {
  const client = createBrowserSupabaseClient();
  return {
    auth: {
      getUser: async () => {
        const response = await fetch("/auth/identity", {
          cache: "no-store",
          credentials: "include",
        });
        if (!response.ok) return { data: { user: null } };
        const identity = (await response.json()) as { user: { id: string } | null };
        return { data: { user: identity.user } };
      },
    },
    from: client.from.bind(client),
    rpc: client.rpc.bind(client),
  } as unknown as ProfileClient;
};
const newGoal = (): ProfileGoal => ({ id: null, kind: "SKILL", targetId: null, objective: "" });

export function ProfileSurface({ learningFirst = false }: { learningFirst?: boolean }) {
  const [focus, setFocus] = useState<LearningFocus | null>(null);
  const [interest, setInterest] = useState("");
  const confirmationNext = learningFirst ? "/" : "/profile";
  const [profile, setProfile] = useState<ProfileSnapshot | null>(null);
  const [pending, setPending] = useState<"LOADING" | "SAVING" | null>("LOADING");
  const [message, setMessage] = useState("");
  const [saveLocation, setSaveLocation] = useState<"profile" | "learning">("profile");
  const [error, setError] = useState("");

  const showSnapshot = useCallback((next: ProfileSnapshot) => {
    setProfile(next);
    setFocus(readLearningFocus(next.goals));
    setInterest(readLearningInterest(next.goals) ?? "");
  }, []);

  const load = useCallback(async () => {
    setPending("LOADING");
    setError("");
    try {
      showSnapshot(await readProfileSnapshot(profileClient()));
    } catch {
      setError(safeErrorMessage("PROFILE_READ"));
    } finally {
      setPending(null);
    }
  }, [showSnapshot]);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(initialLoad);
  }, [load]);

  function update(values: Partial<ProfileSnapshot>) {
    setProfile((current) => (current ? { ...current, ...values } : current));
    setMessage("");
  }

  function updateGoal(index: number, values: Partial<ProfileGoal>) {
    if (!profile) return;
    const goals = profile.goals.map((goal, current) =>
      current === index ? { ...goal, ...values } : goal,
    );
    update({ goals });
  }

  async function save(location: "profile" | "learning" = "profile") {
    if (!profile || pending) return;
    setSaveLocation(location);
    setPending("SAVING");
    setError("");
    setMessage("");
    try {
      await saveProfileSnapshot(
        profileClient(),
        learningFirst
          ? { ...profile, goals: withLearningPreference(profile.goals, focus, interest) }
          : profile,
      );
      showSnapshot(await readProfileSnapshot(profileClient()));
      setMessage(
        learningFirst
          ? "Saved. Your dashboard will use these preferences."
          : "Profile saved. Future Training reads will use these preferences.",
      );
    } catch {
      setError(safeErrorMessage("PROFILE_SAVE"));
    } finally {
      setPending(null);
    }
  }

  if (pending === "LOADING" && !profile)
    return (
      <p className="session-notice" role="status">
        Loading your Player Profile…
      </p>
    );
  if (!profile)
    return (
      <div className="session-notice" role="alert">
        <p>{error || "Profile is unavailable."}</p>
        <button
          className="action-button action-button--secondary"
          type="button"
          onClick={() => void load()}
        >
          Retry Profile
        </button>
      </div>
    );
  if (!profile.authenticated || !profile.initialized)
    return (
      <div className="profile-stack">
        <PageHeader
          eyebrow="SYSTEM · PROFILE"
          title="Access your Player."
          description="Sign in to an existing protected Player or start a new guest Player."
        />
        <AccountRecoveryPanel confirmationNext={confirmationNext} />
      </div>
    );
  if (profile.onboardingStatus !== "COMPLETE")
    return (
      <div className="profile-stack">
        <section className="panel profile-setup">
          <PageHeader
            eyebrow="SYSTEM · PROFILE"
            title="Finish Player setup."
            description="Complete first-run setup before editing your ongoing practice preferences."
          />
          <Link className="action-button action-button--primary" href="/onboarding">
            Continue setup
          </Link>
        </section>
        <AccountRecoveryPanel confirmationNext={confirmationNext} />
      </div>
    );

  return (
    <div className="profile-stack">
      <PageHeader
        eyebrow="SYSTEM · PROFILE"
        title="Your practice preferences."
        description="Review the Player-owned inputs that shape future Training without changing earned progression."
      />

      {learningFirst ? (
        <section className="panel profile-form" aria-labelledby="profile-learning-title">
          <div>
            <h2 id="profile-learning-title">Your starting point</h2>
            <p>Choose what you want to see first on your dashboard.</p>
          </div>
          <LearningPreferenceFields
            experience={profile.experienceBackground}
            onExperience={(experienceBackground) => update({ experienceBackground })}
            focus={focus}
            onFocus={(next) => {
              setFocus(next);
              setMessage("");
            }}
            interest={interest}
            onInterest={(next) => {
              setInterest(next);
              setMessage("");
            }}
          />
          <button
            className="action-button action-button--primary"
            disabled={pending !== null}
            onClick={() => void save("learning")}
            type="button"
          >
            Save preferences
          </button>
          {message && saveLocation === "learning" ? <p role="status">{message}</p> : null}
          {error && saveLocation === "learning" ? <p role="alert">{error}</p> : null}
        </section>
      ) : null}

      <AccountRecoveryPanel confirmationNext={confirmationNext} />

      <section className="panel profile-form" aria-labelledby="profile-preferences-title">
        <div>
          <p className="eyebrow">PRACTICE PREFERENCES</p>
          <h2 id="profile-preferences-title">How you want to practice</h2>
        </div>
        <label>
          Display name (optional)
          <input
            value={profile.displayName}
            onChange={(event) => update({ displayName: event.target.value })}
          />
        </label>
        {!learningFirst ? (
          <label>
            Experience background
            <select
              value={profile.experienceBackground}
              onChange={(event) => update({ experienceBackground: event.target.value })}
            >
              <option value="UNSPECIFIED">Prefer not to say</option>
              <option value="NEW_TO_GUITAR">New to guitar</option>
              <option value="SOME_EXPERIENCE">Some experience</option>
              <option value="EXPERIENCED">Experienced</option>
            </select>
            <small>
              Changing this does not award progress or directly change Skill proficiency.
            </small>
          </label>
        ) : null}
        <label>
          Typical session length (minutes)
          <input
            min="1"
            max="1440"
            type="number"
            value={profile.typicalSessionMinutes ?? ""}
            onChange={(event) =>
              update({
                typicalSessionMinutes: event.target.value ? Number(event.target.value) : null,
              })
            }
          />
          <small>
            Saved as your typical practice duration; automatic Training-duration adaptation is not
            yet applied.
          </small>
        </label>
        <label>
          Challenge preference
          <select
            value={profile.challengePreference}
            onChange={(event) => update({ challengePreference: event.target.value })}
          >
            <option value="RELAXED">Relaxed</option>
            <option value="BALANCED">Balanced</option>
            <option value="CHALLENGE">Challenge me</option>
            <option value="PUSH_ME">Push me</option>
          </select>
          <small>
            This shapes a concrete Training Quest after target selection; it does not change Skill
            ranking.
          </small>
        </label>
        <label>
          Default tuning
          <select
            value={profile.defaultTuningContextId ?? ""}
            onChange={(event) => update({ defaultTuningContextId: event.target.value || null })}
          >
            <option value="">No default tuning</option>
            {profile.tunings.map((tuning) => (
              <option key={tuning.id} value={tuning.id}>
                {tuning.name}
              </option>
            ))}
          </select>
          <small>This affects future Training Quests, never historical Quests or Sessions.</small>
        </label>
      </section>

      <section className="panel profile-goals" aria-labelledby="profile-goals-title">
        <div>
          <p className="eyebrow">PRACTICE GOALS</p>
          <h2 id="profile-goals-title">What matters to you</h2>
          <p>Structured Skill and Domain goals inform current Training signals.</p>
        </div>
        {profile.goals.map((goal, index) =>
          learningFirst && isLearningPreference(goal) ? null : (
            <fieldset className="profile-goal" key={goal.id ?? `new-${index}`}>
              <legend>Goal {index + 1}</legend>
              <label>
                Goal type
                <select
                  value={goal.kind}
                  onChange={(event) =>
                    updateGoal(index, {
                      kind: event.target.value as ProfileGoalKind,
                      targetId: null,
                      objective: "",
                    })
                  }
                >
                  <option value="SKILL">Skill</option>
                  <option value="DOMAIN">Domain</option>
                  <option value="OBJECTIVE">Practice note</option>
                </select>
              </label>
              {goal.kind === "OBJECTIVE" ? (
                <label>
                  Practice note
                  <input
                    value={goal.objective}
                    onChange={(event) => updateGoal(index, { objective: event.target.value })}
                  />
                  <small>
                    Practice notes are saved but do not affect Training priority until mapped to a
                    structured Skill or Domain.
                  </small>
                </label>
              ) : (
                <label>
                  {goal.kind === "SKILL" ? "Skill" : "Domain"}
                  <select
                    value={goal.targetId ?? ""}
                    onChange={(event) =>
                      updateGoal(index, { targetId: event.target.value || null })
                    }
                  >
                    <option value="">
                      Choose {goal.kind === "SKILL" ? "a Skill" : "a Domain"}
                    </option>
                    {(goal.kind === "SKILL" ? profile.skills : profile.domains).map((entity) => (
                      <option key={entity.id} value={entity.id}>
                        {entity.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button
                className="action-button action-button--secondary"
                type="button"
                onClick={() =>
                  update({ goals: profile.goals.filter((_, current) => current !== index) })
                }
              >
                Remove goal
              </button>
            </fieldset>
          ),
        )}
        <button
          className="action-button action-button--secondary"
          type="button"
          onClick={() => update({ goals: [...profile.goals, newGoal()] })}
        >
          Add goal
        </button>
      </section>

      <section className="panel profile-state" aria-labelledby="profile-state-title">
        <div>
          <p className="eyebrow">PLAYER STATE</p>
          <h2 id="profile-state-title">Progress remains evidence-derived</h2>
        </div>
        <p>
          Calibration: <strong>{profile.calibrationStatus.replaceAll("_", " ")}</strong>. Profile
          edits never grant XP, proficiency, confidence, readiness, Skill Levels, Attributes, or
          mastery.
        </p>
      </section>

      {saveLocation === "profile" && error ? (
        <p className="session-notice training-error" role="alert">
          {error}
        </p>
      ) : null}
      {saveLocation === "profile" && message ? (
        <p className="session-notice" role="status">
          {message}
        </p>
      ) : null}
      <button
        className="action-button action-button--primary profile-save"
        type="button"
        disabled={pending !== null}
        onClick={() => void save()}
      >
        {pending === "SAVING" ? "Saving Profile…" : "Save Profile"}
      </button>
    </div>
  );
}
