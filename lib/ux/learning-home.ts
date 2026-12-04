import { learningPathHref } from "@/lib/learning-paths/href";
import { readLearningFocus } from "@/lib/onboarding/learning-preferences";
import type { ProfileSnapshot } from "@/lib/profile/repository";
import type { HomeOverview } from "./home-overview";

type PlayerHome = Extract<HomeOverview, { kind: "player" }>;
type Direction = { title: string; detail: string; label: string; href: string };

const firstNote: Direction = {
  title: "Play your first notes",
  detail: "Start with one string. Play clean notes, find a steady pulse, and try a short melody.",
  label: "Play Your First Melody",
  href: learningPathHref("first-notes"),
};

const firstMelody: Direction = {
  title: "Play a melody on one string",
  detail:
    "Play the opening of Frère Jacques with three notes. Listen first, then follow the fret numbers at your own pace.",
  label: "Play a short melody",
  href: learningPathHref("first-notes", "play-frere-jacques"),
};

export function learningDirection(
  profile: Pick<ProfileSnapshot, "experienceBackground" | "goals">,
): Direction {
  const focus = readLearningFocus(profile.goals);
  const beginner = profile.experienceBackground === "NEW_TO_GUITAR";
  switch (focus) {
    case "quests":
      return {
        title: "Find a Quest to play",
        detail: "Generate a guitar challenge, then decide whether to save it or start playing.",
        label: "Quick Quest",
        href: "/generate",
      };
    case "songs":
      if (beginner)
        return {
          ...firstNote,
          title: "Work toward your first tune",
          detail:
            "Start with clean notes and work up to the opening of Frère Jacques on one string.",
        };
      if (profile.experienceBackground !== "EXPERIENCED") return firstMelody;
      return {
        title: "Arrange a melody you know",
        detail:
          "Hum a phrase from a song you like. In the Triad Construction explorer, try two chord voicings underneath it and listen for the one you prefer.",
        label: "Explore triads",
        href: "/codex/skills/triad_construction",
      };
    case "fretboard":
      if (beginner)
        return {
          ...firstNote,
          title: "Find your first notes on the neck",
          detail:
            "Start with an open string, then move one finger to hear how a fret changes its pitch.",
        };
      return {
        title: "Find a new route across the neck",
        detail:
          "Choose a small scale shape in the Codex and make a phrase from three nearby notes.",
        label: "Explore scale mapping",
        href: "/codex/skills/scale_mapping",
      };
    case "writing":
      if (beginner)
        return {
          ...firstNote,
          title: "Make a tune your own",
          detail:
            "Learn a four-note phrase, then change its ending. You can write your version in a Workbook.",
        };
      return {
        title: "Give a musical idea a page",
        detail:
          "Open a Workbook, write a short phrase in tab, and make a second version with a different ending.",
        label: "Open your Workbooks",
        href: "/workbooks",
      };
    case "foundations":
      return beginner || profile.experienceBackground === "UNSPECIFIED"
        ? firstNote
        : {
            title: "Revisit the notes on your fretboard",
            detail:
              "Pick a note, find it on two strings, and use the Note Location reference to check it.",
            label: "Explore note location",
            href: "/codex/skills/note_location",
          };
  }
  if (beginner) return firstNote;
  if (profile.experienceBackground === "SOME_EXPERIENCE") {
    return {
      title: "Build on a skill you know",
      detail:
        "Pick one part of your playing you want to develop. Open its reference and try an exercise at a comfortable pace.",
      label: "Explore your Skills",
      href: "/skills",
    };
  }
  if (profile.experienceBackground === "EXPERIENCED") {
    return {
      title: "Choose a practice target",
      detail:
        "Open Training to choose a focus for your next session. As you record practice, your recommendations can draw on it.",
      label: "Open Training",
      href: "/training",
    };
  }
  return {
    title: "Where would you like to start?",
    detail: "Choose what you want from the guitar, or go straight to a playable Quest.",
    label: "Choose a learning focus",
    href: "/profile#profile-learning-title",
  };
}

export function hasStarterDashboard(home: PlayerHome) {
  return (
    home.action.kind === "quick" &&
    home.preferences?.initialized === true &&
    home.recentQuests?.length === 0 &&
    home.workbooks !== null &&
    !home.workbooks.some((book) => book.kind === "WORKBOOK") &&
    home.progress !== null &&
    home.progress.totalPracticeSeconds === 0 &&
    home.progress.progress.practiceXp === 0
  );
}

export function homeLearningMode(
  home: Pick<PlayerHome, "learningPath"> & {
    preferences: Pick<ProfileSnapshot, "initialized" | "experienceBackground" | "goals"> | null;
  },
) {
  if (home.learningPath) return "path";
  const profile = home.preferences;
  if (!profile?.initialized) return "independent";

  const focus = readLearningFocus(profile.goals);
  const isBeginner =
    profile.experienceBackground === "NEW_TO_GUITAR" ||
    (profile.experienceBackground === "UNSPECIFIED" && focus === "foundations");
  return isBeginner && focus !== "quests" ? "beginner" : "independent";
}
