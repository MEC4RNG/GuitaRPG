import { describe, expect, it } from "vitest";
import { questCriterionLabel } from "@/lib/quest/criterion-presentation";

describe("player-facing success criteria", () => {
  it.each([
    ["GTE", "Practice for at least 1 minute"],
    ["GT", "Practice for more than 1 minute"],
    ["LTE", "Practice for at most 1 minute"],
    ["LT", "Practice for less than 1 minute"],
    ["EQ", "Practice for exactly 1 minute"],
  ])("retains the exact %s threshold when displaying a duration", (operator, label) => {
    expect(
      questCriterionLabel({ metric: "practice_duration", operator, value: 60, unit: "seconds" }),
    ).toBe(label);
  });

  it("retains whole and fractional seconds", () => {
    const criterion = { metric: "time_elapsed", operator: "LT", value: 90, unit: "seconds" };
    expect(questCriterionLabel(criterion)).toBe("Finish in less than 1 minute 30 seconds");
    expect(questCriterionLabel({ ...criterion, value: 90.25 })).toBe(
      "Finish in less than 90.25 seconds",
    );
  });

  it("names musical work and preserves inclusive and exclusive tempo bounds", () => {
    const tempo = { metric: "target_tempo", operator: "GTE", value: 80, unit: "bpm" };
    expect(questCriterionLabel(tempo)).toBe("Reach 80 BPM or higher");
    expect(questCriterionLabel({ ...tempo, operator: "GT" })).toBe("Play above 80 BPM");
    expect(questCriterionLabel({ ...tempo, operator: "LTE" })).toBe("Play at 80 BPM or lower");
    expect(questCriterionLabel({ ...tempo, operator: "LT" })).toBe("Play below 80 BPM");
    expect(
      questCriterionLabel({
        metric: "clean_repetitions",
        operator: "GTE",
        value: 5,
        unit: "repetitions",
      }),
    ).toBe("Complete at least 5 clean repetitions");
  });

  it("presents actual boolean targets without the internal unit", () => {
    const criterion = {
      metric: "constraint_compliance",
      operator: "EQ",
      value: true,
      unit: "boolean",
    };
    expect(questCriterionLabel(criterion)).toBe("Follow all specified constraints");
    expect(questCriterionLabel({ ...criterion, value: false })).toBe(
      "At least one specified constraint was missed",
    );
    expect(questCriterionLabel({ ...criterion, metric: "unfamiliar_check", value: false })).toBe(
      "Unfamiliar Check must be No",
    );
  });

  it("keeps unknown metric values and reports unsupported comparisons without guessing", () => {
    const criterion = { metric: "alternate_tuning", operator: "EQ", value: "DADGAD", unit: "" };
    expect(questCriterionLabel(criterion)).toBe("Alternate Tuning must be exactly DADGAD");
    expect(questCriterionLabel({ ...criterion, operator: "GT" })).toBe(
      "Alternate Tuning has a recorded target of DADGAD with an unsupported comparison",
    );
    expect(
      questCriterionLabel({ metric: "other_measure", operator: "RANGE", value: 5, unit: "steps" }),
    ).toBe("Other Measure has a recorded target of 5 steps with an unsupported comparison");
    expect(
      questCriterionLabel({ metric: "other_measure", operator: "LTE", value: 5, unit: "steps" }),
    ).toBe("Other Measure must be at most 5 steps");
  });

  it("preserves authored Objective wording and never mutates a criterion", () => {
    const criterion = Object.freeze({
      metric: "played_the_shape",
      operator: "EQ",
      value: true,
      unit: "boolean",
    });
    expect(
      questCriterionLabel(criterion, "Play the shape without lifting your index finger."),
    ).toBe("Play the shape without lifting your index finger.");
    expect(questCriterionLabel(criterion, " ")).toBe("Played The Shape must be Yes");
    expect(criterion).toEqual({
      metric: "played_the_shape",
      operator: "EQ",
      value: true,
      unit: "boolean",
    });
  });
});
