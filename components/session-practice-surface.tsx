"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import { GuidedQuestBrief } from "@/components/guided-quest-brief";
import { resolvePathQuest } from "@/lib/learning-paths/catalog";
import { CodexReferenceLink, CodexReferenceList } from "@/components/quest-codex-reference";
import { questCodexReferences } from "@/lib/quest/codex-references";
import { parseQuest, type Quest } from "@/lib/quest/runtime";
import { BrowserMetronome, canRunMetronome } from "@/lib/session/controls/metronome";
import { BPM_MAX, BPM_MIN, DEFAULT_BPM } from "@/lib/session/controls/runtime";
import {
  adjustPracticeSessionReps,
  endPracticeSession,
  pausePracticeSession,
  readSessionControls,
  resumePracticeSession,
  setPracticeSessionMetronomeBpm,
  type SessionControlClient,
  type SessionRpcClient,
} from "@/lib/session/repository";
import {
  deriveRecordedActiveSeconds,
  type PracticeSession,
  type PracticeSessionEvent,
} from "@/lib/session/runtime";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { safeErrorMessage } from "@/lib/ux/safe-error";

type QuestRow = { title: string; resolved_snapshot: unknown };
type TempoConstraint = { parameters: { bpm?: number }; taxonomy_entities: { slug: string } | null };
type SessionReadClient = SessionRpcClient &
  SessionControlClient & {
    from(table: "practice_sessions"): {
      select(columns: string): {
        eq(
          column: string,
          value: string,
        ): {
          single(): PromiseLike<{
            data: PracticeSession | null;
            error: { message: string } | null;
          }>;
        };
      };
    };
    from(table: "practice_session_events"): {
      select(columns: string): {
        eq(
          column: string,
          value: string,
        ): {
          order(column: string): PromiseLike<{
            data: PracticeSessionEvent[] | null;
            error: { message: string } | null;
          }>;
        };
      };
    };
    from(table: "quests"): {
      select(columns: string): {
        eq(
          column: string,
          value: string,
        ): {
          single(): PromiseLike<{ data: QuestRow | null; error: { message: string } | null }>;
        };
      };
    };
    from(table: "quest_constraints"): {
      select(columns: string): {
        eq(
          column: string,
          value: string,
        ): PromiseLike<{
          data: TempoConstraint[] | null;
          error: { message: string } | null;
        }>;
      };
    };
  };

type PracticeSnapshot = {
  session: PracticeSession;
  sessionEvents: PracticeSessionEvent[];
  repCount: number;
  bpm: number;
  quest: Quest | null;
};

function formatTimer(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

export function SessionPracticeSurface({
  sessionId,
  onRecordResult,
}: {
  sessionId: string;
  onRecordResult?: () => void;
}) {
  const [client] = useState(() => createBrowserSupabaseClient() as unknown as SessionReadClient);
  const [metronome] = useState(() => new BrowserMetronome());
  const [snapshot, setSnapshot] = useState<PracticeSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [metronomeEnabled, setMetronomeEnabled] = useState(false);
  const [now, setNow] = useState(() => new Date().toISOString());
  const sessionStatus = snapshot?.session.status;
  const sessionBpm = snapshot?.bpm;

  const refresh = useCallback(async () => {
    const sessionResponse = await client
      .from("practice_sessions")
      .select("*")
      .eq("id", sessionId)
      .single();
    if (sessionResponse.error || !sessionResponse.data)
      throw new Error(sessionResponse.error?.message ?? "Practice Session was not found");

    const [eventResponse, questResponse, constraintResponse] = await Promise.all([
      client
        .from("practice_session_events")
        .select("id,session_id,sequence,event_type,occurred_at,runtime_version")
        .eq("session_id", sessionId)
        .order("sequence"),
      client
        .from("quests")
        .select("title,resolved_snapshot")
        .eq("id", sessionResponse.data.quest_id)
        .single(),
      client
        .from("quest_constraints")
        .select("parameters,taxonomy_entities!inner(slug)")
        .eq("quest_id", sessionResponse.data.quest_id),
    ]);
    if (eventResponse.error) throw new Error(eventResponse.error.message);
    if (questResponse.error) throw new Error(questResponse.error.message);
    if (constraintResponse.error) throw new Error(constraintResponse.error.message);

    const targetTempo = constraintResponse.data?.find(
      (constraint) => constraint.taxonomy_entities?.slug === "target_tempo",
    )?.parameters.bpm;
    const controls = await readSessionControls(
      client,
      sessionId,
      Number.isInteger(targetTempo) ? targetTempo : DEFAULT_BPM,
    );

    setSnapshot({
      session: sessionResponse.data,
      sessionEvents: eventResponse.data ?? [],
      repCount: controls.repCount,
      bpm: controls.bpm,
      quest: questResponse.data ? parseQuest(questResponse.data.resolved_snapshot) : null,
    });
  }, [client, sessionId]);

  useEffect(() => {
    const load = window.setTimeout(() => {
      void refresh().catch(() => {
        setError(safeErrorMessage("SESSION_READ"));
      });
    }, 0);
    return () => window.clearTimeout(load);
  }, [refresh]);

  useEffect(() => {
    if (sessionStatus === "ACTIVE") {
      const interval = window.setInterval(() => setNow(new Date().toISOString()), 1000);
      return () => window.clearInterval(interval);
    }
  }, [sessionStatus]);

  useEffect(() => {
    if (sessionStatus && sessionBpm && canRunMetronome(sessionStatus, metronomeEnabled)) {
      try {
        metronome.start(sessionBpm, () => setMetronomeEnabled(false));
      } catch {
        metronome.stop();
      }
    } else {
      metronome.stop();
    }
    return () => metronome.stop();
  }, [metronome, metronomeEnabled, sessionBpm, sessionStatus]);

  const invokeAndReconcile = async (operation: () => Promise<unknown>) => {
    setPending(true);
    setError(null);
    try {
      await operation();
    } catch {
      setError(safeErrorMessage("SESSION_WRITE"));
    } finally {
      try {
        await refresh();
      } catch {
        setError(safeErrorMessage("SESSION_READ"));
      }
      setPending(false);
    }
  };

  if (error && !snapshot)
    return (
      <div className="session-notice" role="alert">
        <p>{error}</p>
        <button
          className="action-button action-button--secondary"
          type="button"
          onClick={() => void refresh().catch(() => setError(safeErrorMessage("SESSION_READ")))}
        >
          Retry Session
        </button>
      </div>
    );
  if (!snapshot)
    return (
      <p className="session-notice" aria-live="polite">
        Loading Practice Session…
      </p>
    );

  const activeSeconds = deriveRecordedActiveSeconds(
    snapshot.sessionEvents,
    snapshot.session.status === "ACTIVE" ? now : undefined,
  );
  const guided = snapshot.quest ? resolvePathQuest(snapshot.quest) : null;
  const controlsActive = snapshot.session.status === "ACTIVE" && !pending;
  const questReferences = snapshot.quest ? questCodexReferences(snapshot.quest) : null;

  return (
    <div className="session-practice">
      {!onRecordResult && (
        <>
          <header className="session-practice__header">
            <span className="page-header__eyebrow">INSTRUMENT HUD · PRACTICE SESSION</span>
            <h1>{guided?.step.title ?? snapshot.quest?.identity.title ?? "Practice Session"}</h1>
            <p>
              Pause the timer when you take a break. End the Session when you’re ready to record how
              it went.
            </p>
          </header>
          <Link className="text-link" href={`/quest/${snapshot.session.quest_id}`}>
            {guided ? "Back to Objective" : "Back to Quest Journey"}
          </Link>
        </>
      )}

      {error ? (
        <p className="session-notice" role="alert">
          {error}
        </p>
      ) : null}

      {guided && !onRecordResult && <GuidedQuestBrief step={guided.step} />}
      <section className="session-dashboard" aria-label="Practice controls">
        <div className="session-stat">
          <span>ACTIVE TIME</span>
          <strong aria-live="polite">{formatTimer(activeSeconds)}</strong>
        </div>
        <div className="session-stat">
          <span>REPS</span>
          <strong>{snapshot.repCount}</strong>
        </div>
        <div className="session-stat">
          <span>SESSION</span>
          <strong>{snapshot.session.status}</strong>
        </div>
      </section>

      <section className="session-actions" aria-label="Session lifecycle">
        {snapshot.session.status === "ACTIVE" ? (
          <button
            className="action-button action-button--secondary"
            disabled={pending}
            onClick={() => void invokeAndReconcile(() => pausePracticeSession(client, sessionId))}
          >
            Pause
          </button>
        ) : null}
        {snapshot.session.status === "PAUSED" ? (
          <button
            className="action-button action-button--primary"
            disabled={pending}
            onClick={() => void invokeAndReconcile(() => resumePracticeSession(client, sessionId))}
          >
            Resume
          </button>
        ) : null}
        {snapshot.session.status !== "ENDED" ? (
          <button
            className="action-button action-button--secondary"
            disabled={pending}
            onClick={() => void invokeAndReconcile(() => endPracticeSession(client, sessionId))}
          >
            End Session
          </button>
        ) : onRecordResult ? (
          <button className="action-button action-button--primary" onClick={onRecordResult}>
            Check my practice
          </button>
        ) : (
          <Link
            className="action-button action-button--primary"
            href={`/session/${sessionId}/complete`}
          >
            Record Result
          </Link>
        )}
      </section>

      <section className="session-control-grid">
        <section className="panel" aria-labelledby="rep-controls-title">
          <span className="panel__label">MANUAL COUNT</span>
          <h2 id="rep-controls-title">Repetitions</h2>
          <div className="session-button-row">
            <button
              className="action-button action-button--secondary"
              disabled={!controlsActive || snapshot.repCount === 0}
              onClick={() =>
                void invokeAndReconcile(() => adjustPracticeSessionReps(client, sessionId, -1))
              }
            >
              −1 rep
            </button>
            <button
              className="action-button action-button--primary"
              disabled={!controlsActive}
              onClick={() =>
                void invokeAndReconcile(() => adjustPracticeSessionReps(client, sessionId, 1))
              }
            >
              +1 rep
            </button>
          </div>
        </section>
        <section className="panel" aria-labelledby="metronome-title">
          <span className="panel__label">WEB AUDIO</span>
          <h2 id="metronome-title">Metronome</h2>
          <label className="session-bpm-label" htmlFor="session-bpm">
            Tempo <output>{snapshot.bpm} BPM</output>
          </label>
          <input
            id="session-bpm"
            type="range"
            min={BPM_MIN}
            max={BPM_MAX}
            value={snapshot.bpm}
            disabled={!controlsActive}
            onChange={(event) =>
              void invokeAndReconcile(() =>
                setPracticeSessionMetronomeBpm(client, sessionId, Number(event.target.value)),
              )
            }
          />
          <button
            className="action-button action-button--secondary"
            disabled={!controlsActive}
            aria-pressed={metronomeEnabled}
            onClick={() => {
              const next = !metronomeEnabled;
              if (!next) {
                setMetronomeEnabled(false);
                return;
              }
              try {
                metronome.start(snapshot.bpm, () => setMetronomeEnabled(false));
                setMetronomeEnabled(true);
              } catch {
                metronome.stop();
                setMetronomeEnabled(false);
                setError("Metronome audio could not start. Practice controls remain available.");
              }
            }}
          >
            {metronomeEnabled ? "Stop metronome" : "Start metronome"}
          </button>
        </section>
        <section className="panel session-reference" aria-labelledby="quest-reference-title">
          <span className="panel__label">{guided ? "OBJECTIVE REFERENCE" : "QUEST REFERENCE"}</span>
          <h2 id="quest-reference-title">Practice parameters</h2>
          {snapshot.quest && questReferences ? (
            <dl>
              <div>
                <dt>Primary Skill</dt>
                <dd>
                  <CodexReferenceLink reference={questReferences.primarySkill} />
                </dd>
              </div>
              <div>
                <dt>Concepts</dt>
                <dd>
                  <CodexReferenceList references={questReferences.concepts} />
                </dd>
              </div>
              <div>
                <dt>Constraints</dt>
                <dd>
                  <CodexReferenceList references={questReferences.constraints} />
                </dd>
              </div>
              <div>
                <dt>Context</dt>
                <dd>
                  <CodexReferenceList
                    references={questReferences.contexts}
                    empty="No specific context"
                  />
                </dd>
              </div>
              <div>
                <dt>Objective</dt>
                <dd>{snapshot.quest.objective.summary}</dd>
              </div>
            </dl>
          ) : (
            <p>No additional practice parameters were recorded.</p>
          )}
        </section>
      </section>
    </div>
  );
}
