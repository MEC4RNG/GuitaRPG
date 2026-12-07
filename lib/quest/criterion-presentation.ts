import { humanizeQuestValue } from "./journey-presentation";

type PresentedCriterion = {
  metric: string;
  operator: string;
  value: string | number | boolean;
  unit: string;
};

const comparisons = new Map([
  ["EQ", "exactly"],
  ["GTE", "at least"],
  ["GT", "more than"],
  ["LTE", "at most"],
  ["LT", "less than"],
]);

const countInstructions = new Map<string, readonly [action: string, item: string]>([
  ["borrowed_chords_used/chords", ["Use", "borrowed chord"]],
  ["clean_repetitions/repetitions", ["Complete", "clean repetition"]],
  ["clean_repetitions/cycles", ["Complete", "clean cycle"]],
  ["completed_cycles/cycles", ["Complete", "cycle"]],
  ["completed_measures/measures", ["Complete", "measure"]],
  ["completed_phrases/phrases", ["Complete", "phrase"]],
  ["correct_answers/answers", ["Give", "correct answer"]],
  ["correct_scale_degrees/notes", ["Identify", "correct scale degree"]],
  ["distinct_interpretations/interpretations", ["Try", "distinct interpretation"]],
  ["distinct_positions/positions", ["Use", "distinct position"]],
  ["independent_voices/voices", ["Use", "independent voice"]],
  ["output_length/bars", ["Create", "bar"]],
  ["successful_transitions/transitions", ["Make", "successful transition"]],
  ["total_prompts/prompts", ["Work through", "prompt"]],
  ["transcribed_length/bars", ["Transcribe", "bar"]],
  ["variations_created/variations", ["Create", "variation"]],
]);

function quantity(value: number, singular: string) {
  return `${value} ${singular}${value === 1 ? "" : "s"}`;
}

function duration(value: number, unit: string) {
  if (unit === "minutes" || unit === "minute") return quantity(value, "minute");
  if (!Number.isSafeInteger(value) || value < 60) return quantity(value, "second");
  const minutes = quantity(Math.floor(value / 60), "minute");
  return value % 60 === 0 ? minutes : `${minutes} ${quantity(value % 60, "second")}`;
}

function tempoInstruction(operator: string, target: string) {
  switch (operator) {
    case "GTE":
      return `Reach ${target} or higher`;
    case "GT":
      return `Play above ${target}`;
    case "LTE":
      return `Play at ${target} or lower`;
    case "LT":
      return `Play below ${target}`;
    default:
      return `Play at exactly ${target}`;
  }
}

export function questCriterionName(metric: string) {
  if (metric === "constraint_compliance") return "Specified constraints";
  if (metric === "self_checked_complete") return "Activity completion";
  return humanizeQuestValue(metric.trim()) || "Success criterion";
}

/** Describe the recorded comparison for display without changing the assessment contract. */
export function questCriterionLabel(criterion: PresentedCriterion, authoredLabel?: string) {
  if (authoredLabel?.trim()) return authoredLabel;

  const { metric, operator, value, unit } = criterion;
  const comparison = comparisons.get(operator);
  const name = questCriterionName(metric);
  if (typeof value === "boolean") {
    if (operator === "EQ" && metric === "constraint_compliance")
      return value
        ? "Follow all specified constraints"
        : "At least one specified constraint was missed";
    if (operator === "EQ" && metric === "self_checked_complete")
      return value
        ? "Confirm that you completed the activity"
        : "Confirm that the activity is incomplete";
    const target = value ? "Yes" : "No";
    return operator === "EQ"
      ? `${name} must be ${target}`
      : `${name} has a recorded target of ${target} with an unsupported comparison`;
  }

  const unitName = unit.trim();
  const unitKey = unitName.toLowerCase();
  const durationUnit = ["seconds", "second", "minutes", "minute"].includes(unitKey);
  const displayUnit = unitKey === "bpm" ? "BPM" : unitKey === "boolean" ? "" : unitName;
  const target =
    typeof value === "number" && durationUnit
      ? duration(value, unitKey)
      : [String(value), displayUnit].filter(Boolean).join(" ");
  if (!comparison || (operator !== "EQ" && typeof value !== "number"))
    return `${name} has a recorded target of ${target} with an unsupported comparison`;

  if (typeof value === "number") {
    if (metric === "target_tempo" && unitKey === "bpm") return tempoInstruction(operator, target);
    if (durationUnit) {
      if (metric === "practice_duration") return `Practice for ${comparison} ${target}`;
      if (metric === "continuous_duration") return `Play continuously for ${comparison} ${target}`;
      if (metric === "time_elapsed") return `Finish in ${comparison} ${target}`;
    }
    const count = countInstructions.get(`${metric}/${unitKey}`);
    if (count) return `${count[0]} ${comparison} ${quantity(value, count[1])}`;
  }
  return `${name} must be ${comparison} ${target}`;
}
