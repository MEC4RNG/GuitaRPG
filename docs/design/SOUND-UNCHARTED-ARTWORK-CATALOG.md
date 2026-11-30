# Sound Uncharted — Visual Artwork Production Catalog

**Audit source:** Current private-beta GitHub preview code and asset paths in `MEC4RNG/GuitaRPG` (draft stacked branch `design-006-codex-cinematic`), November 2026. This is a source-level inventory, **not** a full live-browser screenshot audit.

## Private-beta artwork integration

The preview now uses individual scene masters for all six Musical Domains (ART-007–012), the Codex masthead (ART-013) and all nine foundational Skills (ART-014–022). The register below records the original audit. The [integration manifest](studio-atlas-artwork-manifest.json) records the shipped WebP sizes, focal points, source and derivative checksums, placements and review status.

The shelf uses five unlettered covers: Fretboard (ART-034), Quick Notes quill (ART-037), Composition (ART-047), Ear Training (ART-048), and Scales (ART-049). The standard covers are reusable visual identities. The saved name appears as live text, including for renamed Quick Notes. The ART-033 reading-room banner was removed to bring the books and editor higher on the page. The illustration and the titled Harmony and Rhythm masters remain available for future use.

Map, Explore and Craft now use individual scenic illustrations (ART-025–027) in the Workshop, Quest Journey and Home’s Recent Quests. Map shows the unfolded route, Explore the guitar at a waterfall camp, and Craft the open score on a writing desk. Each has a wide and a compact WebP crop. The stage symbols and labels are live interface elements.

The signed-out Home page pairs two original illustrations. The desktop panorama, *Sound Uncharted: Musical Mountain Vista* (ART-001), follows the seated guitarist’s gaze across the valley to the illuminated mountain. The phone composition, *Guitar Trails Through the Mist* (ART-002), arranges the traveler and the mountain vertically. Both use live headings and links. Source names, dimensions, and delivery sizes are in the integration manifest.

The standalone Workshop uses *Sunset Composer’s Workshop* (ART-032) across the desktop masthead. The panorama shows the guitar, the valley through the window and the recording console. Phones use a closer view of the studio equipment. The image introduces the workspace above its Workbook navigation and Map, Explore and Craft controls. This artwork also appears when a Codex entry or Workbook Page opens in the standalone Workshop.

Quest Discovery uses three ART-028 illustrations on the Generator’s **Choose your direction** cards. A traveler overlooks a ridge for Quick Quest, an open music book anchors Recommended Training, and a lantern marks a canyon waypoint for Boredom Buster. Each card has 480- and 960-pixel WebP versions. The selected mode, descriptions and actions are live text. The Quest Library uses the existing musical domain art for saved Quests.

The full Player dashboard uses a companion illustration for Boredom Buster (ART-004). A brass lantern lights a folded map and guitar pick at dusk in the same sandstone canyon. The shadowed side leaves room for the daily challenge title and action. The card links to the daily Quest Generator when the Player has no open Session.

## Status definitions
- **P0:** visually defining the first illustrated release; create/replace before further styling passes.
- **P1:** second-pass polish or supporting assets.
- **P2:** reserved for features not yet implemented or not critical to beta.
- Existing file = code-referenced asset, **not** proof the image meets current cinematic quality.
- Images generated in chat = concept/candidate, **not integrated** until exported, reviewed and committed.

## Existing inventory checked
- 5 Home/hero raster variants: `home-ridgeline.webp`, `guitar-horizon.webp`, `guitar-horizon-small.webp`, `home-guitar-wide.webp`, `home-guitar-compact.webp`.
- 6 domain cards: `technique`, `fretboard`, `harmony_theory`, `rhythm`, `ear_musicianship`, `creativity_expression` under `public/images/studio-atlas/domains/`.
- 3 Quest stage images: `quests/map.webp`, `quests/explore.webp`, `quests/craft.webp`.
- 4 Workbook covers: `workbooks/fretboard.webp`, `workbooks/harmony.webp`, `workbooks/waveform.webp`, `workbooks/quill.webp`.
- 9 Codex single-skill SVGs (`skill-0.svg`–`skill-8.svg`), now deliberately paired with skills; these are **temporary illustrations**, not final cinematic artwork.
- 3 older vector/CSS atlas resources: `atlas-horizon.svg`, `atlas-contours.svg`, `guitar-study.svg` under `public/studio-atlas/`.
- A prior low-resolution six-panel cinematic sprite was removed from the active draft branch after visual defects.

## Art production register

| ID | Priority | Surface | Asset | Status | Native target | Creative brief | Existing reference |
|---|---|---|---|---|---|---|---|
| ART-001 | P0 | Global / Home | Guest landing hero | Upgrade existing | 2400×1200 (2:1) | Cinematic mountain journey, guitar + luminous trail; left text-safe zone | home-ridgeline.webp; guitar-horizon.webp |
| ART-002 | P0 | Global / Home | Landing mobile hero crop | New companion | 1200×1600 (3:4) | Separate vertical composition, focal guitar/compass below header | existing compact crops are not equivalent |
| ART-003 | P1 | Dashboard | Signed-in player welcome scene | Upgrade existing | 2400×960 (5:2) | Intimate overlook/practice base camp; open right side for modules | home-guitar-wide.webp; home-guitar-compact.webp |
| ART-004 | P1 | Dashboard | Boredom Buster / Daily Quest card | Integrated in review preview | 1400×900 (14:9) | Canyon waypoint at dusk with a lit lantern, field map and guitar pick | `dashboard/daily-waypoint-{480,960}.webp` |
| ART-005 | P1 | Onboarding / First Notes | First melody / first guitar scene | Upgrade existing | 1800×1000 (9:5) | Welcoming close-up real six-string guitar, visible fret range, no fake instructional notes | domains/fretboard.webp currently used |
| ART-006 | P2 | Onboarding | Choose your musical path hero | Planned | 1800×1000 (9:5) | Three paths for goals, illustrated exploration routes; do not encode selection in artwork | not yet illustrated |
| ART-007 | P0 | Musical domains | Technique | Replace/upgrade existing | 1600×1000 (8:5) | Performer's picking/fretting hands, tactile guitar detail, energetic precision | domains/technique.webp |
| ART-008 | P0 | Musical domains | Fretboard | Replace/upgrade existing | 1600×1000 (8:5) | Realistic fretboard landmarks with illuminated travel path, not false instruction | domains/fretboard.webp |
| ART-009 | P0 | Musical domains | Harmony & Theory | Replace/upgrade existing | 1600×1000 (8:5) | Interlocking gold chord-tone constellations / instrument in mountain observatory | domains/harmony_theory.webp |
| ART-010 | P0 | Musical domains | Rhythm | Replace/upgrade existing | 1600×1000 (8:5) | Metronome, percussion and circular pulse rings | domains/rhythm.webp |
| ART-011 | P0 | Musical domains | Ear & Musicianship | Replace/upgrade existing | 1600×1000 (8:5) | Listener in acoustic canyon, luminous sonic echoes | domains/ear_musicianship.webp |
| ART-012 | P0 | Musical domains | Creativity & Expression | Replace/upgrade existing | 1600×1000 (8:5) | Musician composing under celestial lights; flowing phrase; open space | domains/creativity_expression.webp |
| ART-013 | P0 | Codex | Library masthead | New cinematic | 2400×850 (~2.8:1) | Glowing ancient songbook, grand musical atlas; clean text-safe region | current Codex header CSS |
| ART-014 | P0 | Codex skills | Scale-Degree Recognition | Replace temporary SVG | 1600×1000 (8:5) | Tonal compass with home-note constellation; clearly separate from literal notation | skill-0.svg |
| ART-015 | P0 | Codex skills | Triad Construction | Replace temporary SVG | 1600×1000 (8:5) | Three luminous chord tones above realistic guitar with triangular light geometry | skill-1.svg |
| ART-016 | P0 | Codex skills | Subdivision Control | Replace temporary SVG | 1600×1000 (8:5) | Metronome and concentric clock/pulse rings, structured even spacing | skill-2.svg |
| ART-017 | P0 | Codex skills | Note Location | Replace temporary SVG | 1600×1000 (8:5) | Real fretboard with highlighted landmark positions and cinematic depth | skill-3.svg |
| ART-018 | P0 | Codex skills | Interval Recognition | Replace temporary SVG | 1600×1000 (8:5) | Two distinct glowing positions across strings and musical span | skill-4.svg |
| ART-019 | P0 | Codex skills | Arpeggio Sequencing | Replace temporary SVG | 1600×1000 (8:5) | Ordered luminous notes traveling across a guitar fretboard | skill-5.svg |
| ART-020 | P0 | Codex skills | Scale Mapping | Replace temporary SVG | 1600×1000 (8:5) | Topographic map and fretboard merging into an ascending musical trail | skill-6.svg |
| ART-021 | P0 | Codex skills | Chord Inversion Navigation | Replace temporary SVG | 1600×1000 (8:5) | Stacked alternate voicing frames or glowing fretboard positions | skill-7.svg |
| ART-022 | P0 | Codex skills | Voice Leading | Replace temporary SVG | 1600×1000 (8:5) | Luminous closely linked melodic voice lines flowing between chord silhouettes | skill-8.svg |
| ART-023 | P1 | Codex | Dictionary header scene | New | 1800×700 (~2.6:1) | Leather index, illuminated lexicon, subtle brass tabs | currently text/navigation |
| ART-024 | P2 | Codex | Connections / prerequisites map backdrop | Planned | 2400×1400 (~12:7) | Star-chart/cartographic texture only, no baked-in nodes/labels | interactive graph not yet implemented |
| ART-025 | P0 | Quest / Map | Map-stage cinematic banner | Replace/upgrade existing | 2400×1000 (12:5) | Surveyed valley, compass, visible destination and pathways | quests/map.webp |
| ART-026 | P0 | Quest / Explore | Explore-stage cinematic banner | Replace/upgrade existing | 2400×1000 (12:5) | Field experiment camp, playable guitar, research/travel feel | quests/explore.webp |
| ART-027 | P0 | Quest / Craft | Craft-stage cinematic banner | Replace/upgrade existing | 2400×1000 (12:5) | Instrument maker/composer workspace with lanterns and manuscript | quests/craft.webp |
| ART-028 | P1 | Quest Discovery | Ridge, archive and canyon cards | Integrated in review preview | 1600×900 each (16:9) | Three reusable environments for the choices on the Quest Generator | `discovery/{ridge,archive,canyon}-{480,960}.webp` |
| ART-029 | P1 | Map | Skill pathway / cartography backing | New | 2400×1400 (~12:7) | Subdued terrain lines/roads for interactive objectives; no text or baked-in skill nodes | current CSS atlas-contours.svg |
| ART-030 | P1 | Explore | Experimental workbench detail | New | 1600×1000 (8:5) | Guitar, timing apparatus, notebook and modular discovery tools; secondary panel art | current stage banner only |
| ART-031 | P1 | Craft | Composition desk detail | New | 1600×1000 (8:5) | Writable manuscript/tablature setting, guitar and warm light; outside editor canvas | current stage banner only |
| ART-032 | P1 | Standalone Workshop | Workshop welcome/hero artwork | New or reuse with separate crop | 2400×960 (5:2) | Music workshop landscape with distinct Map → Explore → Craft motifs | workshop uses quests/craft.webp |
| ART-033 | P1 | Workbooks | Workbook shelf / reading desk environmental header | New | 2200×800 (11:4) | Library cabinet, leather notebooks and lamp; unobtrusive text-safe area | current CSS-only header |
| ART-034 | P1 | Workbooks | Fretboard cover | Review/upgrade existing | 1200×1600 (3:4) | Embossed leather, luminous fretboard, clear physical cover silhouette | workbooks/fretboard.webp |
| ART-035 | P1 | Workbooks | Harmony cover | Review/upgrade existing | 1200×1600 (3:4) | Embossed chord-constellation leather, distinct from fretboard | workbooks/harmony.webp |
| ART-036 | P1 | Workbooks | Waveform cover | Review/upgrade existing | 1200×1600 (3:4) | Embossed rhythm/wave motifs, not illegible notes | workbooks/waveform.webp |
| ART-037 | P1 | Workbooks | Quick Notes cover | Review/upgrade existing | 1200×1600 (3:4) | Compact notebook/quill with brass title plate left blank | workbooks/quill.webp |
| ART-038 | P2 | Workbooks | Printable paper / parchment texture | Optional procedural | 1024×1024 seamless | Low-contrast warm paper grain only, never interfere with text/tab | CSS paper display sufficient currently |
| ART-039 | P1 | Progression / Character | Player character / avatar base portraits | New visual system | 1024×1024 square masters | Inclusive, customizable role/gear portraits; choose silhouette language before variants | current character analytics UI |
| ART-040 | P2 | Progression / Character | Progressive guitar unlock stages | Future series 5–8 | 1600×1600 square masters | Single guitar evolving with clear stage changes; identical camera angle | future gamification |
| ART-041 | P2 | Progression / Achievements | Achievement crest / medal families | Future icon system 12+ | 512×512 transparent | Musical achievements: timing, consistency, fretboard, exploration, creation | future gamification |
| ART-042 | P2 | Skills / Learning Paths | Learning constellation background | Future | 2400×1400 (~12:7) | Quiet cartographic/celestial texture; graph connections remain interactive | planned 2D/3D map |
| ART-043 | P2 | Composer Studio | Composer hero / notation studio scene | Future | 2400×960 (5:2) | Creative desktop studio with notation desk, guitar, restrained glow | not implemented |
| ART-044 | P2 | Composer Studio | Composition project thumbnail families | Future 3 variants | 1400×900 (14:9) | Ambient thumbnails for song/project categories; never baked-in tablature | not implemented |
| ART-045 | P2 | Profile / Analytics | Progress insight illustration | Future optional | 1600×1000 (8:5) | Faint rising musical route; keep charts/data uncluttered | current progress components are data-first |
| ART-046 | P1 | Shared UI | Empty states: no Workbooks, no Quests, no results | New set 3 | 800×600 (4:3) | Subtle book/compass/lantern scene variants; may be SVG instead | current textual empty states |

## Creative consistency and technical acceptance
1. **One main scene per file.** Never enlarge/crop a low-res collage for all cards. Avoid generating UI text or exact tablature in scenic illustrations.
2. **Master size is a target, not a claim about native generator output.** Generate at the highest practical resolution, inspect detail at 100%, upscale with Topaz Gigapixel AI only if needed, and export separately optimized WebP/AVIF for the site.
3. Preserve a defined **focal point and safe-crop bounding box** for desktop and mobile. Produce separate portrait compositions for major mobile heroes; do not rely on aggressive desktop cropping.
4. **Real instruments should be believable:** six guitar strings where visibly identifiable, sensible fretboard hardware, no nonsense chord diagrams or pseudo-readable notation.
5. Maintain **Studio Atlas** visual language: teal/blue shadow, warm brass/amber light, mountain/ridge cartography, musical discovery, tactile instruments; use restraint with fantasy magic.
6. Scenic art is **decorative**. Live musical notation, charts, skill-map nodes, dictionary and teaching tools must remain actual accessible UI, not pixels baked into images.
7. Use a **content-addressed asset manifest** containing ID, route/component, filename, alt/decorative, focal point, orientation, size, source-generation and approval state. Check image loading, mobile crop, contrast, performance, and reduced-motion behavior.
8. Keep a small series of reusable environments and imagery while giving the nine foundational Codex Skills unambiguous, relevant imagery.

## Recommended production batches
- **Batch A (6):** ART-007–ART-012 canonical Musical Domains. These are reused throughout Home, Quest, Codex and Skills.
- **Batch B (9):** ART-014–ART-022 foundational Codex Skills. Each separate high-detail master with deliberate composition and crop.
- **Batch C (3):** ART-025–ART-027 Map / Explore / Craft stage banners. These set the visual language for Quest Journey and Workshop.
- **Batch D (4), integrated in preview:** ART-001–ART-002 landing desktop/mobile, ART-013 Codex masthead, ART-032 Workshop panorama.
- **Batch E:** P1 covers, discovery thumbnails, progression and utility supporting art.
- **Later:** P2 Composer Studio, skill constellation, unlocks/avatars, achievement badges.
