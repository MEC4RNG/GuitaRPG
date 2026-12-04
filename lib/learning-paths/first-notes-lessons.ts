export const firstNotesLessons = [
  {
    slug: "open",
    name: "Open string",
    title: "Play your first note",
    intro:
      "An open string makes a note all by itself. You only need your picking hand for this one.",
    steps: [
      "Sit with the guitar body resting on your leg and the neck pointing to the side. Find the thinnest string.",
      "Leave the neck hand relaxed. Use a fingertip or a pick to pluck just that string once.",
      "Let the sound fade. Pluck it again, a little more softly, and listen to the difference.",
    ],
    frets: [0, 0],
    listen: "Two open-string plucks",
    next: "Try a fretted note",
  },
  {
    slug: "fret",
    name: "Fretted note",
    title: "Make the note go higher",
    intro:
      "The thin metal strips across the neck are frets. You change the note by holding a string against one of them.",
    steps: [
      "On the thinnest string, count two metal frets from the headstock, where the tuning pegs are.",
      "Put one fingertip in the space just before the second metal fret, on the headstock side. Press lightly and pluck the string.",
      "Lift your finger and pluck again. Alternate open, fretted, open, fretted. If it buzzes, move closer to the metal strip.",
    ],
    frets: [0, 2, 0, 2],
    listen: "Open string and second fret",
    next: "Try a short melody",
  },
  {
    slug: "melody",
    name: "First melody",
    title: "Play the opening of Frère Jacques",
    intro: "The first two phrases of this traditional tune use just three notes on one string.",
    steps: [
      "Use the thinnest string. Play it open, then at fret 2, then fret 4, then open again.",
      "Play one note for each count: one, two, three, four. Repeat that same phrase once.",
      "Try it slowly without the example. Then change the final note and listen to the ending you made.",
    ],
    frets: [0, 2, 4, 0],
    listen: "Opening phrase, played twice",
    next: "",
  },
] as const;
