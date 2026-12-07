import type { ConstraintRequest } from "@/lib/quest/generator/types";

import type { LearningPath, LearningPathStep } from "./catalog";

const highE: ConstraintRequest = { slug: "string_set", parameters: { strings: [1] } };
const firstFourFrets: ConstraintRequest = { slug: "fret_range", parameters: { min: 0, max: 4 } };

function check(metric: string, label: string): LearningPathStep["criteria"][number] {
  return { metric, label, operator: "EQ", value: true, unit: "boolean" };
}

export const FIRST_NOTES: LearningPath = {
  slug: "first-notes",
  supportLevel: "beginner",
  version: 1,
  title: "Play Your First Melody",
  description:
    "Start with the thinnest string, find a steady beat, and play a melody with an ending of your own.",
  musicalContext: { tuning: "standard_tuning", tonal_center: "E" },
  steps: [
    {
      slug: "your-first-clean-notes",
      title: "Your First Clean Notes",
      goal: "Make the open, second-fret and fourth-fret notes ring clearly on the high E string.",
      connection: "Clear individual notes make a melody easier to hear and easier to play.",
      instructions: [
        "Find the high E, the thinnest string. Pluck it with a pick or fingertip and listen as it rings.",
        "Put a fingertip just behind the metal strip for fret 2. Pluck and adjust your finger or pressure until the note rings clearly. Try the same at fret 4.",
        "Play each of the three notes separately. Lift your hand and find both fretted notes again.",
      ],
      primarySkill: "finger_placement",
      estimatedMinutes: 4,
      questType: "TECHNIQUE",
      reason: "DEVELOP_SKILL",
      objectiveKind: "CLEAN_REPETITIONS",
      activityRequirements: { MAP: "REQUIRED", EXPLORE: "OPTIONAL", CRAFT: "OPTIONAL" },
      concepts: ["melody"],
      constraints: [highE, firstFourFrets],
      criteria: [
        check(
          "clean_individual_notes",
          "Make the open high E, fret 2 and fret 4 each ring clearly.",
        ),
        check(
          "repeat_clean_fretted_notes",
          "Lift your finger, then find and play both fretted notes cleanly again.",
        ),
      ],
      guide: {
        activities: {
          map: "Hear the open string and the fretted notes. Follow the numbers on the top line of the tab.",
          explore:
            "Move one fingertip a little closer to the fret and compare the sound. Use the lightest pressure that gives you a clear note.",
          craft:
            "Make a three-note sound check of your own using the open string, fret 2 and fret 4.",
        },
        reinforcement: {
          id: "clean-note-reset",
          instruction: "Pluck, lift and reset at fret 2 three times, then do the same at fret 4.",
        },
        next: { kind: "STEP", stepSlug: "find-a-steady-pulse" },
        lessonPart: "open",
      },
    },
    {
      slug: "find-a-steady-pulse",
      title: "Find a Steady Pulse",
      goal: "Play one note per beat through two counts of four.",
      connection:
        "An even pulse gives you time to move your fretting hand and helps a listener follow the tune.",
      instructions: [
        "Tap four evenly spaced beats. Count one, two, three, four and then start at one again.",
        "Pluck the open high E on each count. Try saying ‘and’ halfway between the beat numbers while keeping one pluck on each number.",
        "When the count feels steady, play open, fret 2, open, fret 2. Repeat that pattern once while keeping the count going.",
      ],
      primarySkill: "subdivision_control",
      estimatedMinutes: 4,
      meter: "4/4",
      questType: "TECHNIQUE",
      reason: "DEVELOP_SKILL",
      objectiveKind: "CLEAN_REPETITIONS",
      activityRequirements: { MAP: "REQUIRED", EXPLORE: "RECOMMENDED", CRAFT: "OPTIONAL" },
      concepts: ["quarter_note_subdivision", "eighth_note_subdivision"],
      constraints: [highE, { slug: "fret_range", parameters: { min: 0, max: 2 } }],
      criteria: [
        check("place_notes_on_counts", "Play one note on each beat number in two counts of four."),
        check(
          "continue_pulse_through_fret_changes",
          "Keep the beat even while alternating open and fret 2, including when four returns to one.",
        ),
      ],
      guide: {
        activities: {
          map: "Tap along with the two-pitch recording and listen for the space between notes.",
          explore:
            "Try the open string first. Compare it with alternating frets and listen for any gaps when your finger moves.",
          craft:
            "Choose your own four notes from open and fret 2, then repeat them over eight steady beats.",
        },
        reinforcement: {
          id: "open-string-count-of-eight",
          instruction:
            "Play the open high E for eight even counts, then try the same count with fret changes.",
        },
        next: { kind: "STEP", stepSlug: "play-frere-jacques" },
        lessonPart: "fret",
      },
    },
    {
      slug: "play-frere-jacques",
      title: "Connect Your Notes",
      goal: "Play the four-note opening twice in order with a steady pulse.",
      connection:
        "The notes climb from the open string and return to it, giving the phrase its shape.",
      instructions: [
        "Listen to the opening. Follow open, fret 2, fret 4, open on the high E string.",
        "Play each note slowly. Then give each note one beat at a pace you can keep steady.",
        "Play the four-note phrase twice in a row. Compare what you hear with the recording.",
      ],
      primarySkill: "scalar_sequence_execution",
      estimatedMinutes: 5,
      meter: "4/4",
      questType: "PERFORMANCE",
      reason: "APPLY_CONCEPT",
      objectiveKind: "SUSTAINED_PERFORMANCE",
      activityRequirements: { MAP: "REQUIRED", EXPLORE: "RECOMMENDED", CRAFT: "OPTIONAL" },
      concepts: ["melody", "quarter_note_subdivision"],
      constraints: [highE, firstFourFrets],
      criteria: [
        check("play_opening_notes_in_order", "Play 0–2–4–0 on the high E string twice in order."),
        check(
          "keep_even_opening_pulse",
          "Give each note one beat and keep the pulse steady across both phrases.",
        ),
      ],
      guide: {
        activities: {
          map: "Listen for the three rising notes and the return to open E while following the same tab used in the starter Workbook.",
          explore:
            "Loop the movement from fret 2 to fret 4 to open before adding the first note back in.",
          craft: "Count yourself in, then play the two phrases from memory at a comfortable tempo.",
        },
        reinforcement: {
          id: "opening-phrase-slow-loop",
          instruction: "Loop the first four notes slowly, leaving one full beat for each note.",
        },
        next: { kind: "STEP", stepSlug: "make-the-phrase-your-own" },
        lessonPart: "melody",
      },
    },
    {
      slug: "make-the-phrase-your-own",
      title: "Play Your First Melody",
      goal: "Change the last note intentionally while keeping the opening and pulse recognizable.",
      connection:
        "Keeping the first three notes and the pulse lets you hear how one pitch changes the ending.",
      instructions: [
        "Play the original opening once. The notes are open, fret 2, fret 4 and open again.",
        "Choose fret 2 or fret 4 for your new final note. Keep the first three notes and play one note per beat.",
        "Play the original and your new ending back to back. Listen for how the last note makes the two versions feel different.",
      ],
      primarySkill: "note_location",
      estimatedMinutes: 5,
      meter: "4/4",
      questType: "CREATIVE",
      reason: "CREATE",
      objectiveKind: "CREATIVE_OUTPUT",
      activityRequirements: { MAP: "RECOMMENDED", EXPLORE: "RECOMMENDED", CRAFT: "REQUIRED" },
      concepts: ["melody", "quarter_note_subdivision"],
      constraints: [highE, firstFourFrets, { slug: "variation_count", parameters: { count: 1 } }],
      criteria: [
        check(
          "play_original_and_intentional_ending",
          "Play the original, then play your chosen ending on fret 2 or fret 4.",
        ),
        check(
          "preserve_opening_and_pulse",
          "Keep 0–2–4 as the first three notes and give all four notes one beat in both versions.",
        ),
      ],
      guide: {
        activities: {
          map: "Listen to the final open note in the recording. Use it as the reference for one deliberate pitch change.",
          explore:
            "Try the original followed by fret 2 as the last note. Then try fret 4 and pick the ending you prefer.",
          craft:
            "Play and repeat your choice. Add the four fret numbers and a short note about your choice to a Workbook page if you want to keep it.",
        },
        reinforcement: {
          id: "compare-two-phrase-endings",
          instruction:
            "Alternate the original and your chosen ending while counting four steady beats per phrase.",
        },
        next: { kind: "TRAINING" },
        lessonPart: "melody",
      },
    },
  ],
};
