import { buildResolvedQuest } from "@/lib/quest/generator/generate";
import type { ConstraintRequest } from "@/lib/quest/generator/types";
import { QUEST_JOURNEY_STAGES, type QuestJourneyStage } from "@/lib/quest/journey-runtime";
import type { Criterion, Quest, QuestType } from "@/lib/quest/runtime";

import { FIRST_NOTES } from "./first-notes";
import { learningPathQuestSlug } from "./identity";
import type { LearningSupportLevel } from "./support";

export { FIRST_NOTES } from "./first-notes";

type PathCriterion = Criterion & { label: string };

export type LearningActivityRequirement = "REQUIRED" | "RECOMMENDED" | "OPTIONAL";

export type LearningPathStep = {
  slug: string;
  title: string;
  goal: string;
  connection: string;
  instructions: string[];
  primarySkill: string;
  estimatedMinutes: number;
  meter?: string;
  questType: QuestType;
  reason: Quest["purpose"]["reason"];
  objectiveKind: string;
  concepts: string[];
  constraints: ConstraintRequest[];
  criteria: PathCriterion[];
  supportLevel?: LearningSupportLevel;
  activityRequirements?: Record<QuestJourneyStage, LearningActivityRequirement>;
  prerequisiteSlugs?: readonly string[];
  guide?: {
    activities: { map: string; explore: string; craft: string };
    reinforcement: { id: string; instruction: string };
    next: { kind: "STEP"; stepSlug: string } | { kind: "TRAINING" };
    lessonPart: "open" | "fret" | "melody";
  };
};

export function getObjectiveCompletionStage(step: LearningPathStep): QuestJourneyStage {
  return (
    QUEST_JOURNEY_STAGES.findLast((stage) => step.activityRequirements?.[stage] === "REQUIRED") ??
    "MAP"
  );
}

export type LearningPath = {
  slug: string;
  version: number;
  title: string;
  description: string;
  supportLevel?: LearningSupportLevel;
  musicalContext: { tuning: string; tonal_center: string };
  steps: LearningPathStep[];
};

function check(metric: string, label: string): PathCriterion {
  return { metric, label, operator: "EQ", value: true, unit: "boolean" };
}

const topStrings = { slug: "string_set", parameters: { strings: [1, 2, 3] } };
const fourBars = { slug: "output_length", parameters: { bars: 4 } };

// Keep published versions stable. Existing player-owned snapshots and results refer to them.
export const TRIAD_NAVIGATOR: LearningPath = {
  slug: "triad-navigator",
  version: 1,
  title: "Triad Navigator",
  supportLevel: "foundational",
  musicalContext: { tuning: "standard_tuning", tonal_center: "C" },
  description:
    "Turn three-note shapes into a four-bar guitar arrangement. Follow the notes from your first major and minor triads to a melody you can hear above the chords.",
  steps: [
    {
      slug: "build-two-triads",
      title: "Change one note",
      goal: "Turn C major into C minor on the guitar and name the note that changes.",
      connection:
        "Start with one shape. Hearing its third change gives you a way to recognize the same chord quality elsewhere on the neck.",
      instructions: [
        "Use standard tuning. Read each group of three frets from the G string to B to high E. For C major, play 5–5–3 one string at a time. The notes are C, E and G.",
        "Keep C and G in place. Lower the B-string note from fret 5 to fret 4. Play 5–4–3 and say C, E-flat and G aloud as you pick the notes of C minor.",
        "Alternate the two shapes, letting each chord ring. Name the third of each chord before you play it.",
      ],
      primarySkill: "triad_construction",
      estimatedMinutes: 4,
      questType: "KNOWLEDGE",
      reason: "DEVELOP_SKILL",
      objectiveKind: "CONSTRUCTION",
      concepts: ["chord_voicing"],
      constraints: [topStrings],
      criteria: [
        check(
          "played_both_triads",
          "Play C major and C minor with all three notes sounding in each.",
        ),
        check("named_both_thirds", "Name E as the major third and E-flat as the minor third of C."),
      ],
    },
    {
      slug: "find-three-inversions",
      title: "Find C three ways",
      goal: "Play C major in root position and both inversions, identifying each by its lowest note.",
      connection:
        "The notes you built in the first Objective stay the same. Moving a different note to the bottom gives you three places to play the chord.",
      instructions: [
        "On G, B and high E in standard tuning, play 5–5–3. Pick the G string first to hear C under E and G. This is root position.",
        "Move to 9–8–8 for E, G and C. Next try 0–1–0 for G, C and E. Zero means play the open string.",
        "Play the three shapes in a new order. Say the bass note and position each time. Listen for C in root position, E in first inversion and G in second inversion.",
      ],
      primarySkill: "chord_inversion_navigation",
      estimatedMinutes: 5,
      questType: "EXPLORATION",
      reason: "EXPLORE",
      objectiveKind: "POSITION_DISCOVERY",
      concepts: ["chord_inversion"],
      constraints: [topStrings, { slug: "fret_range", parameters: { min: 0, max: 9 } }],
      criteria: [
        {
          metric: "distinct_positions",
          operator: "GTE",
          value: 3,
          unit: "positions",
          label: "Play all three distinct C-major positions on G, B and high E.",
        },
        check("identified_each_bass_note", "Name the bass note and the inversion of each shape."),
      ],
    },
    {
      slug: "connect-the-shapes",
      supportLevel: "intermediate",
      title: "Keep two voices still",
      goal: "Connect C major to A minor in two places, moving only the note that changes.",
      connection:
        "Knowing more than one inversion lets you choose where the fingers move. Here you can hear two voices stay still while a third changes.",
      instructions: [
        "Read the frets on G, B and high E. Alternate C at 5–5–3 with A minor at 5–5–5. Only the top note moves, from G to A.",
        "Now try C at 0–1–0 and A minor at 2–1–0. The same G-to-A movement happens on the lowest of the three strings.",
        "Pick C and E in each pair to hear the common tones. Switch from C to A minor and back in both places, leaving those two notes in position.",
      ],
      primarySkill: "voice_leading",
      estimatedMinutes: 5,
      questType: "PERFORMANCE",
      reason: "APPLY_CONCEPT",
      objectiveKind: "CLEAN_REPETITIONS",
      concepts: ["chord_inversion", "chord_voicing"],
      constraints: [topStrings],
      criteria: [
        check("connected_both_pairs", "Play C to A minor and back in both positions."),
        check("held_both_common_tones", "Keep C and E in place while moving G to A in each pair."),
      ],
    },
    {
      slug: "play-one-four-five",
      supportLevel: "intermediate",
      title: "Take three chords home",
      goal: "Play I–IV–V–I in C, one triad per bar, and hear the return to the home chord.",
      connection:
        "Use your inversion choices to connect a whole progression in one small area of the neck.",
      instructions: [
        "Use G, B and high E in standard tuning. Play C at 5–5–3, F at 5–6–5 and G at 4–3–3.",
        "Count four steady beats per bar. Play C, F, G, then C again, changing chords on beat one. Choose a pace at which each change feels comfortable.",
        "Play the loop again. Say I, IV, V and I as you change, then let the final C ring.",
      ],
      primarySkill: "chord_inversion_navigation",
      estimatedMinutes: 6,
      meter: "4/4",
      questType: "PERFORMANCE",
      reason: "APPLY_CONCEPT",
      objectiveKind: "SUSTAINED_PERFORMANCE",
      concepts: ["i_iv_v_progression", "chord_inversion"],
      constraints: [topStrings],
      criteria: [
        check("played_the_four_chords_in_order", "Play the C, F, G and C triads in order."),
        check(
          "changed_on_the_downbeats",
          "Keep four beats per bar and place each change on beat one.",
        ),
      ],
    },
    {
      slug: "shape-an-accompaniment",
      supportLevel: "intermediate",
      title: "Give the chords a picking pattern",
      goal: "Turn the four-bar progression into an accompaniment with a recognizable picking pattern and a variation.",
      connection:
        "The left hand can use the same four chords. Choosing the order of the strings gives those chords a rhythmic identity.",
      instructions: [
        "On the G, B and high E strings, play C (5–5–3), F (5–6–5), G (4–3–3) and C (5–5–3). Take one bar of four beats per chord.",
        "Pick one note per beat. Try G string, B string, high E, B. Keep that order through the first three bars.",
        "Invent a different ending in bar four, such as high E, B, G, B. Play the whole accompaniment again so you can hear where it changes.",
      ],
      primarySkill: "arpeggio_sequencing",
      estimatedMinutes: 6,
      meter: "4/4",
      questType: "CREATIVE",
      reason: "CREATE",
      objectiveKind: "CREATIVE_OUTPUT",
      concepts: ["arpeggio", "i_iv_v_progression"],
      constraints: [topStrings, fourBars],
      criteria: [
        check(
          "repeated_the_picking_pattern",
          "Use the same four-beat picking pattern through C, F and G.",
        ),
        check("varied_the_final_bar", "Play a different picking order in the last bar on C."),
      ],
    },
    {
      slug: "arrange-four-bars",
      supportLevel: "intermediate",
      title: "Make the top note sing",
      goal: "Arrange four bars of C–F–G–C with a melody that you can pick out above the harmony.",
      connection:
        "Bring your earlier choices together. The inversion supplies the top note, and your picking pattern decides when the listener hears it.",
      instructions: [
        "On G, B and high E, try 5–5–3 (C), 5–6–5 (F), 4–3–3 (G) and 0–1–0 (C). Pick the high E string of each shape alone to hear G, A, G and E.",
        "Build each bar around its top note. Choose when to bring in the two lower notes and whether to strum or arpeggiate. Leave space for the melody.",
        "Play the four bars in order, then play just your top line. Listen for the same tune in both passes. You can sketch the arrangement in your Workbook if you want to keep it.",
      ],
      primarySkill: "chord_melody_playing",
      estimatedMinutes: 8,
      meter: "4/4",
      questType: "CREATIVE",
      reason: "CREATE",
      objectiveKind: "CREATIVE_OUTPUT",
      concepts: ["melody", "chord_voicing", "i_iv_v_progression"],
      constraints: [topStrings, fourBars],
      criteria: [
        check(
          "played_the_four_bar_arrangement",
          "Play four bars over C, F, G and C with your own choice of rhythm.",
        ),
        check(
          "played_the_melody_separately",
          "Play the top line by itself with the same notes and rhythm you used over the chords.",
        ),
      ],
    },
  ],
};

export const LEARNING_PATHS = [TRIAD_NAVIGATOR, FIRST_NOTES] as const;

export function getLearningPath(slug: string, version?: number) {
  return LEARNING_PATHS.find(
    (path) => path.slug === slug && (version === undefined || path.version === version),
  );
}

function templateId(path: LearningPath, step: LearningPathStep) {
  return `path_${path.slug}_${step.slug}_v${path.version}`.replaceAll("-", "_");
}

export function buildPathQuest(path: LearningPath, step: LearningPathStep, questId: string): Quest {
  return buildResolvedQuest({
    mode: "CUSTOM",
    slug: learningPathQuestSlug(path.slug, step.slug, path.version),
    templateId: templateId(path, step),
    seed: `${path.slug}/v${path.version}/${step.slug}`,
    identity: { id: questId },
    title: step.title,
    reason: step.reason,
    questType: step.questType,
    primarySkill: step.primarySkill,
    secondarySkills: [],
    requiredTechniques: [],
    concepts: step.concepts,
    constraints: step.constraints,
    estimatedMinutes: step.estimatedMinutes,
    context: path.musicalContext,
    meter: step.meter,
    objective: {
      kind: step.objectiveKind,
      summary: step.goal,
      clear_rule: "ALL_CRITERIA",
      criteria: step.criteria.map(({ metric, operator, value, unit }) => ({
        metric,
        operator,
        value,
        unit,
      })),
    },
    verification: {
      allowed_modes: ["SELF", "SESSION"],
      recommended_mode: "SELF",
      verification_required_for_clear: false,
    },
    metadata: {
      learning_path_slug: path.slug,
      learning_path_version: path.version,
      learning_path_step_slug: step.slug,
      learning_path_instructions: [...step.instructions],
      learning_path_criteria: step.criteria.map(({ metric, label }) => ({ metric, label })),
    },
  }).quest;
}

type ObjectiveIdentity = {
  slug: unknown;
  origin: unknown;
  generation_mode: unknown;
  metadata: Record<string, unknown> | null;
};

// Use the published origin and identity fields so saved Objectives survive copy and lesson edits.
export function identifyLearningPathObjective(
  quest: ObjectiveIdentity,
): { path: LearningPath; step: LearningPathStep } | null {
  const { metadata } = quest;
  if (
    quest.origin !== "QST_GEN_V1" ||
    quest.generation_mode !== "CUSTOM" ||
    !metadata ||
    typeof metadata.learning_path_slug !== "string" ||
    typeof metadata.learning_path_version !== "number"
  )
    return null;
  const path = getLearningPath(metadata.learning_path_slug, metadata.learning_path_version);
  if (!path) return null;
  const step = path.steps.find((item) => item.slug === metadata.learning_path_step_slug);
  if (
    !step ||
    metadata.template_id !== templateId(path, step) ||
    quest.slug !== learningPathQuestSlug(path.slug, step.slug, path.version)
  )
    return null;
  return { path, step };
}

export function identifyQuestObjective(quest: Pick<Quest, "identity" | "purpose" | "metadata">) {
  return identifyLearningPathObjective({
    slug: quest.identity.slug,
    origin: quest.identity.origin,
    generation_mode: quest.purpose.generation_mode,
    metadata: quest.metadata,
  });
}

export function resolvePathQuest(
  quest: Quest,
): { path: LearningPath; step: LearningPathStep } | null {
  const { metadata } = quest;
  const objective = identifyQuestObjective(quest);
  if (!objective) return null;
  const { path, step } = objective;
  // Musical instructions and assessment wording travel with the immutable Quest.
  const instructions = metadata.learning_path_instructions;
  const labels = metadata.learning_path_criteria;
  if (
    !Array.isArray(instructions) ||
    !instructions.every((item) => typeof item === "string") ||
    !Array.isArray(labels)
  )
    return null;
  const criteria = [];
  for (const criterion of quest.objective.criteria) {
    const label = labels.find((item) => item?.metric === criterion.metric)?.label;
    if (typeof label !== "string") return null;
    criteria.push({ ...criterion, label });
  }
  return {
    path,
    step: {
      ...step,
      goal: quest.objective.summary,
      instructions,
      criteria,
    },
  };
}
