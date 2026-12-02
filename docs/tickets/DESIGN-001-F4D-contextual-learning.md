# DESIGN-001-F4D — Contextual Codex learning and Workbook continuity

Base: accepted F4C c84262959239672ac48f40a8270e988908b976d9 (PR #53); all six workflows passed and user approved visual review.

- Extend the existing Peek with a live Quest-scoped learning region for eligible Skill references in Map, Explore and Craft; preserve the canonical definition and full Codex new-tab link.
- Browse gated lesson sources by level, inspect objectives/exercises/self-check, and explicitly open the exact activity or save/open its linked Workbook page in Explore without changing browser routes. Offer active owned Workbook targets or a new Workbook.
- The Journey renders the learning region through a portal into its existing Peek. Reuse the same save, duplicate detection, request receipt, owner-scoped stage and link operations as the existing Explore activity. Preserve pending/archived guards and focus restoration.
- No automatic page creation on browse/open, no practice or progression evidence, no new schema, dependencies, curriculum publication or production merge. Interactive engines remain in the full-width Explore/Codex activity, not squeezed into Peek.
- New browser regression covers same-tab browsing, explicit save, reopening same linked page and unchanged Session history. Existing F3/F4 behavior and accessibility checks remain in place.

Full exact-head CI, Vercel and visual acceptance required. F4E owns final responsive integration and any remaining contextual navigation polish.
