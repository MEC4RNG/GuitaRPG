# SU-EDU-003 — First Notes / Frère Jacques Guided Learning Path

**Status:** IN PROGRESS

**Authorization:** The owner accepted SU-EDU-001, authorized SU-EDU-003 and approved the private beta authority reconciliation on 2026-12-03.

**Implementation branch:** `codex/su-edu-003-first-notes`

**Base:** `mus-003-save-codex-interactives` at `7500b45ff8ef2868750f1583148127ce73dd0c23`

**Review gate:** Local implementation and validation, followed by owner review. A push, merge, deployment or the start of SU-TRN-001 requires separate authorization.

## Baseline reconciliation

- The remote tester branch was identical to the pinned commit at reconciliation. PR #86 delivered the Quest and Workbook workspace, PR #87 patched the development dependency audit finding, and PR #88 fixed the tablet Workbook editor overflow. All three merged into the tester branch. [Verified tester branch](https://github.com/MEC4RNG/GuitaRPG/compare/7500b45ff8ef2868750f1583148127ce73dd0c23...mus-003-save-codex-interactives) · [PR #86](https://github.com/MEC4RNG/GuitaRPG/pull/86) · [PR #87](https://github.com/MEC4RNG/GuitaRPG/pull/87) · [PR #88](https://github.com/MEC4RNG/GuitaRPG/pull/88)
- Six historical release workflows completed successfully on the pinned commit. [Production scaffold CI](https://github.com/MEC4RNG/GuitaRPG/actions/runs/46964173459) · [Database contract tests](https://github.com/MEC4RNG/GuitaRPG/actions/runs/46964173447) · [Release security audit](https://github.com/MEC4RNG/GuitaRPG/actions/runs/46964173402) · [Recoverable identity integration](https://github.com/MEC4RNG/GuitaRPG/actions/runs/46964173347) · [Player data control integration](https://github.com/MEC4RNG/GuitaRPG/actions/runs/46964173393) · [UX release hardening](https://github.com/MEC4RNG/GuitaRPG/actions/runs/46964173609)
- JRN-004's draft PR #13 targets `v1-production` and remains open. Its head `e9b462e02a72d62c9fe0fe85ffdc0f5c2b576a55` is an ancestor of the verified beta through later integration. The private beta release and protected closeout have separate acceptance requirements. JRN-004 retains its original interactive review disposition and JRN-005 requires separate authorization after that closeout. [JRN-004 PR](https://github.com/MEC4RNG/GuitaRPG/pull/13) · [Tester ancestry](https://github.com/MEC4RNG/GuitaRPG/compare/e9b462e02a72d62c9fe0fe85ffdc0f5c2b576a55...7500b45ff8ef2868750f1583148127ce73dd0c23)
- The owner approved the verified tester branch as the basis for SU-EDU-003. The Master Build Plan and machine-readable state identify SU-EDU-003 as the sole active implementation milestone and retain the separate JRN-004 gate. [Master Build Plan](../MASTER-BUILD-PLAN.md#private-beta-implementation-for-su-edu-003) · [Project state](../project-state.json)

## Objective

Guide a new or returning guitarist from clean individual notes through a steady pulse, a recognizable melody, and an intentional variation. Preserve the standard-tuning high E opening of Frère Jacques, `0–2–4–0`. Reuse First Notes, its playable references and tablature, the Frère Jacques Workbook and Workshop tutorial, and the existing Learning Path, Quest, Session, Result and Skill infrastructure.

| Step | Musical objective |
| --- | --- |
| Your First Clean Notes | Make the open, second-fret and fourth-fret notes ring cleanly. |
| Find a Steady Pulse | Place notes evenly against a count. |
| Play Frère Jacques | Play the four-note opening in order with a steady pulse. |
| Make the Phrase Your Own | Make an intentional change while keeping the phrase recognizable. |

Each step declares one canonical Primary Skill and uses existing musical concepts and constraints. Map explains the goal and offers playable references, Explore provides focused practice, and Craft applies the skill. The saved Quest carries explicit musical criteria, supports self-assessment and tells the Player what to try next. Chord instruction is unnecessary for these activities.

## Authored content

| Stable step slug | Primary Skill | Practice and reference |
| --- | --- | --- |
| `your-first-clean-notes` | `finger_placement` | Open, second-fret and fourth-fret high E, with the original open-string, fretted-note and melody clips. |
| `find-a-steady-pulse` | `subdivision_control` | Alternate open and fret 2 across two counts of four, using the original fretted-note clip. |
| `play-frere-jacques` | `scalar_sequence_execution` | Play the existing high-E `0–2–4–0` opening twice, using the starter Workbook tab and recording. |
| `make-the-phrase-your-own` | `note_location` | Keep `0–2–4` and the pulse, then choose fret 2 or 4 for the last beat. The original phrase is the listening reference. |

The versioned path is `first-notes` v1. Concepts are `melody`, `quarter_note_subdivision`, and `eighth_note_subdivision`. Constraints use `string_set` for high E, `fret_range` for frets 0–4 (0–2 for the pulse step), and `variation_count` for the final step. Tempo is self-paced. The First Notes lessons, Frère Jacques starter Workbook and Workshop remain linked from the path.

### Persistence and evidence

The path uses the existing Player Quest uniqueness, Journey, Session and Result repositories. An earlier clear stays visible after later sessions. The shared completion contract requires 60 active seconds and both authored musical observations for a clear. Migration `20261203000000_su_edu_003_first_notes_evidence.sql` qualifies First Notes v1 Skill evidence using actual criterion observations. A timed attempt with both observations unknown records exposure. Its Skill proficiency and confidence receive no evidence from that attempt. The formulas, XP eligibility, and historical progression records follow their existing contracts.

`buildLearningPathTrainingContext` exposes path and step identities, Player progress, canonical Skill IDs, recording IDs, existing goals and readiness, and authored reinforcement. The path links directly to adaptive Training.

## Contracts and acceptance

- Preserve [the Quest lifecycle and workspace](../architecture/QST-005-mec-quest-lifecycle-workspace-contract.md), [Player-owned Workbook architecture](../architecture/JRN-000-player-owned-journal-workbook-architecture.md), and the established guided path rules. [PATH-001](PATH-001-guided-skills-map.md) · [PATH-002](PATH-002-guided-quest-references.md) · [PATH-003](PATH-003-quest-workspace.md)
- Use stable versioned path, step and Quest identities. Keep per-Player progress, resume and revisit available, and count a previous clear even after subsequent attempts. Keep both paths accessible to guests and recoverable Players and use declared experience and learning direction for recommendations. Preserve Triad Navigator data and existing saved snapshots.
- At least 60 active practice seconds and the authored musical criteria are required for a clear. Use the existing `ABANDONED`, `ATTEMPTED`, `PARTIAL` and `CLEARED` outcomes, including valid SELF evidence and unknown evidence where applicable. Preserve idempotent Result processing, Skill evidence, historical progress and the separation of XP, proficiency, confidence and readiness. [Session runtime](SES-001.md) · [Completion and evidence](../architecture/EVD-001-completion-evidence-contract.md) · [Progression](../architecture/PROG-001-progression-contract.md)
- Expose stable path and step identities, Skills, references, and reinforcement guidance for future Practice Routines. Reuse existing Player goals, readiness and adaptive Training, and link from the Learning Path to Training. SU-TRN-001 owns the future routine builder.
- Verify formatting, lint, TypeScript, units, production build, applicable database and integration checks, and desktop and mobile browser behavior. Cover guest and recoverable Players, audio, saved Quests, active time, non-clear and clear Results, Skill evidence, duplicate submission protection, resume and revisit, and regressions in the Workbook, Training and Triad Navigator.

The implementation receipt must list branch and commit references, the musical content and acceptance evidence, exact test results and open limitations. The review gate requires owner acceptance. Added spending is zero. Production database changes, deployment, merge, remote push and destructive operations are outside this milestone authorization.
