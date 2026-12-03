import { setTimeout as wait } from "node:timers/promises";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, it } from "vitest";

import { finalizeQuestResult, type SelfCriterionInput } from "@/lib/evidence/repository";
import { FIRST_NOTES, TRIAD_NAVIGATOR, buildPathQuest } from "@/lib/learning-paths/catalog";
import { openLearningPathStep, readLearningPathProgress } from "@/lib/learning-paths/repository";
import { endPracticeSession, startPracticeSession } from "@/lib/session/repository";

const databaseUrl = process.env.SU_EDU_003_DB_URL;
const databaseKey = process.env.SU_EDU_003_DB_KEY;
const mailUrl = process.env.SU_EDU_003_MAIL_URL;
const redirectTo = "http://localhost:3000/auth/confirm?next=/profile";

function loopbackOrigin(value: string) {
  const url = new URL(value);
  if (
    url.protocol !== "http:" ||
    !["127.0.0.1", "[::1]", "localhost"].includes(url.hostname) ||
    url.pathname !== "/" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error("Learning Path integration requires a loopback origin");
  }
  return url.origin;
}

function isPublicKey(key: string) {
  if (key.startsWith("sb_publishable_")) return true;
  try {
    const payload = JSON.parse(Buffer.from(key.split(".")[1] ?? "", "base64url").toString());
    return payload.role === "anon";
  } catch {
    return false;
  }
}

async function createGuest(client: SupabaseClient) {
  const { data, error } = await client.auth.signInAnonymously();
  if (error) throw error;
  expect(data.user?.is_anonymous).toBe(true);
  return data.user!.id;
}

async function mailToken(origin: string, email: string, type: "email_change" | "magiclink") {
  const query = encodeURIComponent(`to:${email}`);
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const inbox = await fetch(`${origin}/api/v1/search?query=${query}`);
    if (!inbox.ok) throw new Error("Local Mailpit search unavailable");
    const { messages = [] } = (await inbox.json()) as { messages?: { ID: string }[] };
    for (const { ID } of messages) {
      const response = await fetch(`${origin}/api/v1/message/${encodeURIComponent(ID)}`);
      if (!response.ok) continue;
      const { HTML = "" } = (await response.json()) as { HTML?: string };
      const href = HTML.replaceAll("&amp;", "&")
        .replaceAll("&#x3D;", "=")
        .match(/https?:\/\/[^\s"'<>]+\/auth\/confirm\?[^\s"'<>]+/)?.[0];
      if (!href) continue;
      const link = new URL(href);
      const hash = link.searchParams.get("token_hash");
      if (hash && link.searchParams.get("type") === type) return { token_hash: hash, type };
    }
    await wait(250);
  }
  throw new Error(`Did not receive the local ${type} email`);
}

async function finish(
  client: SupabaseClient,
  sessionId: string,
  selfCriteria: SelfCriterionInput[],
) {
  expect((await endPracticeSession(client, sessionId)).status).toBe("ENDED");
  const { data: activeSeconds } = await client
    .rpc("practice_session_active_seconds", { p_session_id: sessionId })
    .throwOnError();
  const result = await finalizeQuestResult(client, { sessionId, selfCriteria });
  const { data: criteria } = await client
    .from("quest_result_criteria")
    .select("criterion_state")
    .eq("result_id", result.id)
    .order("quest_criterion_ordinal")
    .throwOnError();
  return {
    result,
    activeSeconds: Number(activeSeconds),
    states: criteria!.map((criterion) => criterion.criterion_state),
  };
}

it.skipIf(!databaseUrl && !databaseKey)(
  "persists guided Quests and authentic 60-second Result evidence for separate local Players",
  async () => {
    if (!databaseUrl || !databaseKey || !isPublicKey(databaseKey)) {
      throw new Error("Set SU_EDU_003_DB_URL and a public SU_EDU_003_DB_KEY");
    }
    const origin = loopbackOrigin(databaseUrl);
    const mailOrigin = mailUrl ? loopbackOrigin(mailUrl) : null;
    const newClient = () =>
      createClient(origin, databaseKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
    const guest = newClient();
    const other = newClient();
    const [guestId, otherId] = await Promise.all([createGuest(guest), createGuest(other)]);
    const clean = FIRST_NOTES.steps[0]!;
    const pulse = FIRST_NOTES.steps[1]!;
    const triad = TRIAD_NAVIGATOR.steps[0]!;
    const [cleanId, pulseId, otherCleanId, triadId] = await Promise.all([
      openLearningPathStep(guest, guestId, FIRST_NOTES, clean),
      openLearningPathStep(guest, guestId, FIRST_NOTES, pulse),
      openLearningPathStep(other, otherId, FIRST_NOTES, clean),
      openLearningPathStep(guest, guestId, TRIAD_NAVIGATOR, triad),
    ]);
    expect(cleanId).not.toBe(otherCleanId);
    expect(await readLearningPathProgress(guest, guestId, FIRST_NOTES)).toEqual({
      [clean.slug]: { questId: cleanId, cleared: false },
      [pulse.slug]: { questId: pulseId, cleared: false },
    });
    expect(await readLearningPathProgress(guest, guestId, TRIAD_NAVIGATOR)).toEqual({
      [triad.slug]: { questId: triadId, cleared: false },
    });
    expect(await readLearningPathProgress(other, guestId, FIRST_NOTES)).toEqual({});
    const { count } = await guest
      .from("practice_sessions")
      .select("id", { count: "exact", head: true })
      .throwOnError();
    expect(count).toBe(0);

    const expectedQuest = buildPathQuest(FIRST_NOTES, clean, cleanId);
    const { data: storedQuest } = await guest
      .from("quests")
      .select("slug,primary_skill_id,completion_contract")
      .eq("id", cleanId)
      .single()
      .throwOnError();
    expect(storedQuest?.slug).toBe(expectedQuest.identity.slug);
    expect(storedQuest?.completion_contract).toEqual(expectedQuest.completion_contract);
    expect(storedQuest?.completion_contract.minimum_attempt_seconds).toBe(60);
    const { data: skill } = await guest
      .from("taxonomy_entities")
      .select("slug")
      .eq("id", storedQuest!.primary_skill_id)
      .single()
      .throwOnError();
    expect(skill?.slug).toBe(expectedQuest.execution.primary_skill.slug);

    const email = `su-edu-003-${crypto.randomUUID()}@example.test`;
    if (mailOrigin) {
      const { error } = await other.auth.updateUser({ email }, { emailRedirectTo: redirectTo });
      if (error) throw error;
      const confirmation = await mailToken(mailOrigin, email, "email_change");
      const { data, error: verificationError } = await other.auth.verifyOtp(confirmation);
      if (verificationError) throw verificationError;
      expect(data.user).toMatchObject({ id: otherId, is_anonymous: false });
    }

    const [clearSession, attemptSession, partialSession] = await Promise.all([
      startPracticeSession(guest, cleanId),
      startPracticeSession(guest, pulseId),
      startPracticeSession(other, otherCleanId),
    ]);
    // The Session database clock owns active time. Run independent attempts during one interval.
    await wait(61_000);
    const bothMet = [
      { ordinal: 1, observed_value: true },
      { ordinal: 2, observed_value: true },
    ];
    const cleared = await finish(guest, clearSession.id, bothMet);
    const attempted = await finish(guest, attemptSession.id, []);
    const partial = await finish(other, partialSession.id, [
      bothMet[0]!,
      { ordinal: 2, unknown: true },
    ]);
    expect(cleared.result).toMatchObject({ outcome: "CLEARED", verification_modes: ["SELF"] });
    expect(cleared.states).toEqual(["MET", "MET"]);
    expect(attempted.result.outcome).toBe("ATTEMPTED");
    expect(attempted.states).toEqual(["UNKNOWN", "UNKNOWN"]);
    expect(partial.result).toMatchObject({ outcome: "PARTIAL", verification_modes: ["SELF"] });
    expect(partial.states).toEqual(["MET", "UNKNOWN"]);
    for (const { activeSeconds, result } of [cleared, attempted, partial]) {
      expect(activeSeconds).toBeGreaterThanOrEqual(60);
      expect(result.meaningful_attempt).toBe(true);
    }
    const [attemptSkill, partialSkill] = await Promise.all([
      guest
        .from("skill_progression_events")
        .select("skill_id,meaningful_exposure,informative_evidence")
        .eq("source_result_id", attempted.result.id)
        .single()
        .throwOnError(),
      other
        .from("skill_progression_events")
        .select("skill_id,meaningful_exposure,informative_evidence")
        .eq("source_result_id", partial.result.id)
        .single()
        .throwOnError(),
    ]);
    expect(attemptSkill.data).toMatchObject({
      meaningful_exposure: true,
      informative_evidence: false,
    });
    expect(partialSkill.data).toEqual({
      skill_id: storedQuest!.primary_skill_id,
      meaningful_exposure: true,
      informative_evidence: true,
    });
    const { data: pulseSkill } = await guest
      .from("player_skill_states")
      .select("proficiency_score,evidence_count,exposure_count")
      .eq("player_id", guestId)
      .eq("skill_id", attemptSkill.data!.skill_id)
      .single()
      .throwOnError();
    expect(pulseSkill).toEqual({ proficiency_score: null, evidence_count: 0, exposure_count: 1 });

    await expect(
      finalizeQuestResult(guest, { sessionId: clearSession.id, selfCriteria: [] }),
    ).rejects.toThrow("RESULT_ALREADY_FINALIZED");
    const [resultRows, awardRows, skillRows] = await Promise.all([
      guest.from("quest_results").select("id").eq("session_id", clearSession.id).throwOnError(),
      guest
        .from("practice_xp_ledger")
        .select("total_xp_delta")
        .eq("source_result_id", cleared.result.id)
        .throwOnError(),
      guest
        .from("skill_progression_events")
        .select("skill_id,informative_evidence")
        .eq("source_result_id", cleared.result.id)
        .throwOnError(),
    ]);
    expect(resultRows.data).toEqual([{ id: cleared.result.id }]);
    expect(awardRows.data).toEqual([{ total_xp_delta: expect.any(Number) }]);
    expect(awardRows.data?.[0]?.total_xp_delta).toBeGreaterThan(0);
    expect(skillRows.data).toEqual([
      { skill_id: storedQuest!.primary_skill_id, informative_evidence: true },
    ]);

    const revisitId = await openLearningPathStep(guest, guestId, FIRST_NOTES, clean);
    expect(revisitId).toBe(cleanId);
    const revisit = await startPracticeSession(guest, revisitId);
    const abandoned = await finish(guest, revisit.id, bothMet);
    expect(abandoned.activeSeconds).toBeLessThan(60);
    expect(abandoned.result).toMatchObject({ outcome: "ABANDONED", meaningful_attempt: false });
    expect(abandoned.states).toEqual(["NOT_EVALUATED", "NOT_EVALUATED"]);
    expect(await readLearningPathProgress(guest, guestId, FIRST_NOTES)).toEqual({
      [clean.slug]: { questId: cleanId, cleared: true },
      [pulse.slug]: { questId: pulseId, cleared: false },
    });

    let returning = other;
    if (mailOrigin) {
      const { error } = await other.auth.signOut();
      if (error) throw error;
      returning = newClient();
      const { error: requestError } = await returning.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false, emailRedirectTo: redirectTo },
      });
      if (requestError) throw requestError;
      const token = await mailToken(mailOrigin, email, "magiclink");
      const { data, error: recoveryError } = await returning.auth.verifyOtp(token);
      if (recoveryError) throw recoveryError;
      expect(data.user).toMatchObject({ id: otherId, is_anonymous: false });
    }
    expect(await openLearningPathStep(returning, otherId, FIRST_NOTES, clean)).toBe(otherCleanId);
    expect(await readLearningPathProgress(returning, otherId, FIRST_NOTES)).toEqual({
      [clean.slug]: { questId: otherCleanId, cleared: false },
    });
  },
  120_000,
);
