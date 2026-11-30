# DESIGN-001-F4C — Interactive musical tool presentation

Base: accepted F4B-R1 d6e15ce38cb791c0e91ff57925ca2516edce32f0 (PR #50); all six workflows passed and user approved visual review.

## Layout audit

- Compact: Scale-Degree Recognition (degree reference), Triad Construction (three-string example). Retain side-by-side desktop layout and full-width triad explorer below.
- Full width below What it is: Subdivision Control, Note Location, Scale Mapping, Interval Recognition, Chord Inversion Navigation, Voice Leading, Arpeggio Sequencing.
- Classify by reference-block kind rather than Skill name so future large tools receive space automatically. For mixed references, compact blocks remain alongside the reading panel; wide blocks span both columns below. No duplicate tool instances.
- Remove artificial reading-panel minimum height for stacked layouts; preserve established entry width, mobile landscape fretboard fit and local portrait scrolling.
- Keep existing musical algorithms, controls, audio, notation, lesson links and MEC embedded tools unchanged.

## Gates

Existing browser and unit regressions plus new full-width layout assertions for all seven wide tools at desktop, landscape and small portrait widths; retain compact scale-degree and triad desktop geometry tests. Full exact-head CI, Vercel and user visual review. No production merge, curriculum, dependency, schema or progression changes. F4D owns contextual Codex–Workbook flow.
