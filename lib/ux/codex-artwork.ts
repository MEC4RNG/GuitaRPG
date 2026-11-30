/**
 * A fixed editorial mapping of Codex Skill IDs to illustrated atlas panels.
 *
 * Keep this deterministic and semantic: a rhythm lesson must show rhythm
 * imagery rather than a randomly assigned fretboard or harmony illustration.
 * Image panels live in public/images/studio-atlas/codex/skill-atlas.svg.
 */
export const CODEX_SKILL_ART: Readonly<Record<string, number>> = {
  scale_degree_recognition: 0,  // tonal compass
  triad_construction: 1,       // chord tones and guitar
  subdivision_control: 2,      // rhythmic cycles
  note_location: 3,            // fretboard landmarks
  interval_recognition: 4,     // interval positions
  arpeggio_sequencing: 5,      // ascending note sequence
  scale_mapping: 6,            // cartographic fretboard path
  chord_inversion_navigation: 7, // layered chord voicings
  voice_leading: 8,            // converging and diverging notes
};

export function codexSkillArtPanel(slug: string): number {
  return CODEX_SKILL_ART[slug] ?? 0;
}
