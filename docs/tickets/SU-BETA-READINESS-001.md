# SU-BETA-READINESS-001 — M3 private beta readiness checklist

**Current decision — Hold invitations.** The owner accepted the M2 staging verification and, on December 4, 2026, the M3 hosted Workbook recovery and tenant-isolation results for `7468a94`. The pre-beta gates below remain open for the participant rollout. A participant endpoint, release scope, and invitations require a separate owner decision. [M3 staging acceptance](../../../su-int-001-evidence/m3/M3-HOSTED-WORKBOOK-AND-ISOLATION.md#owner-acceptance)

The technical starting point is commit `7468a945da77bb3b56705c52ec4b906c2d204f85` on `codex/su-int-001-learning-foundation`. Vercel verified it in a protected Preview backed by `guitarpg-staging` (`vwvuaasgczsmeskhjrsb`). The M2 smoke test verified a real guest clear, a fresh passwordless email on the same Preview host, and recovery of the original Player and Objective. [Protected owner Preview](https://guitarpg-git-codex-su-int-001-le-ffcf9c-pauls-projects-c365bf51.vercel.app/learn/paths/first-notes) · [Vercel deployment](https://vercel.com/pauls-projects-c365bf51/guitarpg/CzMcawoXH9GCvYWrfX4WuxbPzgbb) · [M2 receipt](../../../su-int-001-evidence/m2/SU-INT-001-M2.md)

## Before invitations

### G01 — Consolidated candidate

**Participant proposal prepared for review.** The integrated SHA, protected owner origin, staging project, and 27 of 27 staging migrations were verified in M2. The participant build, deployment, and database ref remain open. [G01 and G07 proposal](SU-BETA-READINESS-001-PREVIEW.md#g01--candidate-and-staging-database) · [Local validation receipt](../../../su-int-001-evidence/SU-INT-001.md) · [M2 receipt](../../../su-int-001-evidence/m2/SU-INT-001-M2.md)

- [ ] Pin the exact separately designated participant SHA, HTTPS origin, environment, staging database and effective feature flags. Attach the matching checks and the prior verified deployment or access withdrawal procedure. Recheck the affected gates for any candidate or environment change.

### G02 — Owner experience review

**Open.** M2 establishes the hosted technical flow. The owner’s guided-learning and Codex experience review remains a separate decision.

- [ ] Walk the actual desktop and phone experience. Check Dashboard entry and resume, Get Ready to Play, the first three Map clears, the final Craft variation, direct next Objective and revisit links, Quest Library separation, contextual reference toggling, and Workbook save and reopen. Record owner acceptance of Guided Learning and Codex remediation and disposition any outstanding feedback.

### G03 — Identity and persistence

**Staging Workbook recovery accepted.** M2 verified the original Player, Journey, and saved Objective clear after a fresh email sign-in. M3 verified that a fresh sign-in after sign-out restored the same staging Player and its exact private Workbook page, including the note and fret-7 tablature after a full reload. Participant-target validation remains open. [M2 receipt](../../../su-int-001-evidence/m2/SU-INT-001-M2.md) · [M3 hosted check receipt](../../../su-int-001-evidence/m3/M3-HOSTED-WORKBOOK-AND-ISOLATION.md)

- [ ] On the exact participant target, confirm that the planned email configuration can deliver to an authorized synthetic mailbox representative of the cohort. Verify the same-host callback, same-Player recovery, and successful reopening of the saved Objective and Workbook after sign-out. Record results with account identifiers and email links omitted.

### G04 — Security and privacy

**Staging tenant isolation accepted.** The protected owner Preview denied access without Vercel authentication. On its staging backend, a second synthetic guest could read its own page. Seven exact reads of the first Player’s records returned no rows, and three normal writes against those records were rejected. The owner’s saved fixture stayed unchanged. Participant-target isolation and access, credential checks, privacy, deletion, and support evidence remain open. [M3 hosted check receipt](../../../su-int-001-evidence/m3/M3-HOSTED-WORKBOOK-AND-ISOLATION.md)

- [ ] Verify denial of cross-tenant reads and writes for Objectives, Workbooks, and private records using two separately authorized synthetic Players on the participant target. Verify signed-out access controls and exercise the approved deletion and support process.
- [ ] Run the repository credential checks for the exact candidate and inspect the built client and evidence for secret exposure. Record the check results.
- [ ] Approve the privacy notice, opt-in and withdrawal process, support contact, data access, retention, and deletion handling. Use pseudonyms, keep contact information under owner control, and redact screenshots with explicit consent. Keep credentials, email links and codes out of evidence. Keep recording and telemetry disabled by default.

### G05 — Regression and browser coverage

**Open with recorded local results.** `npm run check` passed with 812 tests. The local database passed 747 assertions, and all 13 accessibility checks passed. A fresh pinned Firefox installation passed 16 selected cases after the original cache’s Windows launch failure. The matched WebKit comparison reproduced prefetch cancellations in both parent and integrated builds while all normal navigation controls completed without error. Two arpeggio playback assertions failed on Windows WebKit, where Web Audio was unavailable. The pinned Next.js advisory was still present on the successful build retry. [Local validation and diagnostics](../../../su-int-001-evidence/SU-INT-001.md)

- [ ] Record the required participant browser and device matrix. Verify core flows and audio on a physical Safari device if the cohort includes Safari, and confirm target keyboard, small-phone, and landscape behavior. The owner can explicitly restrict the cohort and document any browser exclusion before invitations.
- [ ] Disposition the pinned Next.js advisory against the proposed participant deployment. Resolve confirmed critical or high-severity security, privacy, data-loss, account recovery, accessibility or core-loop blockers before go.

### G06 — Musical accuracy

**Open.** The M2 timed clear verifies the persistence and completion workflow with synthetic observations.

- [ ] Play and listen to every example in the proposed participant scope on a physical guitar. Record reviewer, example/version and date. Check pitch, timing, rhythm, chord names, fingering, tab and audio correspondence, and instruction clarity. Confirm the simple Map criteria and final Craft variation. Label synthetic tracks and self-reported completion accurately.

### G07 — Publication scope

**Participant scope prepared for review.** The M2 owner Preview exposes draft Codex. The proposed participant Preview requires a server-side content gate, a protected deployment with named access, and owner approval of the feature list and rollback plan. [G01 and G07 proposal](SU-BETA-READINESS-001-PREVIEW.md#g07--proposed-feature-scope) · [Gate evidence](../../../su-int-001-evidence/learning-codex-validation.md)

- [ ] Designate an access-controlled participant target and approve the actual feature list. Verify entry with an authorized participant-role test account and denial for a visitor without deployment access. Confirm only accepted baseline functionality is exposed, including direct links and contextual references. Exclude the unpublished V2 Codex lessons, additional draft paths, Practice Routines work, achievements, RPG redesign and Composer from this cohort.
- [ ] Record known issues, named support and access owners, and the approved rollback and incident triggers. Verify how an authorized operator would withdraw participant access or return to a prior verified release. Keep shared beta and production outside this operation.

### G08 — Budget and recruitment

**Open.** The planning budget is $0 incremental spend. The handoff proposes up to 12 adult volunteers for 14 days as a formative study. [Beta protocol](../../../SU-MASTER-HANDOFF-001/su-beta-readiness-001/beta-plan.md)

- [ ] The owner approves the cohort, access method, dates, privacy and consent materials, support contact, and $0 budget. Keep the tester list under owner control. Record explicit authorization for invitations to that exact cohort as part of the owner’s go decision.

## G09 — Participant acceptance

**Not started.** Begin only after an explicit owner go decision. [Scenarios](../../../SU-MASTER-HANDOFF-001/su-beta-readiness-001/scenarios.md) · [Measurement and triage](../../../SU-MASTER-HANDOFF-001/su-beta-readiness-001/metrics-and-triage.md)

- [ ] Collect opt-in feedback using pseudonyms and manual observation. Record candidate, device/browser, task outcome, assistance, completion and resume denominators, missing observations or withdrawals, and severity with evidence. Pause affected activity for suspected privacy, security or destructive data defects.
- [ ] Review actual results and issue severity. Record the owner’s decision to hold, iterate, or authorize a separately scoped expansion.

## Owner sign-off

For each gate, record the candidate SHA and origin, reviewer, date, evidence link, and owner disposition. Record **Go** only with G01–G07 passed, all participant-facing critical and high-severity blockers resolved, and explicit owner approval of the G08 cohort and invitations. Invitations can begin after that decision is recorded and all eight gates are marked passed. Record **No-go** with the remaining gate, its owner, and its next verification when any requirement remains open.
