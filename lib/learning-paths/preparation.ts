import { getReadyInstructions, type GetReadyInstruction, type GetReadyTopic } from "./get-ready";

type InstructionTopic = keyof typeof getReadyInstructions;
type PreparationSection = GetReadyInstruction & { topic: GetReadyTopic };

export type LearningPreparation = {
  introduction: string;
  topics: readonly GetReadyTopic[];
  focusTopics: readonly GetReadyTopic[];
  sections: readonly PreparationSection[];
};

type PreparationContent = Omit<LearningPreparation, "sections" | "focusTopics"> & {
  instructions: readonly InstructionTopic[];
  objectiveTopics?: ReadonlyMap<string, readonly GetReadyTopic[]>;
};

const preparationByPath = new Map<string, PreparationContent>([
  [
    "first-notes",
    {
      introduction:
        "Use these optional references whenever you want to check your setup or get more comfortable playing.",
      topics: [
        "get-to-know-your-guitar",
        "get-comfortable",
        "tune-your-guitar",
        "prepare-your-hands",
        "read-guitar-tablature",
        "use-a-metronome",
      ],
      instructions: ["get-comfortable", "prepare-your-hands"],
      objectiveTopics: new Map([
        ["your-first-clean-notes", ["prepare-your-hands", "tune-your-guitar"]],
        ["find-a-steady-pulse", ["use-a-metronome"]],
        ["play-frere-jacques", ["read-guitar-tablature", "use-a-metronome"]],
        ["make-the-phrase-your-own", ["read-guitar-tablature"]],
      ]),
    },
  ],
  [
    "triad-navigator",
    {
      introduction:
        "Set up in standard tuning and get comfortable reaching the G, B and high E strings. Return to these references as you move between shapes.",
      topics: [
        "tune-your-guitar",
        "get-to-know-your-guitar",
        "prepare-your-hands",
        "read-guitar-tablature",
        "use-a-metronome",
      ],
      instructions: [],
      objectiveTopics: new Map([
        ["build-two-triads", ["tune-your-guitar", "read-guitar-tablature"]],
        ["find-three-inversions", ["prepare-your-hands", "read-guitar-tablature"]],
        ["connect-the-shapes", ["prepare-your-hands"]],
        ["play-one-four-five", ["use-a-metronome"]],
        ["shape-an-accompaniment", ["use-a-metronome", "prepare-your-hands"]],
        ["arrange-four-bars", ["use-a-metronome", "read-guitar-tablature"]],
      ]),
    },
  ],
]);

/** Preparation is optional reference material and is independent of Quest and Objective state. */
export function getLearningPreparation(
  pathSlug: string,
  objectiveSlug?: string,
): LearningPreparation | undefined {
  const content = preparationByPath.get(pathSlug);
  if (!content) return undefined;
  return {
    introduction: content.introduction,
    topics: content.topics,
    focusTopics: objectiveSlug ? (content.objectiveTopics?.get(objectiveSlug) ?? []) : [],
    sections: content.instructions.flatMap((topic) =>
      getReadyInstructions[topic].map((instruction) => ({ ...instruction, topic })),
    ),
  };
}
