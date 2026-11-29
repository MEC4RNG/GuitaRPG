import { describe, expect, it } from "vitest";
import {
  learningFocusOptions,
  learningPreferenceText,
  readLearningFocus,
  readLearningInterest,
  withLearningPreference,
} from "@/lib/onboarding/learning-preferences";
import type { ProfileGoal } from "@/lib/profile/repository";

const note = (objective: string, id: string | null = null): ProfileGoal => ({
  id,
  kind: "OBJECTIVE",
  targetId: null,
  objective,
});

describe("learning preferences in Player goals", () => {
  it.each(learningFocusOptions)(
    "restores the selected $id starting point with an optional interest",
    ({ id }) => {
      const goals = [note(learningPreferenceText(id, "  blues rhythm guitar  "))];
      expect(readLearningFocus(goals)).toBe(id);
      expect(readLearningInterest(goals)).toBe("blues rhythm guitar");
    },
  );

  it("keeps a music interest without a prescribed activity or an ability rating", () => {
    const goals = [note(learningPreferenceText(null, "Bossa nova"))];
    expect(readLearningFocus(goals)).toBeNull();
    expect(readLearningInterest(goals)).toBe("Bossa nova");
    expect(learningPreferenceText(null, "")).toBe("");
  });

  it("updates the explicit preference in place and preserves unrelated goals when it is cleared", () => {
    const skill: ProfileGoal = { id: "skill", kind: "SKILL", targetId: "triads", objective: "" };
    const custom = note("Play a song", "note");
    expect(readLearningFocus([skill, custom])).toBeNull();
    const previous = note(learningPreferenceText("songs", "Folk"), "old");
    const next = withLearningPreference([skill, previous, custom], "writing", "Rock");
    expect(next).toEqual([skill, note(learningPreferenceText("writing", "Rock"), "old"), custom]);
    expect(withLearningPreference(next, null, "")).toEqual([skill, custom]);
  });
});
