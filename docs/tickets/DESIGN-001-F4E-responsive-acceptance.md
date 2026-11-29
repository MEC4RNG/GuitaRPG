# DESIGN-001-F4E — Responsive integration and Phase F4 acceptance

Base: accepted F4D 82250efae777d15c6b73cd7702d91183bcc5556f (PR #55). All six workflows passed; user approved functional review and authorized F4E.

## Scope

- Reflow Skill filters and domain headers by actual content width, including the intermediate desktop navigation rail; keep tier styling and true Player/visitor semantics.
- Bound the phone dictionary list so the selected definition is not buried below an unbounded list; preserve search, selection and history.
- Give short landscape Peek panels a usable scrolling body with compact header/footer. Native dialog key handling covers physically nested portal lesson controls; mobile keyboard focus remains inside the dialog and Escape returns focus to the trigger.
- Allow standalone Workbook header/actions and long titles to wrap. Retain the shelf, local notation scrolling and edit/display semantics.
- Extend existing visitor Skill, Workbook shelf and contextual lesson regressions with a six-width matrix (1440, 1024, 820, 740 landscape, 390, 320). Add dictionary selection/reflow checks and keyboard dismissal from within the Peek portal. Existing tests, strict root overflow checks and F4C tool placement remain intact.

## Acceptance gates

Formatter, lint, TypeScript, units, full exact-head six-workflow CI, Vercel and user visual review. Preserve F4A–D ancestry and preview restrictions. No migrations, dependencies, new progression rules or production merge.

This is a targeted F4 responsive candidate, not certification of every browser, accessibility technology or device. Visitor experiences for other private pages, illustrated card artwork, broader navigation guards and Composer Studio remain future scope.
