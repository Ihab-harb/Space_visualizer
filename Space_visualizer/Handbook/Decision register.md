---
title: Decision register
tags: [handbook, decisions]
date: 2026-11-20
---

# Decision register

Back to [[Handbook]] · Rules: [[Rules]] · Sources: [[Sources register]]

Every decision the project rests on, with **who made it**, **why**, and where the full record is. The full records stay where they were written (decision notes, specs, plan Execution records); this note indexes them and gives the reason in a line or two.

## How decisions are made here
- **The user's decisions** are taken in a design talk, one question at a time, usually by picking from options or mockups. They are quoted in the user's own words.
- **"My calls"** are proposals the builder makes in a spec for the user to check. The user approves the spec as a whole; any call can still be reversed.
- **Rulings** are choices made on the user's behalf while building, when a plan is silent or wrong. Each is written with **what it costs if wrong**, so it can be reversed cheaply.
- **Decision notes (ADRs)** in `Decisions/` hold choices that are hard to reverse.

Known gap: the per-task rulings of M2a.1 and M2a.2 were lost when their scratch ledgers were deleted before being copied. Their outcomes survive in [[Changelog]], [[2026-10-05-m2a1-carry-over]], [[0007-tone-mapping-and-exposure]] and [[render]], and their planning-time scope rulings are below.

---

## 1. Product direction (the user)

| Decision | When | Why | Record |
|---|---|---|---|
| A 3D, time-accurate solar system in the browser, growing later to stars and galaxies | 2026-10-04 | The project's purpose | [[2026-10-04-solar-system-visualizer-design]] §1 |
| **Accuracy, information and visuals carry equal weight** | 2026-10-04 | None may be traded for another | Design spec §1 |
| Every fact from an official source, cited in the app | 2026-10-04 | Trust and checkability | Design spec §1 |
| Visual bar: cinematic, at the level of sael.net; **Realistic** and **Exhibit** styles; adaptive quality | 2026-10-04, after M1 | M1's plain spheres fell far short; graphics are a first-class deliverable | [[2026-10-04-m2-cinematic-and-rich-bodies-design]] §1 |
| More detail per body before more bodies (M2b before M3) | 2026-10-04 | Depth before breadth | M2 spec §1 |
| All four detail areas: interior, atmosphere, missions, features and fields | 2026-10-04 | Full picture of each body | M2 spec §1 |
| Milestones M1 → M2a → M2b → M2c → M3 … M7 | 2026-10-04 | See the milestone table | M2 spec §3 |
| Work in sections, each with its own branch and PR; completed sections merged into `main` with merge commits | 2026-10 and 2026-11-15 | Reviewable, revertible pieces | `Start here.md` §3 |
| Subagent-driven builds; per-task reviews on Sonnet, final reviews on Opus | 2026-10 | The user declined an Opus per-task reviewer once | `Start here.md` §4 |
| Cloud sessions shelved | 2026-11-15 | The user's choice | [[Cloud sessions]] |

## 2. Technology and architecture

| Decision | Why | Rejected | Record |
|---|---|---|---|
| **Vite, TypeScript strict, React, Zustand, Zod, Vitest, Testing Library, Playwright** | A typed, fast, well-supported stack; Zod validates data at both ends | — | Design spec §2 |
| **React Three Fiber + drei over three.js**; raw three.js for hot paths | One component and state model for a heavy interface over a 3D scene | Plain three.js (glue code), CesiumJS (Earth-centric), Babylon.js (smaller ecosystem) | [[0002-react-three-fiber]] |
| **Pure `src/core`** with no React or three.js | Unit-testable maths, reusable by a worker or backend | — | Design spec §3.1 |
| **Floating origin and logarithmic depth;** float64 positions in core | float32 jitters at AU distances; a normal depth buffer cannot span 1 m to 10¹³ km | — | [[0003-floating-origin-and-log-depth]] |
| **Nested regions** with a region manager, only the Solar System built | The growth path to galaxies without a rewrite | — | Design spec §3.3 |
| **WebGL2 with custom `ShaderMaterial`s,** object-space lighting computed in float64 on the CPU | Browser reach; testable under SwiftShader in CI; full control of precision | WebGPU/TSL (not in the CI browser), patched stock materials | [[0005-webgl2-custom-shaders]] |
| **WebP texture tiers; KTX2 deferred to M7** | Small commits, no WASM encoder; HD tiers stay local | KTX2 now | [[0006-webp-tiers-ktx2-deferred]] |
| **AgX tone mapping; scene-driven exposure** (from the Sun's computed visibility, not metering) | AgX keeps the maps' colours and faint light; scene-driven exposure is deterministic and does not pump | ACES (crushes the low end, oversaturates), luminance metering | [[0007-tone-mapping-and-exposure]] |
| **Analytic eclipse and ring shadows** in shaders, geometry in core | Shadow maps cannot span solar-system distances | Shadow maps | M2 spec §5 |
| **One details file per body, loaded on demand** | Fast start; the user may revisit | One big file | M2b.1 spec §2 |
| **Pins as DOM labels with leader lines,** reusing Explore's label layout | Sharp text, one design for both tabs, no fight with bloom and depth of field | 3D sprites; names baked into textures | M2b.4a spec §3 |
| **Committed generated data** (`public/data`, 1k/2k textures) | Every data change is a reviewable diff | Generating at deploy time | Design spec §4.3 |

## 3. Data and sources

| Decision | Who | Why | Record |
|---|---|---|---|
| Planet orbits from **JPL Approximate Positions of the Planets** (Table 1, 1800–2050; Table 2 as fallback) | Spec | JPL's published model; small and offline | Design spec §4.1; [[JPL Approximate Positions of the Planets]] |
| **Measure accuracy against JPL Horizons** and show the measured figure | Spec, from planning | JPL's Neptune figure was exceeded up to 7× | [[0004-measured-accuracy]] |
| Rotation and shape from **NAIF PCK00011** (IAU WGCCRE 2015) | Spec | The machine-readable IAU model | [[NAIF PCK00011]] |
| Physical facts from **NSSDCA fact sheets** | Spec | NASA's archive of record; one parseable table | [[NSSDCA Planetary Fact Sheet]] |
| Time from **IERS leap seconds** and **NASA ΔT polynomials** | Spec | The official time-scale tables | [[IERS leap seconds]], [[NASA Delta T polynomials]] |
| Imagery from **NASA Visible Earth, NASA SVS, USGS Astrogeology, STScI OPAL** | Spec | Official global maps | M2 spec §6; [[Sources register]] |
| Interior layers, missions and discovery **curated and quoted**, checked against the live page | The user | Values that are not in a table still need proof | M2b.1 spec §2 |
| Named features: the **largest ~200 approved Gazetteer features** per body | The user | Enough to explore; bounded file size | M2b.1 spec §2 |
| **Moon from a Chebyshev table of Horizons vectors** (16-day segments, degree 12, ≤ 1 km), JPL mean elements outside 1800–2051; Earth moved off the barycentre with NAIF GM DE440 | The user approved the spec | Mean elements were far off; run-time Horizons needs a network | [[0008-moon-chebyshev-table]] |
| **Peer-reviewed papers for interior estimates** where no official number exists | The user, 2026-10-30 | Venus and the giants otherwise show no sizes | [[0009-peer-reviewed-papers-for-estimates]] |
| **Earth landmark positions from official names databases** (GNIS first) | The user, 2026-11-15: option B | The Gazetteer has no Earth; NASA pages rarely state positions | [[0010-names-databases-for-earth-positions]] |
| **Other official names databases** (NOAA NCEI volcanoes, GEBCO undersea names, NRCan, LINZ) | The user: "it didn't work use other official sources that have similar data"; then "use the new sources" | NGA GNS was unreachable | 0010 second decision |
| **Australia's Composite Gazetteer** under Geoscience Australia's site licence | The user: "keep australia" (the builder's reading recorded as a reading) | The dataset states no licence of its own | 0010 third decision |
| **Common names on Earth cards, database name beside the position** | The user: "have both versions of the names" | Familiar and traceable | [[2026-11-15-m2b4a-feature-pins]], "Both names" |
| **Magnetopause and aurora sentences curated and quoted** (`fields.json`), NASA and ESA pages only, no papers | Spec (my call 8) | General statements; the citation rule applies as for landmarks | [[2026-11-19-m2b4b-fields-and-aurora-design]] §7; [[Magnetosphere and aurora sentences (curated)]] |
| **Jupiter's magnetopause from the Voyager fact sheet** ("three to seven million kilometers"), not NASA Science's "1 to 3 million" | The user, 2026-11-19: "go with your recommendation on these and continue" | The measuring mission's own page; the two ranges do not overlap | [[2026-11-19-m2b4b-fields-and-aurora]], Task 2 research |
| **No magnetopause where no NASA or ESA page states one** (Mercury, Saturn, Uranus, Neptune); technical reports and abstracts not allowed | The user, same answer | The rule against papers stays | Same |

## 4. Interface and behaviour (the user's choices)

| Decision | Section | Record |
|---|---|---|
| Header with headline, stat chips and a narrative; glass control panel; pill labels; facts drawer; Tour | M2a.3 | M2 spec §4 |
| Explore mode on the selected body; **Exploded** and **Half-section** views; ranked log-scale composition bars; centre-stage layout | M2b.3 | [[2026-10-30-m2b3-explore-interior-design]] §2 |
| M2b.4 split in two: **pins first** (M2b.4a), then **fields and aurora** (M2b.4b) | M2b.4 | [[2026-11-15-m2b4a-feature-pins-design]] §2 |
| **Landmarks first, full atlas behind** (option C) | M2b.4a | Same, §2 and §3 |
| Earth gets **curated landmarks only** for now ("we might later add a full list for earth") | M2b.4a | Same, §2 |
| **Surface and Interior tabs** in Explore (option A); **names beside the globe with leader lines** (option A) | M2b.4a | Same, §2 |
| Two sizes on a card: **explain the difference** | M2b.4a follow-up | The user, 2026-11-16 |
| Rotating to the needed side: **drag already does it**; no special opening view | M2b.4a follow-up | The user: "we should be able to rotate the planet to get the side we need" |
| Night-side features: **light the area when selected**, and **label it** illustrative | M2b.4a follow-up | The user, 2026-11-16 |
| List clutter and Tab reaching pins: **later** | M2b.4a follow-up | The user: "we will hande the UI clutter at a later point"; "will be handled later" |
| Weak landmark sentences: **fix them** | M2b.4a follow-up | The user: "fix the weak scentences" |
| The Fields spec's design calls (a third tab, key 4; a centred dipole from the cited tilt; illustrative shapes; aurora only where a sentence says so): **the builder's judgement** | M2b.4b | The user: "use your own judgement and dive in, once the plan is complete, tell me"; [[2026-11-19-m2b4b-fields-and-aurora-design]] §11 |
| Uranus and Neptune's tilt: **"direction as at the Voyager 2 flyby"** on the card | M2b.4b | The user, 2026-11-19: "go with your recommendation on these and continue" |

## 5. Planning-time scope rulings (deviations from a spec, decided when the plan was written)

**M2a.1** ([[2026-10-04-m2a1-imagery-and-shading]]):
- One Blue Marble month (July 2004), not one per date: NASA's monthly record ids were irregular. More months are a data-only addition later.
- The latest OPAL map per giant, not the year nearest the date: avoids about 4× the download.
- Moon imagery deferred to M2b (no Moon body yet). Venus radar view deferred to M2a.2 (no toggle yet).
- WebP, not KTX2 (decision 0006).
- Ring structure from NSSDCA ring fact sheets, not PDS profiles (heavy toolchain); ring colour tint illustrative.
- Mercury colour from the MDIS 3-colour mosaic, desaturated 80 % and labelled (the monochrome basemap is 4.2 GB; the colour mosaic is stretched).
- Sun limb darkening illustrative, uncited (coefficients could not be verified).

**M2a.2** ([[2026-10-05-m2a2-cinematic-effects-and-quality]]):
- Interface redesign and Tour moved to M2a.3 (one PR per section).
- Scene-driven exposure, not metering (space frames are mostly black; metering pumps).
- Camera effects off keeps a Neutral tone mapper (with none, HDR clips to white).
- Own float64 Sun occlusion for the flare, not the library's raycast (which counts the Sun itself as a hit).
- God rays from a proxy sphere (the effect re-parents its light source).
- Streaks before exposure and tone mapping (they need HDR values).
- Medium pixel ratio `min(devicePixelRatio, 1.25)` (never above native).
- Only HD tiers that exist are requested (a build-time list).

## 6. Rulings made while building

Each line: the ruling, then its reason or cost if wrong. The full text is in each plan's Execution record.

### M2a.3 interface and Tour ([[2026-10-07-m2a3-interface-and-tour]])
- The 3 s Auto-quality warm-up stays; the plan's test trace was corrected. Cost: Auto may step down early on a genuinely slow start, as intended.
- God-ray guard at 77.5 grey levels (midway), since rays add only ~5 of ~80 levels. Cost: a coarse guard.
- Auto-repeat keys never stop the Tour; Ctrl/Cmd/Alt chords do. Cost: Ctrl+T ends the Tour.
- The header subtitle's distance and the overview's counts carry no citation (app state, or a cited chip beside them). Cost: a stricter reading wants one.
- Earth's label hidden in the overview (the Sun wins the cluster). Cost: home body unlabelled on landing.
- Pill-label distances uncited (the header shows the cited value); Esc returns to Orbit; header and drawer throttled to ~4 Hz; `?rate=` parameter kept; a Tour from Follow ends in Orbit. Each with a small cost listed in the record.

### M2b.1 body details ([[2026-10-10-m2b1-body-details]])
- Consecutive interior layers must touch, within max(40 km, 0.5 % of radius). Cost: a real gap fails until a range widens; a missing very thin layer is not caught.
- Superscripts render as Unicode (10⁶ not 106); subscripts stay ASCII (CO2).
- Official hosts list and a 6-word minimum for quotes.
- Interiors only for the Sun, Mercury, Earth and Mars (no official numbers for the others, until decision 0009).
- A number right after a "(km)" table label counts as kilometres; each bound may state its own form.
- Mission dates follow the cited page's convention (Mariner 4: July 14 EDT, July 15 UT).
- R is the NSSDCA volumetric mean radius; Gazetteer values rounded to 1e-4° and 1e-3 km.
- Discovery method kept but not shown (no quote states it). Apollo 8 moved from Earth to the Moon.

### M2b.2 the Moon ([[2026-10-29-m2b2-moon]])
- No blending at the table edge (it would invent positions); the jump is documented.
- The table runs 4 days past 2051-01-01 (no segment length divides the range); real Horizons data covers it.
- Earth's centre check bound is JPL Table 1's nominal, not 50 km (a plan error).
- Mean elements as fallback, with the measured error shown (up to ~175° far out); the Moon reads **out of range** outside the table. Open for the user: extend the table.
- Mean elements parsed from JPL's live page, not hand-typed.
- Moon hidden only when Readable-scale inflation causes the overlap.
- "The Moon" takes the article; other moons do not.
- No Moon discovery entry (no official sentence; the citation rule outranks the spec).
- CH4 and NH3 formulas accepted (standard chemistry, not data).
- Eclipse tint for any body shadowed by a body with an atmosphere; revisit per planet in M3.
- Phase chip on mean elements cited to JPL elements; the red status shows the poor accuracy.

### M2b.3 Explore interior ([[2026-10-30-m2b3-explore-interior]])
- Per-layer transforms published once per frame in `frame.explore` (one source of truth; labels lag one frame).
- An all-illustrative interior is allowed (no numbers, clearly tagged).
- Explore button has no `aria-pressed` (an action, not a toggle).
- Journal names stored as canonical titles with aliases.
- Shah et al. 2022's "core size" recorded as the Venus core radius (documented exception: a diameter that large is impossible).
- Explore framing ignores `dist`; the half-section face is yawed 45°.
- Interior wording table in the UI for "about" and "(global average)" (debt: move into the data).
- Bounded negative in the saturation push (a zero clamp brings back the pastel look). Open: check on a real GPU.
- Fix wave: depth ruler built, soft bands for dilute cores, loading and error states, ruler hidden on phones, map gap fills in Explore only, 200 ms chrome fade.

### M2b.4a feature pins ([[2026-11-15-m2b4a-feature-pins]])
- Duplicate feature **ids** fail the build, not duplicate names; Mercury's doubled rows deduped keeping the more precise row.
- Placement guards rebuilt on **physical priors with feature-sized discs** after the first set was fitted by scanning the map.
- A type-meaning quote may join two table rows to reach 6 words.
- Stray spaces before punctuation stay in data; display tidies them.
- **NASA image-centre coordinates are not positions.**
- GNIS fetched by state file (no single-record fetch exists).
- A pin name that does not fit its own side shows as a dot only; the selected pin is exempt.
- Night-side pins stay bright; the turn does not chase the Sun (later: the feature light, at the user's request).
- An Earth landmark's type is the record's class, cited to the database (GNIS says "Valley" for the Grand Canyon).
- `schemaVersion` stays 1 although three fields became required (app and data ship together).
- Earth positions shown with hemisphere letters, record digits kept (F5).
- Task 12: a GEBCO name is specific + generic terms; NOAA "Unknown" morphology is no class; NRCan type from its code list; national scope by the record's territory field; each record on its own host; GEBCO cited to gebco.net.
- Task 12 review: the country check fails closed when a record has no territory.
- Follow-ups: the size note with a 0.5 % threshold and a general wording (no source says why each pair differs); the feature light tuned to 5°–30°, level 0.75, shaded by relief; ids follow the shown name, so ten Earth ids changed.
- Task 13: "inside Australia" is the record's state or mainland territory authority; type is `feature` in sentence case; the cited page is the catalogue record; four weak sentences kept with reasons (Gula Mons, Sapas Mons, Mare Imbrium, Meridiani Planum); Elysium Planitia's new sentence accepted though it starts "Just north of the divide"; Nathair Facula dropped as a landmark but kept as a placement guard.
- Weak sentences, second pass (the user: "use your own judgement"): Apollodorus replaced; Elysium Planitia, Gula Mons, Sapas Mons, Mare Imbrium and Meridiani Planum kept with reasons; a USGS page showing a journal abstract counts as a research paper for landmarks.
- Online build: Venera 7 and 13 cite the NSSDCA Venus Exploration Timeline; an empty page is a failed fetch; fetches time out after two minutes.

### M2b.4b fields and aurora ([[2026-11-19-m2b4b-fields-and-aurora]])
- Task 1: a nonzero tilt with no stated direction, or no known convention, draws nothing (no guessed direction); feet and ovals sit on the flattened surface; the field is drawn centred and the card says the offset is "not drawn".
- Task 2 research: Jupiter's tilt longitude west, Neptune's east (NASA pages); Uranus's names the southern end, from the Q3 coefficients (`{ east, south }`). Cost if wrong: Uranus's axis mirrored, the same risk as before.
- Task 2 research: Earth's oval "65–70 degrees north or south of the equator" is drawn about the magnetic pole ("encircling the polar caps"); the card quotes the sentence as written.
- Task 2: a km distance is divided by the field's model radius (Jupiter 71,398 km). Cost: 0.13 % on Jupiter's nose.
- Task 3: `view=fields` is parsed, never written (the app has no URL writer). Cost: none.
- Task 5: a quoted latitude range is a soft band from one end to the other; with no latitude, 70° and 5° wide, illustrative. Cost: a look change only.
- Task 5: `TAIL_LENGTH` is in nose distances; any point outside the magnetopause is cut. The fix round moved the Sun's effect into the shaders, so nothing is rebuilt while time plays.
- Task 6: the fixed "only the numbers above are data" line shows only on cards with rows. Cost: one condition.
- Task 7: the four framing problems (phone sheet, sunlit entry, Jupiter's tiny globe, small Earth) go to the whole-branch review's fix wave as one item. Cost: the goldens are re-shot once. **Done** in the final fix wave.
- Final fix wave: the Fields frame is capped at 12 radii (Jupiter opens on its inner shells; the zoom-out reaches the whole field); it fits both axes, and on a phone the free area above the card sheet; the zoom-in reaches 1.2 radii; choosing Fields turns the Sun 90 degrees to the side, for a body with a drawn field only. The fit uses min(aspect, 1 − inset), not the fix list's product of the two (which halved the field on a phone). Cost if wrong: constants and one formula in `explore.ts`, and the four goldens.
- Final fix wave: Venus's radar tag shows on Fields when the global radar toggle is on, because the globe shows radar there too.

## 7. Open decisions (waiting for the user)
As of 2026-12-19. The latest session note has the detail: [[2026-12-19-session-push-and-docs]].
- **Merging:** PRs #9 to #12 are open. The later branches are pushed without PRs.

## Exhibit data

The builder derives rocky relief and palettes from official rasters. Giants use measured latitude bands, and the Sun uses explicitly illustrative granules. The shared icosphere lets both styles use the same planetographic coordinates. [[0011-exhibit-stylized-models]]

## Exhibit staging

Lab, Exploded and Studio share a single-body showroom. Staging changes the lighting and presentation while preserving the body’s orientation for the date. The plaque carries the scientific citations. The camera fit includes the glass, the stand and the outer rings when visible. [[0012-exhibit-staging-showroom]] · [[2026-11-28-m2c3-exhibit-staging]]

## Moon and dwarf planet positions

The M3 design uses fitted JPL Horizons tables for the twelve additional moons and six Sun-centred orbits. The fit reports measure the error against the source vectors. Separate comparisons check corrected parent centres. M3.3 keeps the JPL orbit solution with each of the five numbered objects so catalogue rebuilds preserve the uncertainty information that belongs to those vectors. [[0013-moon-and-dwarf-planet-positions]] · [[JPL Small-Body Database]]

## Curated asteroids and comets

The visualizer advances JPL elements and adds a measured correction to match the same Horizons solution. This keeps orbital drift and observational uncertainty separate. The six new bodies appear as illustrative spheres in both styles. [[0014-small-body-orbit-corrections]] · [[JPL Small-Body Database#M4.1 elements and sizes]]

## Visibility and orbital references

Keep the full catalogue for physics and factual references. Apply filters to the rendered and searchable set. Removing a hidden planet from the calculation would break its moons. Use only structured dates for year comparisons and keep unknowns independent per field. A shared link carries preset settings without a device-local name. [[2026-12-16-m4-2-filters#Execution record]]

## Asteroid shape and attitude

Expose measured shape independently of simulated spin, colour and the diameter used for the scene. The [[NAIF asteroid shapes|geometry review]] admitted three closed meshes. The initial review left surface registration open. Ryugu links to the JAXA map guide separately. [[2026-12-16-m4-2-ryugu-products]] [[2026-12-16-m4-2-small-body-products]]

## Eros near-infrared contrast

Expose one measured band in the independent viewer. The two meshes agree closely enough to show regional variation. Individual locations can differ by tens of metres. Distinguish the missing and multiply mapped areas from dark terrain. Keep studio lighting off in this mode so it cannot be confused with reflectance. [[NAIF asteroid shapes#Eros near-infrared layer]] · [[2026-12-16-m4-2-eros-registration#Execution record]]

## Realistic rendering performance

Keep eclipse ranking, the partial shadow model and the quality presets. Only evaluate eclipses when an overlap can reach the rendered object. Keep the five octaves of interior grain and cache the fixed simplex gradients. The controlled measurements identified both costs in the main scene pass. [[2026-12-16-m4-2-medium-render#Execution record]]

The grain rule changed on December 18. Octaves finer than a pixel are skipped, because they cannot be drawn. A pixel sums at most 128 texels of a ring profile. [[2026-12-18-m4-2-exploded-margin#Where the time went]]

## Dates with no known position

Never point the camera at a body that has no position. Show the Sun overview, or the planet of a moon. Say which bodies are missing, separately from the accuracy of the planets. [[2026-12-18-m4-2-exploded-margin#Review of the older sections]]

## The Moon's dates and the Phobos table

On 2026-12-19 the user answered "dive in everything is good to go" to three open points. Read as: hide the Moon outside 1800 to 2051 ([[0008-moon-chebyshev-table#Amended 2026-12-19: no fallback]]), accept the 2,438,099-byte Phobos table, and let Claude make the M5 design choices.

## Bulk populations

Every dot is a real object with a well known orbit. The error is measured and shown, and the dots are hidden on dates where it would mislead. WebGL2 is enough, so WebGPU waits. Comets have one ellipse every two years. A number that the data cannot support, such as the period of a comet from far away, is left out. [[0015-bulk-populations-on-webgl2]]

## Spacecraft paths

A path from the Sun would miss the planets, because the app places those with approximate elements. During a flyby the path is measured from the planet as drawn. JPL Horizons is the only source of positions, and its small steps stay in. [[0016-spacecraft-paths-from-the-planet]]

## Neptune's far north

The user approved this on 2026-12-23. Hubble's map does not reach it, so it takes the colour of the nearest mapped latitude in every Realistic view and is labelled illustrative. Uranus's far south keeps its raw map outside Explore. [[2026-12-22-session-m6-spacecraft#Open for the user]]

## Spacecraft models

NASA's own files, checked by digest and by one published size, and not redrawn. Where NASA gives no answer (direction, New Horizons' colours), the app chooses and says so. [[NASA 3D Resources]] · [[2026-12-22-m6-spacecraft-design#11. Amendments while building M6.2]]
