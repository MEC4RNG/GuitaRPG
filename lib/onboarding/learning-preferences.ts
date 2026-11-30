import type { ProfileGoal } from "@/lib/profile/repository";

export const learningFocusOptions = [
  { id: "foundations", label: "Get comfortable with the guitar" },
  { id: "songs", label: "Play a song" },
  { id: "fretboard", label: "Explore the fretboard and improvise" },
  { id: "writing", label: "Write my own music" },
  { id: "quests", label: "Play Quests" },
] as const;
export type LearningFocus = (typeof learningFocusOptions)[number]["id"];

type GoalText = Pick<ProfileGoal, "kind" | "objective">;
const focusPrefix = "My starting focus: ";
const interestPrefix = "Music I'd like to play: ";

// Keep the preference in the existing owner-scoped practice-note format. Ordinary
// free-text, Skill, and Domain goals stay independent of this explicit Home choice.
function preference(goal: GoalText) {
  if (goal.kind !== "OBJECTIVE") return null;
  const [first, second, ...rest] = goal.objective.split("\n");
  if (rest.length || (second !== undefined && !second.startsWith(interestPrefix))) return null;
  const focus = learningFocusOptions.find((option) => first === focusPrefix + option.label)?.id;
  if (focus) return { focus, interest: second?.slice(interestPrefix.length) ?? "" };
  if (!second && first.startsWith(interestPrefix) && first.slice(interestPrefix.length).trim()) {
    return { focus: null, interest: first.slice(interestPrefix.length) };
  }
  return null;
}

export function isLearningPreference(goal: GoalText) {
  return preference(goal) !== null;
}

export function readLearningFocus(goals: readonly GoalText[]): LearningFocus | null {
  const goal = goals.find(isLearningPreference);
  return (goal && preference(goal)?.focus) ?? null;
}

export function readLearningInterest(goals: readonly GoalText[]): string | null {
  const goal = goals.find(isLearningPreference);
  return (goal && preference(goal)?.interest) || null;
}

export function learningPreferenceText(focus: LearningFocus | null, interest: string) {
  const choice = learningFocusOptions.find((option) => option.id === focus);
  const note = interest.trim().replace(/[\r\n]+/g, " ");
  return [choice && focusPrefix + choice.label, note && interestPrefix + note]
    .filter(Boolean)
    .join("\n");
}

export function withLearningPreference(
  goals: readonly ProfileGoal[],
  focus: LearningFocus | null,
  interest: string,
): ProfileGoal[] {
  const objective = learningPreferenceText(focus, interest);
  const first = goals.find(isLearningPreference);
  const others = goals.filter((goal) => !isLearningPreference(goal));
  if (!objective) return others;
  const updated: ProfileGoal = {
    id: first?.id ?? null,
    kind: "OBJECTIVE",
    targetId: null,
    objective,
  };
  if (!first) return [...others, updated];
  return goals.flatMap((goal) =>
    goal === first ? [updated] : isLearningPreference(goal) ? [] : [goal],
  );
}
