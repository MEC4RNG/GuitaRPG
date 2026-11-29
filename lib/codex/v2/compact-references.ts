export const referenceScaleDegrees = [
  { pitch: "C", degree: 1, role: "Tonic — home", midi: 60 },
  { pitch: "D", degree: 2, role: "Supertonic", midi: 62 },
  { pitch: "E", degree: 3, role: "Mediant", midi: 64 },
  { pitch: "F", degree: 4, role: "Subdominant", midi: 65 },
  { pitch: "G", degree: 5, role: "Dominant", midi: 67 },
  { pitch: "A", degree: 6, role: "Submediant", midi: 69 },
  { pitch: "B", degree: 7, role: "Leading tone", midi: 71 },
] as const;

export const referenceTriadVoicings = [
  {
    id: "c-major",
    label: "C major",
    quality: "Major",
    inversion: "Root position",
    frets: [5, 5, 3],
    notes: ["C4", "E4", "G4"],
    degrees: ["1", "3", "5"],
    explanation: "C–E–G. The major third is E, four semitones above C.",
  },
  {
    id: "c-minor",
    label: "C minor",
    quality: "Minor",
    inversion: "Root position",
    frets: [5, 4, 3],
    notes: ["C4", "E♭4", "G4"],
    degrees: ["1", "♭3", "5"],
    explanation: "C–E♭–G. Only the third moves down a semitone; C and G stay.",
  },
  {
    id: "f-first",
    label: "F major",
    quality: "Major",
    inversion: "First inversion",
    frets: [2, 1, 1],
    notes: ["A3", "C4", "F4"],
    degrees: ["3", "5", "1"],
    explanation: "A–C–F is F major in first inversion: the third, A, is the lowest note.",
  },
] as const;

export const referenceSubdivisions = [
  { id: "quarter", label: "Quarter", count: 1, spoken: ["1"] },
  { id: "eighth", label: "Eighth", count: 2, spoken: ["1", "&"] },
  { id: "triplet", label: "Triplet", count: 3, spoken: ["1", "trip", "let"] },
  { id: "sixteenth", label: "Sixteenth", count: 4, spoken: ["1", "e", "&", "a"] },
] as const;
