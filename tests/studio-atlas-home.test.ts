import { describe, expect, it, vi } from "vitest";

import { chooseHomeAction, pickHomeCodexEntry, readHomeOverview } from "@/lib/ux/home-overview";
import { homeLearningMode, learningDirection } from "@/lib/ux/learning-home";
import { selectHomeLearningPath } from "@/lib/ux/home-learning-path";
import { FIRST_NOTES, TRIAD_NAVIGATOR } from "@/lib/learning-paths/catalog";
import { learningObjectiveHref } from "@/lib/learning-paths/href";
import { withLearningPreference, type LearningFocus } from "@/lib/onboarding/learning-preferences";
import { CODEX_ENTRIES } from "@/lib/codex/catalog-v1";
import { generateQuickQuest } from "@/lib/quest/generator";
import { dailyChallengeSeed } from "@/lib/quest/generator/daily-preview";
import { useStudioAtlasShellPreview } from "@/lib/ux/studio-atlas-preview";

describe("Studio Atlas F2 Home", () => {
  it("never activates the new global shell on production", () => {
    expect(
      useStudioAtlasShellPreview({
        VERCEL_ENV: "production",
        STUDIO_ATLAS_PREVIEW_ENABLED: "true",
      }),
    ).toBe(false);
    expect(useStudioAtlasShellPreview({ VERCEL_ENV: "preview" })).toBe(true);
    expect(
      useStudioAtlasShellPreview({ NODE_ENV: "production", STUDIO_ATLAS_PREVIEW_ENABLED: "true" }),
    ).toBe(false);
  });

  it("prioritizes an open Session over a Quest or Quick Quest", () => {
    const quest = {
      id: "quest",
      title: "Study",
      stage: "EXPLORE" as const,
      skill: "Ear training",
      active: true,
    };
    expect(
      chooseHomeAction({ id: "session", status: "PAUSED", title: "Practice" }, quest),
    ).toMatchObject({
      kind: "session",
      href: "/session/session",
      label: "Resume Session",
      detail: "Practice paused",
    });
    expect(chooseHomeAction(null, quest)).toMatchObject({
      kind: "quest",
      href: "/quest/quest",
      label: "Continue in Explore",
    });
    expect(chooseHomeAction(null, { ...quest, active: false }).label).toBe("Open saved Quest");
    expect(chooseHomeAction(null, null)).toMatchObject({ kind: "quick", href: "/generate" });
  });

  it("does not initialize a Player or read private records for signed-out visitors", async () => {
    const from = vi.fn();
    const rpc = vi.fn();
    const client = {
      auth: {
        getUser: vi.fn(async () => ({
          data: { user: null },
          error: { name: "AuthSessionMissingError" },
        })),
      },
      from,
      rpc,
    } as unknown as Parameters<typeof readHomeOverview>[0];
    await expect(readHomeOverview(client)).resolves.toEqual({ kind: "visitor" });
    expect(from).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("does not confuse a failed identity verification with a signed-out visitor", async () => {
    const from = vi.fn();
    const client = {
      auth: {
        getUser: vi.fn(async () => ({
          data: { user: null },
          error: { name: "AuthRetryableFetchError" },
        })),
      },
      from,
    } as unknown as Parameters<typeof readHomeOverview>[0];
    await expect(readHomeOverview(client)).rejects.toThrow("Identity unavailable");
    expect(from).not.toHaveBeenCalled();
  });
});

describe("F2-R1 discovery modules", () => {
  it("selects a published Skill or Concept reference with its canonical route", () => {
    for (const sample of [0, 0.5, 0.999]) {
      const entry = pickHomeCodexEntry(sample);
      expect(["SKILL", "CONCEPT"]).toContain(entry.kind);
      expect(CODEX_ENTRIES.find((item) => item.href === entry.href)).toMatchObject(entry);
    }
  });

  it("rotates the challenge seed by UTC date and reuses the canonical one-Skill Quick Quest", () => {
    const seed = dailyChallengeSeed(new Date("2026-11-27T00:00:00Z"));
    expect(dailyChallengeSeed(new Date("2026-11-27T23:59:59Z"))).toBe(seed);
    expect(dailyChallengeSeed(new Date("2026-11-28T00:00:00Z"))).not.toBe(seed);
    const a = generateQuickQuest({ seed }).quest;
    const b = generateQuickQuest({ seed }).quest;
    expect(a.identity.title).toBe(b.identity.title);
    expect(a.identity.id).not.toBe(b.identity.id);
    expect(a.execution).toEqual(b.execution);
    expect(a.execution.secondary_skills).toEqual([]);
    expect(a.execution.required_techniques).toEqual([]);
    expect(a.execution.estimated_minutes).toBe(10);
    expect(a.purpose.generation_mode).toBe("QUICK");
  });
});

describe("learning Home starting points", () => {
  const profile = (experienceBackground: string, focus: LearningFocus | null, interest = "") => ({
    experienceBackground,
    goals: withLearningPreference([], focus, interest),
  });

  it("uses the player's own experience and explicit focus", () => {
    expect(learningDirection(profile("NEW_TO_GUITAR", null)).href).toBe("/learn/paths/first-notes");
    expect(learningDirection(profile("SOME_EXPERIENCE", null)).href).toBe("/skills");
    expect(learningDirection(profile("EXPERIENCED", null)).href).toBe("/training");
    expect(learningDirection(profile("UNSPECIFIED", null)).href).toBe(
      "/profile#profile-learning-title",
    );
    expect(learningDirection(profile("NEW_TO_GUITAR", "songs", "blues")).href).toBe(
      "/learn/paths/first-notes",
    );
    expect(learningDirection(profile("SOME_EXPERIENCE", "songs")).href).toBe(
      "/learn/paths/first-notes#play-frere-jacques",
    );
    expect(learningDirection(profile("EXPERIENCED", "songs")).href).toBe(
      "/codex/skills/triad_construction",
    );
    for (const experience of ["NEW_TO_GUITAR", "UNSPECIFIED", "EXPERIENCED"]) {
      expect(learningDirection(profile(experience, "quests")).href).toBe("/generate");
    }
    expect(learningDirection(profile("EXPERIENCED", "writing")).href).toBe("/workbooks");
    for (const focus of ["fretboard", "songs", "foundations"] as const) {
      const route = learningDirection(profile("EXPERIENCED", focus)).href;
      expect(CODEX_ENTRIES.some((entry) => entry.href === route)).toBe(true);
    }
  });

  it("keeps beginner and independent starts tied to the Player's own answers", () => {
    const mode = (experience: string, focus: LearningFocus | null) =>
      homeLearningMode({
        preferences: { initialized: true, ...profile(experience, focus) },
        learningPath: null,
      });
    expect(mode("NEW_TO_GUITAR", null)).toBe("beginner");
    expect(mode("UNSPECIFIED", "foundations")).toBe("beginner");
    expect(mode("NEW_TO_GUITAR", "quests")).toBe("independent");
    expect(mode("SOME_EXPERIENCE", null)).toBe("independent");
    expect(mode("EXPERIENCED", "foundations")).toBe("independent");
    expect(mode("UNSPECIFIED", null)).toBe("independent");
  });

  it("uses existing progress to prioritize the next available Objective", () => {
    const [clean, pulse] = FIRST_NOTES.steps;
    const learningPath = selectHomeLearningPath(
      [
        {
          path: FIRST_NOTES,
          progress: { [clean.slug]: { questId: "clean", cleared: true } },
        },
      ],
      [{ quest_id: "clean", last_worked_at: "2026-12-03T12:00:00Z" }],
    );
    expect(learningPath).toMatchObject({
      title: FIRST_NOTES.title,
      completed: 1,
      total: 4,
      objective: { title: pulse.title, href: learningObjectiveHref(FIRST_NOTES.slug, pulse.slug) },
      recent: { title: clean.title, cleared: true },
    });
    expect(homeLearningMode({ preferences: null, learningPath })).toBe("path");
  });

  it("uses the most recent active path and leaves completed paths available to revisit", () => {
    const triad = TRIAD_NAVIGATOR.steps[2];
    const firstNotesProgress = Object.fromEntries(
      FIRST_NOTES.steps.map(({ slug }) => [slug, { questId: slug, cleared: true }]),
    );
    const firstNotes = { path: FIRST_NOTES, progress: firstNotesProgress };
    expect(selectHomeLearningPath([firstNotes], [])).toBeNull();
    expect(
      selectHomeLearningPath(
        [
          firstNotes,
          {
            path: TRIAD_NAVIGATOR,
            progress: { [triad.slug]: { questId: "triad", cleared: false } },
          },
        ],
        [{ quest_id: "triad", last_worked_at: "2026-12-04T12:00:00Z" }],
      ),
    ).toMatchObject({
      title: TRIAD_NAVIGATOR.title,
      objective: {
        title: triad.title,
        href: learningObjectiveHref(TRIAD_NAVIGATOR.slug, triad.slug),
      },
      completed: 0,
    });
  });
});
