# SU-LP-007 interaction standards

These patterns apply to app screens, Learning Paths, Codex, Practice Routines, and future Composer work. They use the existing Instrument HUD, Codex, Practice Lab, and Studio Atlas surfaces. The [UX-001 contract](UX-001-hybrid-design-system-contract.md) defines the color, typography, and layout foundations.

## Match the control to the outcome

| Pattern | Markup and visual cue | Behavior |
| --- | --- | --- |
| Destination | Native link with a real `href`. Use `.text-link` for standalone links and `.inline-link` for links inside prose. Keep the visible underline before hover. | Follow the destination in the current tab by default. Use descriptive link text and preserve modified-click and link-menu behavior. |
| Contextual reference | Use a native link for a real reference destination. A local action that only opens or closes content uses a button with a visible name and an expanded state. Give label text a distinct reference cue. | Keep the working route, stage, scroll, selection, and draft when the reader opens. An explicit **Open full page** link is the navigation alternative. |
| Vocabulary | Use a labeled button or a native reference link according to its actual behavior. For an in-place definition, give the term a consistent visual mark and an accessible name that describes the definition action. | Resolve the authored term and preserve the reader's location. Expose the longer explanation as a distinct link when available. |
| Disclosure | Use native `details` and `summary` for inline expandable content. Retain the native marker, or provide one visible chevron that changes direction with the open state. Use `aria-expanded` when a button controls a separate element. | Support pointer, touch, Enter, and Space. Keep focus on the summary as the content opens or closes. |
| Card | A card with one destination may be one padded link with a visible boundary. Use a static container with separate links and buttons for cards with several actions. | Keep interactive elements out of other interactive elements. Expose selection with the current or selected attribute and a persistent visual cue. |
| Primary and secondary action | Use `.action-button` and its variants in the HUD and Practice Lab and `.sa-button` variants in Studio Atlas. Primary uses the filled treatment. Secondary uses a visible boundary. Destructive actions have an explicit label and the danger treatment. | Navigation actions use links. Local commands use buttons. The primary action describes its result, such as **Start practice**. Busy commands use the native disabled state where possible and expose text feedback. |
| Icon-only control | Use a named native button or link. Mark the decorative glyph hidden from assistive technology when the control supplies its own name. Preserve a visible boundary or recognizable shape. | Give the actual hit area the same size as an adjacent labeled control. Toggle buttons expose `aria-pressed`. A control that shows and hides a separate region exposes `aria-expanded`. |
| Desktop reader and mobile sheet | Use the existing reader or dialog pattern with a visible title, named close control and designated scroll region. Use modal semantics while background content is inactive. | On dismiss, restore the invoking control and its scroll position. Escape and Back dismiss the current layer. Keep the editable surface and its state mounted where the flow requires it. |

## Interaction states

- Use the underlined link treatment for text links. A button, selected tab or card link already has its own boundary or shape. Keep the label legible in its default state without relying on hover or color.
- Allow a 44 × 44 px hit area for standalone controls and disclosures. Index links and icon buttons get padding or minimum dimensions. Inline prose links stay in the text flow. Wrap long labels and groups at narrow widths.
- Show focus before activation with an outline distinguishable from the surrounding surface. Keep it inside clipped containers when necessary. Disclosures retain a marker, selected navigation retains its persistent marker, and disabled controls keep both a readable label and a distinct boundary.
- Give pointer interaction immediate hover and pressed feedback. Use `--interaction-link`, `--interaction-focus`, and `--interaction-border` for shared HUD, Codex, and Lab affordances. Studio Atlas and paper contexts supply local link colors and use their existing palette and focus rules. Respect reduced motion.
- Meet the UX-001 contrast targets of 4.5:1 for normal text and 3:1 for large text. Check the actual adjacent background for essential control graphics and focus outlines. A theme change replaces the foreground, background, and border treatment together.

## Route audit

This route inventory records source inspection of actions, destinations, navigation, disclosure markers, and keyboard semantics. Browser and viewport execution is recorded separately in the ticket evidence. Server-side confirmation and account API endpoints have no standalone interaction surface.

| Surface | Affordances inspected and findings |
| --- | --- |
| Home and Atlas Home | Verified main and secondary destination links, recent Quest links, optional entry paths, starter cards and shell navigation. Text links use the persistent underline. Primary and secondary links keep their button shape. |
| Learning Paths and Objectives | Path chooser cards use real routes and `aria-current`, with a selected border and hover and pressed feedback. Prerequisite and progress text stay informational. Public preparation anchors, Skills references and Objective jumps remain underlined, with wrapped 44 px links in the Skills index. |
| Before You Begin, Get Ready to Play, and First Notes lessons | Checked native topic anchors and summary controls, cards that move between lesson parts, preparatory links and playable examples. The public preparation index preserves an underline and focus target. Static instruction diagrams and their captions have no fabricated click behavior. |
| Skills and Character | Skill cards use native disclosures with a visible chevron and keyboard focus. Codex, Skills and Player links have persistent visible link styling even beside primary action buttons. Progress data and evidence labels stay static. |
| Codex, full entries, dictionary and Codex preview | Entry title and detail links, canonical relationships, dictionary related links and return links visibly distinguish destinations. Tabs, Skill-level selection, modules, term actions, embedded playback controls, and reader action names retain separate patterns. |
| Training | Checked standard actions, filter inputs, and ranked recommendations. A visible chevron restores the inline expand cue on ranked summaries that use grid instead of the native marker. |
| Quest Generator and Quest Library | Checked button and destination controls for generation, opening, practice, archive and restore, plus criteria disclosures and filter fields. Archive has the outlined button affordance and still invokes the same command. Disabled controls keep their dashed state on Atlas cards. |
| Quest Map, Explore and Craft | Checked stage navigation, component/topic triggers, optional preparation, reference inspection, learner and workbook editors, Practice Activity, and footer menu. Apply contextual routing, focus and close behavior from the same ticket without changing stage lifecycle. |
| Workshop and starter Workbook | Checked stage and page navigation, reader links, reference disclosures, in-place stage controls, Save and composition actions. Links to the underlying pages and references have actual destinations. Static examples and titles stay readable without misleading action cues. |
| Workbook shelf, editor and reference reader | Checked shelf card links, page selectors, audio and tab controls, save and menu actions, and editable versus read-only surfaces. Reader close, Escape, Back and scroll state belong to the contextual-navigation implementation. |
| Interactive musical tools and Atlas prototypes | Checked buttons and labeled icon controls for transport, playback source, tempo, sequence editing, fretboard or diagram selection, and Save to Workbook. Playback source has a pressed state. Static diagrams keep captions and text alternatives. Focusable scrolling regions have meaningful names and region roles. |
| Onboarding, Profile and account data | Checked named fields, settings disclosure and submit, sign-in, recovery, export and delete controls. The existing caution and confirmation for delete remain distinct from the primary action. Account export has a real download destination. |
| Practice Sessions, Results, History and error surfaces | Checked practice commands, labeled evidence and form controls, Result links, History attempt destinations and retry actions. Status and evidence values remain text. Scrollable or focusable content keeps its own label without adding a navigation role. |
| Shared shell | Desktop and mobile primary navigation use visible active cues and `aria-current`. The mobile menu uses a named native dialog, explicit close control, Escape, and trigger focus return. Its backdrop click dismisses the same dialog. |

## Regression evidence

The focused [interaction-affordances spec](../../tests/e2e/interaction-affordances.spec.ts) checks the first available reference link in a Skill disclosure, focus and keyboard open or close, the Codex return destination, and the First Notes index at a 320 px viewport. The wider accessibility, responsive and contextual-route suites cover the other stateful flows and viewports defined in the ticket.
