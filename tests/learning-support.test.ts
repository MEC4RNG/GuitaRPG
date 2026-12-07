import { describe, expect, it } from "vitest";

import { FIRST_NOTES, TRIAD_NAVIGATOR } from "@/lib/learning-paths/catalog";
import { getReadyInstructions } from "@/lib/learning-paths/get-ready";
import { getLearningSupport } from "@/lib/learning-paths/support";

describe("Learning Support", () => {
  it("uses the beginner path's optional preparation and active canonical foundations", () => {
    const support = getLearningSupport({ path: FIRST_NOTES, step: FIRST_NOTES.steps[0] });
    expect(support.level).toBe("beginner");
    expect(support.preparation?.focusTopics).toEqual(["prepare-your-hands", "tune-your-guitar"]);
    expect(support.requiredObjectives).toEqual([]);
    expect(support.foundations.map(({ href }) => href)).toEqual([
      "/codex/skills/finger_placement",
      "/codex/skills/note_location",
    ]);
    expect(support.related.map(({ href }) => href)).toContain("/codex/concepts/melody");
  });

  it("adapts to the chosen Triad Objective and leaves its optional sequencing intact", () => {
    const initial = getLearningSupport({ path: TRIAD_NAVIGATOR, step: TRIAD_NAVIGATOR.steps[0] });
    const continuation = getLearningSupport({
      path: TRIAD_NAVIGATOR,
      step: TRIAD_NAVIGATOR.steps[2],
    });
    expect(initial.level).toBe("foundational");
    expect(initial.preparation?.focusTopics).toEqual(["tune-your-guitar", "read-guitar-tablature"]);
    expect(continuation.level).toBe("intermediate");
    expect(continuation.preparation?.focusTopics).toEqual(["prepare-your-hands"]);
    expect(continuation.foundations.map(({ slug }) => slug)).toEqual([
      "triad_construction",
      "chord_inversion_navigation",
    ]);
    expect(continuation.requiredObjectives).toEqual([]);
    expect(continuation.related.map(({ href }) => href)).toContain("/codex/skills/voice_leading");
  });

  it("keeps explicit Objective prerequisites separate from Skill suggestions", () => {
    const step = {
      ...FIRST_NOTES.steps.at(-1)!,
      prerequisiteSlugs: ["play-frere-jacques"],
    };
    const support = getLearningSupport({ path: FIRST_NOTES, step });
    expect(support.requiredObjectives.map(({ slug }) => slug)).toEqual(step.prerequisiteSlugs);
    expect(support.preparation).toBeDefined();
    expect(support.foundations.length).toBeGreaterThan(0);
  });

  it("keeps the strap exercise and adds an adjustable seated alternative", () => {
    const instructions = getReadyInstructions["get-comfortable"];
    expect(instructions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "seated-without-a-strap",
          summary: expect.stringContaining("six to eight inches may suit you"),
          steps: expect.arrayContaining([expect.stringContaining("both feet on the floor")]),
        }),
        expect.objectContaining({
          id: "seated-and-standing-with-a-strap",
          steps: expect.any(Array),
        }),
      ]),
    );
  });
});
