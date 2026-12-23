---
title: Code quality and requirements
tags: [handbook, quality, requirements]
date: 2026-11-20
---

# Code quality and requirements

Back to [[Handbook]] · Rules: [[Rules]] · Setup and commands: `docs/SETUP.md`

What the app must do, how well, and the standards the code is held to.

## 1. Requirements

### 1.1 Goals and success criteria (design spec §1, M2 spec §1)
| Requirement | Measure | Status (2026-12-20) |
|---|---|---|
| Positions match JPL Horizons within each model's documented accuracy, for any date in range | Tests against committed Horizons vectors; measured error stored and shown | Met (planets within 3× nominal, Neptune Table 1 within 10×; Moon ≤ 0.904 km inside its table; all 18 M3 tables within their targets; seven M4 tables measured in [[0014-small-body-orbit-corrections]]) |
| Every displayed value links to its source; the build fails if one lacks a source | Zod and `sourceId` resolution; citation UI tests | Met |
| Accuracy, information and visuals equally weighted | Design reviews and golden views | Ongoing |
| 60 fps on a mid-range laptop; 60 fps at High on a desktop GPU and at Medium on a mid-range laptop; Auto settles without oscillating | `npm run perf` on a real GPU; Auto controller tests | On the Intel UHD all 21 views settled at Medium. Frame medians were 16.6 to 16.8 ms. High took 63.32–96.22 ms GPU. Discrete GPU measurement remains open ([[render]]). |
| Golden views pass the look checklist in both styles | Reviewed screenshots in `Assets/` | 99 captures compared with the saved views on December 18. [[2026-12-16-session-m4-2-regression#Screenshots]] |
| No regressions in accuracy tests or the citation rule | `npm test` | Met |

### 1.2 Functional requirements, by section (each spec has the full list)
- **M1 Foundation:** Sun and eight planets at their real positions for any date; time controls (play, pause, reverse, speed steps, date input, Now, validity warning); Orbit and Follow views; information panel with every value cited; regions interface; URL state. [[2026-10-04-solar-system-visualizer-design]]
- **M2a.1 Imagery and shading:** official surface maps per body with tiered textures; Earth's night lights, clouds and atmosphere; relief from elevation; Hubble OPAL giants; rings with shadows; animated Sun; the star sky. [[2026-10-04-m2a1-imagery-and-shading]]
- **M2a.2 Effects and quality:** bloom, god rays, lens flare, streaks, depth of field, AgX tone mapping with scene-driven exposure, chromatic aberration, vignette, grain; Camera-effects toggle; Auto, High, Medium and Low quality. [[2026-10-05-m2a2-cinematic-effects-and-quality]]
- **M2a.3 Interface and Tour:** header with headline, chips and a narrative; glass control panel; pill labels; facts drawer with Imagery; Tour; Venus radar view; keyboard shortcuts. [[2026-10-07-m2a3-interface-and-tour]]
- **M2b.1 Body details:** interior layers, atmosphere composition, magnetic field, missions and discovery, named features, each cited. [[2026-10-10-m2b1-body-details-design]]
- **M2b.2 The Moon:** accurate Moon position, Earth off the barycentre, Moon imagery and shading, eclipses, phase. [[2026-10-29-m2b2-moon-design]]
- **M2b.3 Explore:** Explore mode with Exploded and Half-section interior views, floating layer labels, depth ruler, composition chart. [[2026-10-30-m2b3-explore-interior-design]]
- **M2b.4a Feature pins:** Surface and Interior tabs; landmark pins with cited cards; an All features list with search; turn-to-feature; Earth landmarks worldwide; size note; feature light. [[2026-11-15-m2b4a-feature-pins-design]]
- **M2b.4b Fields and aurora:** a Fields tab in Explore (key 4, `view=fields`); field lines from the cited tilt, flowing particles, a magnetopause at its quoted distance and aurora ovals where a sentence says so, all labelled illustrative; a Fields card with every number cited; nothing drawn for bodies without a global field. [[2026-11-19-m2b4b-fields-and-aurora-design]]
- **H1 Performance:** Auto settles at Medium on the dev GPU; a frame-cost probe; the flare returns early when hidden; Medium has no MSAA, depth of field or streaks. [[2026-11-27-h1-performance-design]]
- **M2c.3.** Lab, the staged interiors and Studio are complete. [[2026-11-28-m2c3-exhibit-staging]]
- **M3.1.** The camera, search and layer checks are recorded in [[2026-12-11-session-m3-1]].
- **M3.2.** Check all 21 bodies, their citations, per-body details, chapter captions and Exhibit models. A moon outside its position table must stay hidden unless a fallback is available. Verify the transit, phone layouts and both planet systems. The startup comparison allows up to one extra second for eleven moons. [[2026-12-11-m3-2-major-moons]]
- **M3.3.** Five dwarf planets, Charon and Vesta, with Top-down framing at Kuiper belt distances. [[2026-12-15-m3-3-dwarf-planets]]
- **M4.1.** Curated asteroids and comets on corrected JPL orbits, with quick filters. [[2026-12-15-m4-1-small-bodies]]
- **M4.2.** Property filters and presets, measured shapes and the optional Eros map. A body with no position at the date is not drawn, is named in the bottom bar and never holds the camera. [[2026-12-16-m4-2-filters]] · [[2026-12-18-m4-2-exploded-margin]]
- **M5.1.** 99,527 real small bodies as switchable dots, with a measured error and a date window. [[2026-12-19-m5-1-populations]]
- **M5.2.** 1,168 comets, and a name, card, search and link for each of the 100,695 objects. [[2026-12-20-m5-2-comets-and-picking]]
- **M6.1.** Seven spacecraft on their JPL paths, with flybys measured from the planet, cited moments and no download before a spacecraft is shown. [[2026-12-22-m6-1-spacecraft-paths]]
- **M6.2.** NASA's 3D models of the seven, at real size within 5% of a published one, loaded only when near. What is illustrative is labelled. [[2026-12-23-m6-2-spacecraft-models]]

### 1.3 Non-functional requirements
| Area | Requirement | Where stated |
|---|---|---|
| **Offline and static** | The app runs from committed files with no network at run time; deployable as a static site (M7) | Design spec §1, §4.3 |
| **Scale** | No jitter from a moon's surface to the edge of the Solar System; architecture ready for galaxy scales | [[0003-floating-origin-and-log-depth]] |
| **Error handling** | Core data fails: full-screen error with Retry. Optional data fails: the app continues with a notice. No WebGL: an explanatory message. Texture missing: labelled plain colour. Details loading or failed: a status line and Retry. Out-of-range dates: warning and "approximate" marks | Design spec §8; M2b.3 and M2b.4a fix waves |
| **Robustness** | Dates far outside every model range stay finite (no `NaN`); a backgrounded tab advances time by at most a capped step; degenerate camera poses never produce `NaN` matrices; invalid date input is rejected with a readable message | M1 plan Review Focus |
| **Accessibility** | Full keyboard operation; ARIA labels and roles; focus kept inside the overlay when items disappear; `prefers-reduced-motion` respected (transitions cut) | Design spec §7; M2a, M2b specs |
| **Responsive** | Panels become bottom sheets on phones; labels become numbered dots with a list; tested at five viewports | M2 spec §4, §7; `e2e/layout.spec.ts` |
| **Size** | Committed textures ≤ 60 MB; the Moon table about 2 MB | [[0006-webp-tiers-ktx2-deferred]]; [[0008-moon-chebyshev-table]] |
| **Reproducibility** | `npm run data:offline` rebuilds all data from the cache with no network | Design spec §4.3 |
| **Honesty** | Illustrative visuals labelled (Fields: lines, particles, shell and aurora, with a fixed line that only the numbers are data); estimates labelled; measured accuracy shown; out-of-range positions marked | M2 spec §2; [[0004-measured-accuracy]]; [[0009-peer-reviewed-papers-for-estimates]] |

## 2. Code standards

### 2.1 Language and structure
- **TypeScript 7, `strict: true`,** ESM, `verbatimModuleSyntax`, `isolatedModules`. `npm run typecheck` must be clean.
- **Pure core:** `src/core` imports nothing from React, three.js, stores or UI. Pure functions are tested directly.
- **Pure models beside thin React wiring:** quality, exposure, camera turns, label layout, feature lists and the feature light are pure functions; the components only apply them. This keeps behaviour testable without WebGL.
- **One owner per concern** (keys, quality, the Explore frame geometry) and a fixed frame order.
- **Small, focused files;** a file that grows a lot in one change is flagged in review.
- **No new dependencies** without a reason; existing patterns first (cached fetchers, the source registry, Zod schemas).

### 2.2 Data code
- Every fetcher goes through the cache (`fetchCached`, `fetchBinaryCached`), so offline builds work.
- Every parser has tests on real recorded fixtures.
- Validation errors name the exact field path; the build writes nothing on any failure.
- Curated values are checked against their quoted sentence on the fetched page.

### 2.3 Rendering code
- Custom `ShaderMaterial`s with log-depth chunks, object-space lighting with directions computed in float64, ASCII-only and NaN-safe GLSL.
- Materials and geometries created in `useMemo` are disposed.
- Look constants live in one place (`illustrative.ts`, `quality.ts`, the effects modules), named, with the reason for their value recorded when tuned.

### 2.4 Interface code
- Every value rendered with its citation number; sources listed and linked.
- Accessible names and roles on every control; keyboard paths for everything a pointer can do (one known gap: Tab does not reach the pins, left for later by the user; the list gives a full keyboard path).
- Esc steps back one level at a time (chart, card, list, then leave).

## 3. Testing

| Layer | Tool | What it covers | Size (2026-12-23) |
|---|---|---|---|
| Unit | Vitest (`npm test`) | Core maths and ephemerides against Horizons, time scales, Kepler edge cases, parsers on fixtures, quote checks, build checks, stores, camera and layout maths, UI components with Testing Library, placement guards on the committed maps | 2,539 tests in 233 files |
| Type | `tsc --noEmit` (`npm run typecheck`) | The whole repo | Clean |
| Data | `npm run data:offline` (and `npm run data` online) | Every value sourced, every quote on its page, every record found and in its country | 349 sources, 35 bodies, 35 details files, seven spacecraft |
| End-to-end | Playwright with SwiftShader (`npx playwright test`) | App load, selection, views, quality presets, effects toggle, Tour, drawer, details, Explore, pins, layout at five viewports, golden views; fails on any page or shader error | 360 tests in 22 spec files. The full run of 2026-12-23 passed 359 in 48.2 minutes. The other passed after a fix to the test |
| Performance | `npm run perf` (real GPU, local only) | Frame time and GPU time per view and preset (24 views), GPU time per pass, Auto settling per view over 45 s, the effect breakdown, cold startup | 162 checks on the Intel UHD, all passed on 2026-12-18. The longest timer-off submission gap was 103.0 ms. [[2026-12-16-m4-2-regression#GPU medians on December 18]] |
| Visual | Golden screenshots in `Assets/` | The look checklist | Reviewed per visual task |

**Practices:** test first; a failing test for every fix; fixtures from real responses; no pixel diffs; one Playwright run at a time; Vitest from PowerShell on Windows.

## 4. Review gates
1. **Per task:** a fresh reviewer checks spec compliance (missing, extra, misunderstood) and code quality (separation, error handling, duplication, edge cases, tests that assert something real). Findings are graded Critical, Important or Minor; Critical and Important are fixed before the task closes.
2. **Per branch:** a whole-branch review on the most capable model, one fix wave, one scoped re-review.
3. **Deferred minor findings** go to the carry-over note ([[2026-10-05-m2a1-carry-over]]) with their section.

## 5. Known quality debts (summary)
The full, current list is in [[2026-10-05-m2a1-carry-over]]. The main ones:
- No measurement on a discrete GPU yet. The Intel UHD has been checked through M4.2.
- The complete hardware suite has not been repeated since the last speed work. The affected views were.
- Tab does not reach the pins; the feature list stays open beside the card on desktop (both left for later by the user).
- Some hyphenated layer dimensions remain illustrative until the quotation checks can verify them.
- Fields framing and motion were checked on the Intel UHD in H1 and H2. Discrete GPU coverage remains open.
- `schemaVersion` stays 1 though fields became required.
