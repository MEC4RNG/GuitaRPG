# SU-EDU-003 — First Notes / Frère Jacques Guided Learning Path

**Status:** COMPLETE / OWNER ACCEPTED (private beta)

**Authorization:** The owner accepted SU-EDU-001, authorized SU-EDU-003 and approved the private beta authority reconciliation on 2026-12-03.

**Implementation branch:** `codex/su-edu-003-first-notes`

**Base:** `mus-003-save-codex-interactives` at `7500b45ff8ef2868750f1583148127ce73dd0c23`

**Review gate:** The owner accepted the locally validated build on 2026-12-03. A push, merge or deployment requires separate authorization.

## Baseline reconciliation

- The remote tester branch was identical to the pinned commit at reconciliation. PR #86 delivered the Quest and Workbook workspace, PR #87 patched the development dependency audit finding, and PR #88 fixed the tablet Workbook editor overflow. All three merged into the tester branch. [Verified tester branch](https://github.com/MEC4RNG/GuitaRPG/compare/7500b45ff8ef2868750f1583148127ce73dd0c23...mus-003-save-codex-interactives) · [PR #86](https://github.com/MEC4RNG/GuitaRPG/pull/86) · [PR #87](https://github.com/MEC4RNG/GuitaRPG/pull/87) · [PR #88](https://github.com/MEC4RNG/GuitaRPG/pull/88)
- Six historical release workflows completed successfully on the pinned commit. [Production scaffold CI](https://github.com/MEC4RNG/GuitaRPG/actions/runs/46964173459) · [Database contract tests](https://github.com/MEC4RNG/GuitaRPG/actions/runs/46964173447) · [Release security audit](https://github.com/MEC4RNG/GuitaRPG/actions/runs/46964173402) · [Recoverable identity integration](https://github.com/MEC4RNG/GuitaRPG/actions/runs/46964173347) · [Player data control integration](https://github.com/MEC4RNG/GuitaRPG/actions/runs/46964173393) · [UX release hardening](https://github.com/MEC4RNG/GuitaRPG/actions/runs/46964173609)
- JRN-004's draft PR #13 targets `v1-production` and remains open. Its head `e9b462e02a72d62c9fe0fe85ffdc0f5c2b576a55` is an ancestor of the verified beta through later integration. The private beta release and protected closeout have separate acceptance requirements. JRN-004 retains its original interactive review disposition and JRN-005 requires separate authorization after that closeout. [JRN-004 PR](https://github.com/MEC4RNG/GuitaRPG/pull/13) · [Tester ancestry](https://github.com/MEC4RNG/GuitaRPG/compare/e9b462e02a72d62c9fe0fe85ffdc0f5c2b576a55...7500b45ff8ef2868750f1583148127ce73dd0c23)
- The owner approved the verified tester branch as the basis for SU-EDU-003 and retained the separate JRN-004 gate. [Master Build Plan](../MASTER-BUILD-PLAN.md#private-beta-implementation-for-su-edu-003) · [Project state](../project-state.json)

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

## Local review receipt

The authority reconciliation is `d3296f1`. The implementation is `f45fede2e9bca6bed238e9f30ca5dd879257bc94`. Tests used Node.js 22.23.2, the pinned dependencies, and a separate local Supabase project on ports 55320–55327. Browser checks used the loopback production build on port 3250 with the private beta features enabled.

| Command or case | Observed result |
| --- | --- |
| `npm ci --legacy-peer-deps --no-audit --no-fund` | 458 locked packages installed. |
| `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm run test` | Passed. Vitest ran 802 passing tests in 123 files. The one opt-in live test ran separately. Lint reported the existing `rootPitchClass` unused-variable warning. |
| `npm run check` | Passed through the production build on retry after Next.js displayed the pinned-version advisory. |
| `supabase migration up --local --workdir <isolated-project>` and `supabase test db --workdir <isolated-project>` | Applied the new migration locally and passed 747 pgTAP assertions in 21 files. |
| `vitest run tests/learning-path-local-integration.test.ts` with local API, public key and Mailpit variables | Passed in 62 seconds. Verified separate Players, both paths, all four outcomes, unknown observations, Skill evidence, duplicate Result and XP protection, retained clears, and the recovered Player's original Quest. |
| `node tests/auth/recoverable-identity.local.mjs` | Passed the existing same-UUID recovery and durable-state checks with local Auth and mail. |
| `playwright test tests/e2e/workshop-flow.spec.ts tests/e2e/recoverable-identity.spec.ts --grep 'First Notes is discoverable\|guest warning, same-Player protection' --project=chromium --project=mobile-chromium --project=mobile-webkit --workers=1 --reporter=line` | 5 passed on the final build. Covers the path, audio playback, guest route return, Map/Explore/Craft, same-Quest resume, and account recovery. |
| `playwright test tests/e2e/workshop-flow.spec.ts --grep 'the Workshop gives\|a visitor can read\|a musical experiment\|the guided reference plays\|a guided Quest clear persists' --project=chromium --project=mobile-chromium --project=mobile-webkit --workers=3 --reporter=line` | 15 passed, including the starter Workbook and Workshop, persistent references, and three real timed Triad Navigator clears and revisits. |
| `playwright test tests/e2e/phase5-launch-package.spec.ts tests/e2e/workbook-persistence.spec.ts --grep 'fresh Player Profile\|creates, autosaves\|preserves chord fingering' --project=chromium --project=mobile-chromium --project=mobile-webkit --workers=2 --reporter=line` | 8 passed, covering adaptive Training and durable Workbook editing. |
| `npm run test:responsive -- --reporter=line` | 12 passed at small-phone, tablet and mobile WebKit sizes. First Notes screenshots were also reviewed at 1440×900 and 390×844. |
| `npm run test:browser-compat -- --reporter=line` | WebKit passed its public case and used the existing private case skip. The installed Firefox initially failed to launch. Both Firefox cases passed after reinstalling the pinned build and repeating `playwright test tests/e2e/browser-compatibility.spec.ts --project=firefox --workers=1 --reporter=line`. |
| `npm run test:accessibility -- --reporter=line` | 12 passed. The authenticated `/generate` action-button contrast failure reproduced on the untouched tester commit and the final implementation using `playwright test tests/e2e/accessibility.spec.ts --grep 'authenticated practice surfaces' --project=chromium --workers=1 --reporter=line`. First Notes passed its own automated accessibility and overflow checks. |
| `npm run security:scan`, `npm run security:scan-browser`, `npm run security:audit` | Passed. The production npm audit has zero high or critical findings and one moderate Next.js dependency entry. |

The three committed First Notes MP3s were decoded in Chromium. Their note orders are E4/E4, E4/F♯4/E4/F♯4 and E4/F♯4/G♯4/E4 played twice. The authored tablature matches those recordings and keeps the opening on high E.

The `/generate` contrast finding and pinned Next.js advisory are baseline release considerations. The release and database checks in this receipt are local to the milestone, with zero added spend.

## Owner acceptance

On 2026-12-03, the owner confirmed that they reviewed and approve SU-EDU-003 after the local First Notes build at `86023e9d11a72033d4fbb638dd3984b3c9d913a9` was made available for review. This closes the local private beta milestone. The same message explicitly authorized SU-TRN-001 to build the Practice Routines workspace and integrate it with First Notes.
