# G01 and G07 — Protected participant Preview proposal

**Ready for owner review.** G01 and G07 remain open for participant release. This proposal records the verified source build and the conditions for an isolated participant deployment. [Readiness checklist](SU-BETA-READINESS-001.md)

## G01 — Candidate and staging database

| Item | Pin or proposed target |
| --- | --- |
| Verified starting build | `7468a945da77bb3b56705c52ec4b906c2d204f85` on `codex/su-int-001-learning-foundation`. The owner accepted staging Workbook recovery and tenant isolation at this SHA. |
| Participant Preview | Proposed dedicated Vercel project `guitarpg-participant-beta` and isolated branch `codex/su-beta-participant-preview`. Use a Preview deployment only. Keep automatic Production deploys and Production domains outside this project setup. |
| Participant build pin | Start from the verified SHA and apply the separately authorized participant gate below. Record the resulting full Git SHA, Vercel deployment ID, and generated deployment-specific HTTPS URL after verification. The participant SHA and URL are pending. |
| Staging reference | `guitarpg-staging` (`vwvuaasgczsmeskhjrsb`) is the known owner-review backend. Its 27 migrations, including `20261203000000`, are the schema reference. |
| Participant data target | Proposed fresh Supabase project `guitarpg-participant-staging`. Confirm a Free project slot before approval and pin the allocated project ref before connecting the Preview. Apply the candidate migrations and audited canonical seed to the fresh project. Keep existing accounts, progress, Workbooks, and storage in their current environments. |

Use the unique deployment URL for the cohort and for the exact Auth callback. A Vercel branch URL follows later builds. Keep the participant branch frozen during the study and require a new recorded pin and affected smoke checks for a replacement deployment. [Vercel generated URLs](https://vercel.com/docs/deployments/generated-urls)

Set the participant project's Supabase URL, matching publishable key, and required server-only credentials on its Preview scope. Verify the effective hosted backend and migration ledger before writing synthetic data. Confirm account capacity first. If there is no spare Free project, hold the rollout for an owner decision. Supabase Preview branches can incur usage charges. [Free project limits](https://supabase.com/docs/guides/platform/billing-faq) · [Branching usage](https://supabase.com/docs/guides/platform/manage-your-usage/branching) · [Staging migration evidence](../../../su-int-001-evidence/m2/approved-migration/verification.json)

## G07 — Proposed feature scope

| Available after owner review | Withheld for the first cohort |
| --- | --- |
| Dashboard and resume, Get Ready to Play, Play Your First Melody with all four Objectives and their Map, Explore, and Craft requirements | Triad Navigator and additional paths pending explicit scope and musical review |
| Skills and published V1 Codex with published contextual definitions | Draft Codex V2 lessons, draft contextual activities, draft Workbook imports, and prototype Arpeggio Builder |
| Reviewed Workshop tools, private Workbooks, existing RPG Quest Library and Generator, History, and account controls | Internal prototype galleries and editors, Practice Routines additions, new achievements, RPG redesign, and Composer |

The current `7468a94` build enables draft Codex content automatically when `VERCEL_ENV=preview`, before it reads `CODEX_V2_PREVIEW_ENABLED`. A branch value of `false` leaves that behavior in place. The local Atlas-only mode with `VERCEL_ENV` unset hides drafts but omits the Atlas Dashboard at `/`. The proposed participant build needs a server-side gate that keeps the Atlas Dashboard and the approved Learning Path available while denying draft content. Gate out excluded routes and alternate entry points as well as their links. Preserve the existing owner Preview behavior. [Current Codex gate](../../lib/codex/v2/preview-access.ts) · [Current Atlas gate](../../lib/ux/studio-atlas-preview.ts) · [Pinned source gate checks](../../../su-int-001-evidence/m3/participant-preview-gate-review.json) · [Local browser gate evidence](../../../su-int-001-evidence/learning-codex-validation.md) · [Vercel system variables](https://vercel.com/docs/environment-variables/system-environment-variables)

Verify the allowed flows on the exact participant deployment. With an authorized account, direct draft URLs must deny access, including `/prototype/codex-v2` and its Arpeggio Builder and Workbook activity pages. Check draft module links into Workshop and Workbooks, public Codex links, an actual Objective's Codex panel, and the separate `/prototype/studio-atlas`, `/prototype/studio-atlas/home`, and `/prototype/workbook` routes. Verify the Learning Paths index opens Play Your First Melody and that it excludes any path whose direct route is withheld. Confirm the live Dashboard, published Codex, direct Objective bookmarks, and owned Workbook routes still work.

## Access and capacity

- Keep Vercel Authentication with Standard Protection and grant named external deployment-view access after authorization. Participants use individual Vercel accounts with deployment access. Keep team and repository roles limited to operators and sharing restricted to named accounts. Verify a permitted synthetic viewer, a denied visitor, and denial after revoking a test grant. Vercel documents one external collaborator on Hobby. Verify that the existing plan supports the approved cohort at $0 incremental cost before go. [Deployment Protection](https://vercel.com/docs/deployment-protection) · [Named Preview sharing](https://vercel.com/docs/deployments/sharing-deployments) · [External access limits](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/vercel-authentication)
- Use pre-enrolled, approved Sound Uncharted accounts in the participant database. The proposed participant policy disables open and anonymous signup at Supabase and retains email verification. Confirm that approved Players can complete onboarding with this configuration. Include anonymous guest enrollment only under a separately approved controlled flow. Retest private data access with separately enrolled synthetic Players and verify direct Supabase access respects the participant policies. [Supabase Auth settings](https://supabase.com/docs/guides/auth/general-configuration)
- Set the participant Auth Site URL and allowed callbacks to the exact approved HTTPS origin and paths used by the application. Verify delivery to an authorized external synthetic mailbox and same-host, same-Player recovery with both a saved Objective and Workbook. Supabase's built-in mail service is limited to organization members and two emails per hour across a project with confirmation enabled. Confirm an approved sender or hook at $0 incremental cost before go. [Supabase redirect settings](https://supabase.com/docs/guides/auth/redirect-urls) · [Hosted Auth mail limits](https://supabase.com/docs/guides/auth/testing-auth-flows)

## Rollback and go/no-go evidence

1. On wrong-host sign-in, access or data exposure, lost progress, or a critical or high-severity defect, the designated Preview owner pauses the cohort and revokes participant access on the affected deployment. Confirm that a fresh browser session and a previously authorized test account are denied. Leave deployment protection enabled and preserve the participant database and incident evidence.
2. If a previous protected participant deployment exists, restore service only on its recorded SHA and deployment URL after confirming it still uses the same isolated database, compatible schema, named access and working callbacks. Re-run the affected flow before reauthorizing access. Keep the first deployment paused if there is no verified predecessor. Retain eligible prior deployments for the agreed rollback window. [Vercel deployment retention](https://vercel.com/docs/deployment-retention)
3. Rehearse an approved participant database backup and restore with synthetic records in isolation. Confirm the backup scope, encryption, retention and named operator. Treat a data restore as a separate approval. Preserve the current migration ledger during a code rollback and keep shared beta and production outside the recovery path. [Supabase database backups](https://supabase.com/docs/guides/platform/backups)

For **G01**, record the full participant SHA, deployment URL and ID, effective flags, staging ref and schema ledger, dated smoke checks, and rollback evidence. For **G07**, record the owner-approved feature list, allowed and denied route results, named-access and revocation results, unresolved issues, and the support, access, and recovery owners. Participant release, account enrollment, and invitations require separate approval. The current proposal changes no hosted settings.

## Owner review

- Confirm the first-cohort feature list and the proposed pre-enrolled account flow.
- Confirm available named Preview access, an isolated staging slot, and external email delivery within the approved $0 budget. Name the access, support, and recovery operators.
- Separately authorize the new candidate and synthetic verification before any participant deployment. Record the eventual go decision only after the readiness checklist passes.
