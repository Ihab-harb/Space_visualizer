---
title: The next ten steps — program implementation plan (from 2026-11-27)
date: 2026-11-27
status: in progress (the user, 2026-11-27: "write an implementation plan for the next ten steps … start implementing each step after the other … subagent driven")
tags: [plan, roadmap, program]
---

# The next ten steps — program implementation plan

Back to [[Home]] · Replaces: [[2026-11-26-roadmap-next-five-steps]] (Steps 3 to 5 are folded in here) · Process: [[Start here]] §4 · Milestones: M2 spec §3 ([[2026-10-04-m2-cinematic-and-rich-bodies-design]])

> **For agentic workers:** this is a program plan. Each step below is one section. Each section gets its own spec and its own task-level implementation plan, written just before it starts, then runs with superpowers:subagent-driven-development. This note fixes the order, the scope, the done criteria and the rules that hold across all ten.

**Goal:** finish M2 (hardening and Exhibit mode), design and build M3 (moons and dwarf planets), and start M4 (curated small bodies).

**Why a program plan, not ten task plans** *(my call, Ruling P1 below)*: a task plan names exact files, signatures and tests. Each step changes the code that the next step's plan must name. Ten task plans written today would be wrong by Step 3. So this note fixes what each step delivers and how it is judged. The task plan for a step is written from the code as it stands when the step starts.

## Global Constraints (all ten steps)
- Every rule in [[Rules]] holds. Official sources only (NASA, JPL, NSSDCA, USGS, ESA, NAIF, IERS, STScI, IAU WGPSN), each value cited. Curated values keep their exact sentence. No Wikipedia or aggregators.
- Each step is one section: one branch, one spec in `Specs/`, one plan in `Plans/`, one ledger in `.superpowers/sdd/<plan-name>/`.
- **Branches stack locally**, each on the one before: `m2b5-chapters` → `h1-performance` → `h2-carry-over` → … Nothing is pushed, merged or opened as a PR without the user's "push" (Ruling P3).
- Specs are written on the builder's judgement and marked "for the user to read", with the calls in a "My calls" section and "Amended while building" at the end, as in M2b.4b and M2b.5 (Ruling P2).
- Per step: implementer per task (Sonnet; Opus for judgement or look work), Sonnet reviewer per task, Opus whole-branch review, one fix wave, one scoped re-review. Rulings and deferred minors go into the plan's Execution record before the ledger is deleted.
- Windows: `npm test` and `npm run typecheck` from PowerShell. Never two Playwright runs at once (`--workers=3` for the big sets). Never stop processes by name.
- Every commit ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Stage files by name. The vault is updated in the same step as the code. Plain, short sentences.
- Look work uses the screenshot-and-refine loop to the sael.net bar (see the memory note on the visual bar), with goldens copied into `Assets/<step>/`.
- `npm run textures*` and `npm run perf` run on this machine only (GB downloads, real GPU). New imagery follows spec §2 of M2: official maps only; a body with no official map gets an honest placeholder that says so.

## Review Focus (across steps)
1. **Frame time on the dev machine** (Intel UHD). No step may make Auto settle lower than it does after Step 1. Each step from 3 on runs `npm run perf` once and records the result.
2. **Citations under new data.** Every new body, map, mesh and caption keeps the caption rule and V1 (every displayed value links to its source). The all-files tests that exist for details and chapters must cover new bodies with no special cases.
3. **Old links keep working.** `?target=`, `explore=`, `view=`, `chapter=`, `jd=`, `quality=`, `fx=` and the new `style=` keep their meaning across all steps.
4. **Phone layout.** Each new panel, view or toggle has a 390x844 golden and a `layout.spec.ts` overlap check.
5. **Reduced motion and keyboard.** Each new motion (staging turns, fly view, orbit trails) has a reduced-motion path and a key or button, with a test.

---

## The ten steps

| # | Step | Branch | Kind | Needs network | User input |
|---|---|---|---|---|---|
| 1 | H1 Performance | `h1-performance` | Hardening | No | None (a discrete-GPU check is optional) |
| 2 | H2 Carry-over triage and fixes | `h2-carry-over` | Hardening | No | None |
| 3 | M2c.1 Stylized meshes and palettes (pipeline) | `m2c1-stylized-data` | Data | Yes (cached raw data reused) | None |
| 4 | M2c.2 Exhibit style in the app | `m2c2-exhibit-style` | Feature | No | None |
| 5 | M2c.3 Exhibit staging: Lab, Exploded, Studio | `m2c3-exhibit-staging` | Feature, look | No | None |
| 6 | M3 design: spec and split (no code) | `m3-design` | Design | Yes (source checks) | None |
| 7 | M3.1 Views and search | `m3-1-views-search` | Feature | No | None |
| 8 | M3.2 Major moons | `m3-2-major-moons` | Data and feature | Yes | None |
| 9 | M3.3 Dwarf planets | `m3-3-dwarf-planets` | Data and feature | Yes | None |
| 10 | M4.1 Curated small bodies | `m4-1-small-bodies` | Design, data and feature | Yes | None |

After Step 5, M2 is complete. After Step 9, M3 is complete.

---

### Step 1: H1 Performance
**Goal:** Auto quality settles higher than Low on the dev machine, or the vault says why it cannot.
**Starts from:** Auto settles at Low (about 100 ms a frame on High and Medium; effects off still about 33 ms). Four views were checked on SwiftShader only ([[render]], carry-over "Performance on integrated GPUs").
**Tasks (outline):**
1. Measure first: `npm run perf` per view (overview, each Explore view, chapters playing). Record a baseline table in the spec.
2. A frame-cost probe in dev builds (GPU timer query where available, CPU frame time otherwise), so each later change is measured the same way.
3. God rays and depth of field at half resolution, with an upsample; goldens must stay within the existing tolerance.
4. Cheaper base shaders where the profile points (for example, skip the night-lights and cloud passes on bodies off screen or below a pixel size).
5. Small per-frame costs: `matchMedia` in `FieldsModel.tsx`, per-frame allocations the profile finds.
6. Auto tier thresholds re-checked against the new numbers.
7. A real-GPU look at the four SwiftShader-only views (interior colour push, pins, names, Fields) on this machine's GPU, with screenshots in `Assets/h1/`.
**Done when:** each change has before and after numbers; Auto settles at Medium or better on the dev machine, or the spec's §12 says why not; goldens pass.

### Step 2: H2 Carry-over triage and fixes
**Goal:** the carry-over note ([[2026-10-05-m2a1-carry-over]], about 100 items) is sorted, and the "fix now" group is fixed.
**Tasks (outline):**
1. Triage: each open item gets one label: fix now, move to M2c, move to M3, or drop (with a reason). The note is rewritten as a table.
2. Quick wins already named: `hotkeys.ts` and `hotkeys.test.ts` to UTF-8; the parked Fields-turn cancel; the M2b.5 items (focus when the bar or a card unmounts on a phone, Tab inside chapter controls, a stepped progress line under reduced motion, the overview trailing space); the `aria-disabled` fix for the Exhibit button (done properly in Step 4).
3. The rest of the "fix now" group, batched by area (pipeline, state, UI, camera), one task per area.
4. The camera framing that leaves room for the chapter bar (M2b.5 carry-over).
5. From H1 Task 5: when the GPU timer is missing (no `EXT_disjoint_timer_query_webgl2`), the CPU runs ahead of the GPU at High and the backlog shows as 1.7 to 4.3 s frames in Explore (the cause is consistent with this, not yet proven; confirm it with a fence or `gl.finish` test first). Cap the frames in flight in that case (for example a `gl.fenceSync` wait), and check T4 with the timer forced off.
6. From H1 Task 7: with the Sun in frame (the `overview` and `sun` perf views), Medium still costs about 36 to 38 ms GPU, mostly the god rays and the flare, so Auto settles at Low there. Make the visible-Sun effects cheaper at Medium (for example fewer ray samples or a smaller flare buffer), measured with `npm run perf`.
7. From the H1 final review: measure the frame GPU time over the composer only (or define T2 on the pass sum) and reset the probe log before each perf window, which may explain the 0.9 ms T2 miss in Explore Exploded; decide on the Medium flare ghosts with item 6; a preallocated ring buffer for the frame-cost log; make the quality leak loop visit Medium with effects on.
8. From H1: the e2e test "a leave while Fields opens returns the camera, rotation and interface exactly as before" (`e2e/fields.spec.ts:175`) failed twice under load (3 workers) and passed alone each time. Find the cause (a stall from the first Fields frame landing in the next frame's delta is suspected) and fix the test or the code.
**Done when:** every item has a label; every "fix now" item is fixed or re-labelled with a reason; the focused end-to-end set passes in one run.

### Step 3: M2c.1 Stylized meshes and palettes (pipeline)
**Goal:** a pipeline step builds the Exhibit data for each body from official elevation and colour data: a faceted low-poly mesh and a small palette, labelled **stylized**.
**Data:** MOLA (Mars), GEBCO (Earth), the CGI Moon Kit (Moon), Magellan (Venus), MESSENGER (Mercury). The giants have no elevation, so they get latitude bands from the OPAL colour maps. The Sun gets a granulated palette from its official colour (as cited today). All of these sources are already in the vault; no new source is expected. If one is, it gets a source note first.
**Tasks (outline):** mesh decimation (an icosphere of fixed facet count displaced by elevation, with a cited vertical exaggeration shown on screen); palette quantization (k-means in a perceptual colour space, a fixed palette size); the giants' band extraction; output files with provenance; tests for determinism and size budgets; `npm run data:offline` rebuilds them from the cache.
**Done when:** every body has a stylized mesh and palette file under a size budget, each with provenance, and the data tests pass.

### Step 4: M2c.2 Exhibit style in the app
**Goal:** the disabled Exhibit button comes alive. Realistic ↔ Exhibit switches every body to its stylized look.
**Tasks (outline):** a `style` field in the state and `style=realistic|exhibit` in the URL; a stylized body renderer (flat-shaded facets, the palette, soft rim light); a visible **stylized** label and its explanation in the facts drawer; Explore, pins, Fields and chapters keep working in Exhibit; the control panel toggle with `aria-pressed`; goldens for each body kind and the phone.
**Done when:** every golden view passes the look checklist in both styles, and old links open in Realistic.

### Step 5: M2c.3 Exhibit staging: Lab, Exploded, Studio
**Goal:** the M2 spec §9 staging. M2 is complete after this step.
**Tasks (outline):** an exhibit stand with dials (date, scale) as a 3D model built in code; soft studio lighting with shadow maps (local scene scale); strong depth of field; glass shells with refraction and Fresnel; three views: Lab, Exploded (reusing the M2b.3 cutaways) and Studio; chapters in Exhibit use these views; reduced-motion paths; perf check against Step 1's numbers.
**Done when:** the three views pass the look checklist, the perf budget holds, and the M2 line in [[Code quality and requirements]] is closed.

### Step 6: M3 design (spec and split, no code)
**Goal:** the M3 spec, the split into M3.1 to M3.3, and the source notes it needs.
**Topics:** which bodies (proposed: the Galilean moons, Titan, Enceladus, Mimas, Iapetus, Triton, Phobos, Deimos; Pluto and Charon, Ceres, Vesta, Eris, Makemake, Haumea); positions (JPL satellite mean elements or Horizons Chebyshev tables as in [[0008-moon-chebyshev-table]], each with a measured accuracy per [[0004-measured-accuracy]]); imagery (USGS and NASA maps from Galileo, Cassini, New Horizons, Dawn; honest placeholders for the rest); details (the M2b.1 schema, so moons get the drawer, Explore and chapters); the views (top-down, from-body, fly) and search.
**Done when:** the M3 spec is written, each needed source has a vault note with its licence and URL, and decisions are written as ADRs where they choose between options.

### Step 7: M3.1 Views and search
**Goal:** the M3 views and search, built on today's bodies so they are ready when the moons arrive.
**Tasks (outline):** a top-down view (orthographic or high-altitude, with orbit lines); a from-body view (stand on a body and look at the sky, with the Sun and planets placed by the ephemeris); a fly view (free flight with keyboard and touch); a search box over every body and landmark; a layers panel (orbits, labels, pins, fields); URL parameters for each; reduced motion and phone layouts.
**Done when:** each view has e2e tests and goldens, and search finds every catalogue body and landmark.

### Step 8: M3.2 Major moons
**Goal:** the major moons from the M3 spec, with positions, imagery and details.
**Tasks (outline):** the position source per the M3 decision, with an accuracy test against Horizons; the catalogue entries and the details files (M2b.1 schema, cited); official maps through `npm run textures`; placeholders that say so where no map exists; chapters and Explore work for each moon with no special cases; goldens for Jupiter's and Saturn's systems.
**Done when:** every moon in the spec is drawn at the right place within its measured accuracy, has a cited drawer, and passes the all-files tests.

### Step 9: M3.3 Dwarf planets
**Goal:** the dwarf planets from the M3 spec, with Charon, positions, imagery and details. M3 is complete after this step.
**Tasks (outline):** the same shape as Step 8, with the orbit lines for the far bodies and the scale problems they bring (floating origin and log depth, per [[0003-floating-origin-and-log-depth]]); New Horizons maps for Pluto and Charon; Dawn maps for Ceres and Vesta; placeholders for Eris, Makemake and Haumea.
**Done when:** as Step 8, plus the top-down view frames the Kuiper belt bodies.

### Step 10: M4.1 Curated small bodies
**Goal:** the M4 spec and its first section: a curated set of named comets and asteroids, with filters.
**Tasks (outline):** the M4 spec (the split into M4.1 curated bodies and filters, M4.2 later); orbital elements from the JPL Small-Body Database API (a new source note); a curated list (for example, the mission targets and the best-known comets), each cited; orbit lines and markers that scale with distance; filters by kind (comet, near-Earth asteroid, main belt); the drawer for small bodies.
**Done when:** each curated body is drawn from cited elements, the filters work, and the M4.1 goldens pass.

---

## Risks
- **Size and time.** M2b.5 took about a day of agent time. Ten steps take many days. Each step's ledger survives context compaction; this note's Execution record shows the active step.
- **Network and downloads.** Steps 3, 8, 9 and 10 fetch official data. If a source is down, the step pauses that task, records it, and moves on to tasks that do not need it.
- **The look on a weak GPU.** Exhibit staging (Step 5) is the costliest effect so far. Step 1's budget is the gate.
- **Long unpushed stack.** Ten local branches stack on two unpushed ones (`m2b4b-fields`, `m2b5-chapters`). Nothing is lost locally, but review on GitHub waits for the user's "push".

## Rulings for the program
- **Ruling P1:** a program plan now, and each step's task plan when it starts — task plans name exact files and signatures, which earlier steps change — cost if wrong: the user sees only outlines for Steps 2 to 10 until each starts.
- **Ruling P2:** specs and plans are written on the builder's judgement and execution does not wait for the user to approve them — the user asked to "start implementing each step after the other" — cost if wrong: a step built on a call the user would change; each spec lists its calls so they can be undone.
- **Ruling P3:** no push, merge or PR in any step — CLAUDE.md says push only when asked; the user has not said "push" for `m2b4b-fields` or `m2b5-chapters` — cost if wrong: the user says "push" later and the stack goes up at once.
- **Ruling P4:** `m2b5-chapters` is kept as is (finish option 3), and Step 1 branches from it — the user's reply set new work instead of choosing an option — cost if wrong: none; the branch is untouched.
- **Ruling P5:** each step's spec and task plan are drafted by an Opus subagent from the code, and the controller checks them against the writing-plans checklist before execution — this keeps the controller's context for coordination over ten steps — cost if wrong: a plan with a gap a self-written plan would not have; the per-task reviews catch most of them.
- **Ruling P6:** the old roadmap's Step 1 (push `m2b4b-fields`, PR #10, merge #9 and #10) stays with the user; it is not one of the ten — it needs "push" and "merge" — cost if wrong: none.

## Execution record
| Step | Branch | Spec | Plan | Status |
|---|---|---|---|---|
| 1 | `h1-performance` | [[2026-11-27-h1-performance-design]] | [[2026-11-27-h1-performance]] | complete (review, fix wave and re-review done); not pushed |
| 2 | `h2-carry-over` | [[2026-11-28-h2-carry-over-design]] | [[2026-11-28-h2-carry-over]] | spec and plan written |
| 3 | `m2c1-stylized-data` | — | — | not started |
| 4 | `m2c2-exhibit-style` | — | — | not started |
| 5 | `m2c3-exhibit-staging` | — | — | not started |
| 6 | `m3-design` | — | — | not started |
| 7 | `m3-1-views-search` | — | — | not started |
| 8 | `m3-2-major-moons` | — | — | not started |
| 9 | `m3-3-dwarf-planets` | — | — | not started |
| 10 | `m4-1-small-bodies` | — | — | not started |
