"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { learningPreferenceText, type LearningFocus } from "@/lib/onboarding/learning-preferences";
import { LearningPreferenceFields } from "./learning-preference-fields";

import { completeOnboarding, type OnboardingRpcClient } from "@/lib/onboarding/completion";
import { safeOnboardingReturnPath } from "@/lib/onboarding/return-path";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

import { AccountRecoveryPanel } from "./account-recovery-panel";

type Tuning = { id: string; display_name: string; slug: string };
type Profile = {
  onboarding_status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETE";
  calibration_status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETE" | "SKIPPED";
};

// PLY-002 is the typed database authority. Generated project types are intentionally
// deferred; this narrow adapter keeps ONB-001 limited to explicitly editable tables.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = () => createBrowserSupabaseClient() as any;

export function OnboardingFlow({
  next,
  learningFirst = false,
}: {
  next?: string;
  learningFirst?: boolean;
}) {
  const router = useRouter();
  const saving = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [focus, setFocus] = useState<LearningFocus | null>(null);
  const [interest, setInterest] = useState("");
  const returnPath = safeOnboardingReturnPath(next);
  const continueLabel =
    returnPath === "/generate"
      ? "Continue to Generate"
      : returnPath !== "/"
        ? "Continue"
        : learningFirst
          ? "Go to your dashboard"
          : "Continue as guest";
  const [ready, setReady] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [complete, setComplete] = useState(false);
  const [message, setMessage] = useState("");
  const [tunings, setTunings] = useState<Tuning[]>([]);
  const [experience, setExperience] = useState("UNSPECIFIED");
  const [minutes, setMinutes] = useState("20");
  const [challenge, setChallenge] = useState("BALANCED");
  const [tuningId, setTuningId] = useState("");
  const [goal, setGoal] = useState("");
  const [calibration, setCalibration] = useState<"SKIPPED" | "IN_PROGRESS">("SKIPPED");

  useEffect(() => {
    let active = true;
    const load = async () => {
      setMessage("");
      try {
        const supabase = db();
        const identity = await supabase.auth.getUser();
        if (identity.error && identity.error.name !== "AuthSessionMissingError")
          throw new Error("Identity unavailable");
        let { data } = identity;
        if (!data.user) {
          const anonymous = await supabase.auth.signInAnonymously();
          data = { user: anonymous.data.user };
        }
        if (!data.user) throw new Error("Guest identity unavailable");

        const [profileResult, tuningResult] = await Promise.all([
          supabase
            .from("player_profiles")
            .select(
              "onboarding_status, calibration_status, experience_background, typical_session_minutes, challenge_preference",
            )
            .eq("player_id", data.user.id)
            .single(),
          supabase
            .from("taxonomy_entities")
            .select("id, display_name, slug")
            .eq("kind", "CONTEXT")
            .eq("lifecycle", "ACTIVE")
            .eq("metadata->>context_family", "TUNING")
            .order("display_name"),
        ]);
        const profile = profileResult.data as
          (Profile & Record<string, string | number | null>) | null;
        if (profileResult.error || !profile) throw new Error("Player profile unavailable");
        const rows = (tuningResult.data ?? []) as Tuning[];
        if (!active) return;
        if (profile.onboarding_status === "COMPLETE") {
          setComplete(true);
        } else {
          if (tuningResult.error || !rows.length) throw new Error("Tuning options unavailable");
          const update = await supabase
            .from("player_profiles")
            .update({ onboarding_status: "IN_PROGRESS" })
            .eq("player_id", data.user.id)
            .neq("onboarding_status", "COMPLETE");
          if (update.error) throw new Error("Player setup unavailable");
          setExperience(String(profile?.experience_background ?? "UNSPECIFIED"));
          setMinutes(String(profile?.typical_session_minutes ?? 20));
          setChallenge(String(profile?.challenge_preference ?? "BALANCED"));
        }
        if (!active) return;
        setTunings(rows);
        setTuningId(rows.find((row) => row.slug === "standard_tuning")?.id ?? rows[0]?.id ?? "");
        setReady(true);
      } catch {
        if (active) setMessage("We could not create a private Player session. Please try again.");
      }
    };
    const timer = window.setTimeout(() => void load(), 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [loadAttempt]);

  const finish = async (skip = false) => {
    if (saving.current) return;
    if (!tuningId) return setMessage("Choose a preferred tuning before continuing.");
    saving.current = true;
    setSubmitting(true);
    setMessage("Saving your Player setup…");
    try {
      const result = await completeOnboarding(db() as OnboardingRpcClient, {
        experienceBackground: skip ? "UNSPECIFIED" : experience,
        typicalSessionMinutes: Number(minutes) || null,
        challengePreference: challenge,
        calibrationStatus: calibration,
        tuningContextId: tuningId,
        goal: learningFirst
          ? learningPreferenceText(skip ? "quests" : focus, skip ? "" : interest)
          : goal,
      });
      if (!result.complete) return setMessage(result.error);
      setMessage("");
      setComplete(true);
      if (skip) router.replace(returnPath === "/" ? "/generate" : returnPath);
    } catch {
      setMessage("Player setup could not be saved. Please retry.");
    } finally {
      saving.current = false;
      setSubmitting(false);
    }
  };

  if (!ready)
    return (
      <section className="onboarding onboarding__loading" aria-label="Player setup status">
        <p role={message ? "alert" : "status"}>
          {message || "Preparing your private Player setup…"}
        </p>
        {message ? (
          <button
            className="action-button action-button--secondary"
            type="button"
            onClick={() => setLoadAttempt((attempt) => attempt + 1)}
          >
            Retry Player setup
          </button>
        ) : null}
      </section>
    );
  if (complete) {
    return (
      <section className="onboarding">
        <span className="panel__label">PLAYER READY</span>
        <h1>Welcome to Sound Uncharted.</h1>
        {learningFirst ? (
          <>
            <p>Your starting point is saved. You can change it any time in Profile.</p>
            <Link className="action-button action-button--primary" href={returnPath}>
              {continueLabel}
            </Link>
            <AccountRecoveryPanel onboarding confirmationNext={returnPath} offerContinue={false} />
          </>
        ) : (
          <>
            <p>
              Your preferences are saved. Skills remain UNRATED until future practice evidence or an
              honest diagnostic can assess them.
            </p>
            <AccountRecoveryPanel
              onboarding
              continueHref={returnPath}
              continueLabel={continueLabel}
            />
          </>
        )}
      </section>
    );
  }
  const practiceFields = (
    <>
      <label>
        Typical session length (minutes)
        <input
          min="1"
          max="1440"
          type="number"
          value={minutes}
          onChange={(event) => setMinutes(event.target.value)}
        />
      </label>
      <label>
        Challenge preference
        <select value={challenge} onChange={(event) => setChallenge(event.target.value)}>
          <option value="RELAXED">Relaxed</option>
          <option value="BALANCED">Balanced</option>
          <option value="CHALLENGE">Challenge me</option>
          <option value="PUSH_ME">Push me</option>
        </select>
      </label>
      <label>
        Preferred tuning
        <select value={tuningId} onChange={(event) => setTuningId(event.target.value)}>
          {tunings.map((tuning) => (
            <option key={tuning.id} value={tuning.id}>
              {tuning.display_name}
            </option>
          ))}
        </select>
      </label>
    </>
  );
  if (learningFirst)
    return (
      <section className="onboarding onboarding--learning">
        <h1>Set your starting point.</h1>
        <p>
          Your answers help choose what appears first on your dashboard. You can change them in
          Profile.
        </p>
        <div className="onboarding__grid">
          <LearningPreferenceFields
            experience={experience}
            onExperience={setExperience}
            focus={focus}
            onFocus={setFocus}
            interest={interest}
            onInterest={setInterest}
          />
        </div>
        <details className="onboarding-practice-options">
          <summary>Practice settings</summary>
          <div className="onboarding__grid">{practiceFields}</div>
        </details>
        <div className="hero__actions">
          <button
            className="action-button action-button--primary"
            disabled={submitting}
            onClick={() => void finish()}
            type="button"
          >
            Save and continue
          </button>
          <button
            className="action-button action-button--secondary"
            disabled={submitting}
            onClick={() => void finish(true)}
            type="button"
          >
            Skip setup and play
          </button>
        </div>
        {message && <p role="status">{message}</p>}
      </section>
    );
  return (
    <section className="onboarding">
      <span className="panel__label">FIRST-RUN SETUP</span>
      <h1>Set your starting point.</h1>
      <p>
        These choices personalize future practice. They do not rate your ability or award progress.
      </p>
      <div className="onboarding__grid">
        <label>
          Experience background
          <select value={experience} onChange={(event) => setExperience(event.target.value)}>
            <option value="UNSPECIFIED">Prefer not to say</option>
            <option value="NEW_TO_GUITAR">New to guitar</option>
            <option value="SOME_EXPERIENCE">Some experience</option>
            <option value="EXPERIENCED">Experienced</option>
          </select>
        </label>
        {practiceFields}
        <label className="onboarding__wide">
          A practice goal (optional)
          <input
            value={goal}
            onChange={(event) => setGoal(event.target.value)}
            placeholder="For example: play more confidently with a metronome"
          />
        </label>
      </div>
      <fieldset>
        <legend>Calibration</legend>
        <p>
          Diagnostics arrive with the future Quest and evidence systems. You can choose a future
          calibration path without inventing a rating now.
        </p>
        <label>
          <input
            checked={calibration === "SKIPPED"}
            name="calibration"
            onChange={() => setCalibration("SKIPPED")}
            type="radio"
          />{" "}
          Skip for now — keep every Skill UNRATED
        </label>
        <label>
          <input
            checked={calibration === "IN_PROGRESS"}
            name="calibration"
            onChange={() => setCalibration("IN_PROGRESS")}
            type="radio"
          />{" "}
          Set up calibration for later
        </label>
      </fieldset>
      <div className="hero__actions">
        <button
          className="action-button action-button--primary"
          onClick={() => void finish()}
          disabled={submitting}
          type="button"
        >
          Save and continue
        </button>
        <Link className="action-button action-button--secondary" href="/">
          Back
        </Link>
      </div>
      {message && <p role="status">{message}</p>}
    </section>
  );
}
