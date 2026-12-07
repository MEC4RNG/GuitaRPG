import { describe, expect, it } from "vitest";

import { FIRST_NOTES, LEARNING_PATHS, TRIAD_NAVIGATOR } from "@/lib/learning-paths/catalog";
import {
  getReadyInstructions,
  getReadyTopicHref,
  getReadyTopics,
} from "@/lib/learning-paths/get-ready";
import { getLearningPreparation } from "@/lib/learning-paths/preparation";

describe("optional Learning Path preparation", () => {
  it("reuses the Get Ready positioning and hand instructions", () => {
    const preparation = getLearningPreparation(FIRST_NOTES.slug);
    expect(preparation?.topics).toEqual(Object.keys(getReadyTopics));
    expect(preparation?.sections).toEqual([
      ...getReadyInstructions["get-comfortable"].map((instruction) => ({
        ...instruction,
        topic: "get-comfortable",
      })),
      ...getReadyInstructions["prepare-your-hands"].map((instruction) => ({
        ...instruction,
        topic: "prepare-your-hands",
      })),
    ]);
    const strapExercise = preparation?.sections.find(
      ({ id }) => id === "seated-and-standing-with-a-strap",
    );
    expect(strapExercise?.steps).toHaveLength(5);
    expect(strapExercise?.steps).toContain("Stand up while wearing the strap.");
    expect(preparation?.sections.find(({ id }) => id === "seated-without-a-strap")?.steps).toEqual(
      expect.arrayContaining([expect.stringContaining("both feet on the floor")]),
    );
  });

  it("keeps path preparation accessible while recommending a relevant topic for the Objective", () => {
    const path = getLearningPreparation(FIRST_NOTES.slug);
    const objective = getLearningPreparation(FIRST_NOTES.slug, "find-a-steady-pulse");
    expect(objective?.topics).toEqual(path?.topics);
    expect(objective?.sections).toEqual(path?.sections);
    expect(objective?.focusTopics.map(getReadyTopicHref)).toEqual([
      "/learn/get-ready-to-play#use-a-metronome",
    ]);
  });

  it.each([FIRST_NOTES, TRIAD_NAVIGATOR])(
    "$title keeps Objective identities and selects only available preparation topics",
    ({ slug, steps }) => {
      const path = getLearningPreparation(slug);
      for (const step of steps) {
        const objective = getLearningPreparation(slug, step.slug);
        expect(objective?.focusTopics.length).toBeGreaterThan(0);
        expect(path?.topics).toEqual(expect.arrayContaining([...(objective?.focusTopics ?? [])]));
      }
      expect(getLearningPreparation(slug, "step-0")?.focusTopics).toEqual([]);
      expect(steps).toHaveLength(slug === FIRST_NOTES.slug ? 4 : 6);
    },
  );

  it("does not put the future open chords preparation or another path into the published catalog", () => {
    expect(LEARNING_PATHS.map((path) => path.slug)).toEqual(["triad-navigator", "first-notes"]);
    expect(getLearningPreparation("play-your-first-chords")).toBeUndefined();
  });
});
