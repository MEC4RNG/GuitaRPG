export const GET_READY_HREF = "/learn/get-ready-to-play";

export const getReadyTopics = {
  "get-to-know-your-guitar": "Get to Know Your Guitar",
  "get-comfortable": "Get Comfortable",
  "tune-your-guitar": "Tune Your Guitar",
  "prepare-your-hands": "Prepare Your Hands",
  "read-guitar-tablature": "Read Guitar Tablature",
  "use-a-metronome": "Use a Metronome",
} as const;

export type GetReadyTopic = keyof typeof getReadyTopics;

export type InstructionalImage = {
  src: string;
  alt: string;
  width: number;
  height: number;
  caption?: string;
};

export type GetReadyInstruction = {
  id?: string;
  title: string;
  summary: string;
  steps?: readonly string[];
  illustrations?: readonly InstructionalImage[];
};

export const getReadyInstructions = {
  "get-comfortable": [
    {
      title: "Develop good habits early",
      summary:
        "Practice clear notes, relaxed hands and controlled movement before adding speed. Comfortable, efficient movements are easier to repeat and can save you from having to retrain them later.",
    },
    {
      id: "support-the-guitar",
      title: "Support the guitar",
      summary:
        "Sit on a stable chair with your feet supported. Let your leg, body or strap support the guitar so your fretting hand is free to move. Try an angle where you can reach the frets without leaning or bending your wrist sharply. Let your shoulders settle and adjust the guitar if tension builds.",
    },
    {
      id: "seated-without-a-strap",
      title: "Play seated without a strap",
      summary:
        "Try raising your fretting-side foot by about six inches. A height of six to eight inches may suit you depending on your body, chair and guitar. Adjust the height and neck angle if you feel tension or discomfort.",
      steps: [
        "If you play right-handed, set your left foot on a stable guitar footstool, a firm yoga block or another secure, non-slip support. Reverse sides if you play left-handed.",
        "Rest the waist of the guitar on the raised thigh and let the neck angle comfortably upward. Keep your shoulders and wrists relaxed. Your leg and torso should support the guitar while your fretting hand moves freely.",
        "To keep both feet on the floor, try a purpose-made guitar support or a stable guitar cushion that lifts the instrument from the thigh. Check that the guitar rests securely and your hands can move comfortably.",
      ],
    },
    {
      id: "seated-and-standing-with-a-strap",
      title: "Compare seated and standing positions",
      summary:
        "A similar guitar height and neck angle can help your hands make familiar movements in either position. What feels comfortable varies with the player and instrument.",
      steps: [
        "Sit with the guitar in a comfortable playing position.",
        "Adjust the strap so it supports the guitar at that height.",
        "Stand up while wearing the strap.",
        "Notice how much the guitar height or neck angle changes.",
        "Adjust the strap and compare again until the two positions feel reasonably consistent.",
      ],
    },
  ],
  "prepare-your-hands": [
    {
      id: "fret-a-clean-note",
      title: "Fret a clean note",
      summary:
        "Use your fingertip just behind the fret on the headstock side. Rest your thumb lightly where it helps you reach comfortably, often behind the neck.",
      steps: [
        "Pluck the note, then ease your pressure until it starts to buzz. Add just enough pressure to make it ring again.",
        "Let the pressure go between notes. Keep your fingers near the strings when you can and notice if your thumb, wrist or shoulder starts to tense. Pause, release your grip and adjust before trying again.",
      ],
    },
    {
      id: "pluck-with-a-relaxed-hand",
      title: "Pluck with a relaxed hand",
      summary:
        "Hold the pick lightly between your thumb and the side of your index finger. Leave enough of the tip showing to pass across the string. Let your wrist and hand stay loose and try a small, controlled movement.",
      steps: [
        "Try a fingertip instead if you prefer. Start with your thumb on a thicker string or your index finger on the thinnest string.",
      ],
    },
  ],
  "use-a-metronome": [
    {
      title: "Find a comfortable pulse",
      summary:
        "Set a metronome to a pace you can follow comfortably. Each click marks a beat. Count a few clicks before playing and let the next click guide the next beat.",
      steps: [
        "Tap or count along for a few beats. Then try playing one note on each click.",
        "If the beat feels rushed or your hands tighten, slow down and try again. Raise the tempo gradually when the notes and the pulse feel steady.",
      ],
    },
  ],
} as const satisfies Partial<Record<GetReadyTopic, readonly GetReadyInstruction[]>>;

export function getReadyTopicHref(topic: GetReadyTopic) {
  return `${GET_READY_HREF}#${topic}`;
}

const firstMelodyTopics = new Map<string, GetReadyTopic>([
  ["your-first-clean-notes", "prepare-your-hands"],
  ["find-a-steady-pulse", "read-guitar-tablature"],
  ["play-frere-jacques", "read-guitar-tablature"],
  ["make-the-phrase-your-own", "read-guitar-tablature"],
]);

export function firstMelodyReadyTopic(stepSlug: string): GetReadyTopic | undefined {
  return firstMelodyTopics.get(stepSlug);
}
