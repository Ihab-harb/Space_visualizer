---
title: Roadmap — the next five steps (from 2026-11-26)
date: 2026-11-26
status: Step 2 done (M2b.5); Steps 3 to 5 replaced by [[2026-11-27-next-ten-steps]] on 2026-11-27; Step 1 waits for the user
tags: [plan, roadmap]
---

# Roadmap: the next five steps

Back to [[Home]] · Milestones: M2 spec §3 ([[2026-10-04-m2-cinematic-and-rich-bodies-design]]) · Process: [[Start here]] §4

This note is a roadmap, not an implementation plan. Each step below that is a section still starts with its own brainstorm, spec and plan, as [[Start here]] §4 says. The user approves or reorders the steps.

## Where the project stands (2026-11-26)

- **On `main`:** M1, M2a.1 to M2a.3, M2b.1 to M2b.3 and the cloud setup (PRs #1 to #8, all merged).
- **M2b.4a, feature pins:** finished on `m2b4a-pins`, pushed, **PR #9 open** against `main`. Tasks 12 and 13 (more Earth landmarks, Australia) are in it.
- **M2b.4b, fields and aurora:** finished on `m2b4b-fields`, stacked on `m2b4a-pins`. All eight tasks are done. The whole-branch review, fix wave and scoped re-review are done (`858fa87`). One Minor is parked: [[2026-10-05-m2a1-carry-over]], "Camera (final fix wave re-review)". **Not pushed; no PR.** 1,405 unit tests, typecheck clean.
- **M2b, what is left:** M2b.5, per-body chapters. The "mission timeline" view in M2 spec §8 is also not built yet. Missions show only as a list in the facts drawer.
- **Open debt:** the carry-over note has about 100 deferred minors. Four views were checked on SwiftShader only: the interior colour push, pins, names and Fields. On the dev machine (Intel UHD), Auto quality settles at Low.

## The five steps

| # | Step | Kind | Size | Needs from the user |
|---|---|---|---|---|
| 1 | Close M2b.4 | Finish and merge | Small | "Push", then "merge" |
| 2 | M2b.5 Chapters (and the mission timeline) | Section | Large, likely split in two | Brainstorm answers, spec approval |
| 3 | M2 hardening: performance and the carry-over | Section | Medium | A real GPU for a check, if possible |
| 4 | M2c Exhibit mode | Section | Large, split in two | Brainstorm answers, spec approval |
| 5 | M3 design: moons and dwarf planets | Spec and split | Medium (no code) | Brainstorm answers, spec approval |

Steps 1 and 2 have a fixed order. Step 3 can move: before M2c (recommended), or after it. Step 5 can start once M2 is done.

---

### Step 1: close M2b.4

**Goal:** both halves of M2b.4 are on `main`, and the vault says so.

1. Push `m2b4b-fields` (HTTPS through `gh`, see [[Start here]] §3).
2. Open **PR #10**, `m2b4b-fields` → `m2b4a-pins` (stacked), titled after the section.
3. When the user says to merge: PR #9 into `main`, then point PR #10 at `main` and merge it. Use merge commits, never squash.
4. Vault: update [[Home]], [[Start here]] §6 and the M2b.4b plan status, and add the PR numbers to [[Changelog]].

**For the user to do in this step (optional, but it has waited a while):**
- Look at Explore (Interior, Surface and Fields) on a real GPU. It has only been checked on SwiftShader.
- Read the M2b.4b spec. It was written on the builder's judgement: §11 has the calls and §12 has "Amended while building". The M2b.2 spec is also still marked "drafted for the user to review" in [[Home]].

**Done when:** PRs #9 and #10 are merged, and `main` passes `npm test`, `npm run typecheck` and the focused end-to-end set.

---

### Step 2: M2b.5, per-body chapters

> **Update (2026-11-26):** the spec [[2026-11-26-m2b5-chapters-design]] and the plan [[2026-11-26-m2b5-chapters]] are written on the builder's judgement. The questions below are answered there (§11). Chapters are generated from the cited data, so it is one section, not 5a and 5b.

**Goal:** the last M2b view, as in M2 spec §8: "per-body chapters in the bottom bar that play themselves". This is the sael.net "self-playing chapters" look. When it is done, M2b is complete.

**What it builds on:**
- **Tour** ([[camera]]): flights, dwells, and exit on any input. A chapter is a scripted Tour for one body.
- **Explore** ([[ui]], [[scene]]): the Interior, Surface and Fields views. Chapters move between them. They do not draw anything new.
- **Details data** (M2b.1): every caption must come from a cited value or a quoted official sentence.

**Proposed scope (for the brainstorm):**
- A chapter bar in the bottom bar. It has play and pause, previous and next, and a progress line. A chapter can be linked by URL (for example `chapter=<body>:<n>`).
- About four to six chapters per body, for example: Overview, Inside, Surface, Fields, Missions.
- A **mission timeline**: the missions from M2b.1 on a time axis, as a chapter beat and in Explore. It is the one M2 §8 view not yet built.
- Reduced motion, a phone layout, and keyboard control. Any input pauses, as with the Tour.
- Earth's chapters show the Moon. The carry-over item "cloud shadows (M2b Earth chapters)" is decided here: fix it or drop it.

**Questions for the brainstorm:**
1. Which bodies get chapters: all nine and the Moon, or a first set (Earth, Mars, Jupiter, Saturn) and the rest later?
2. Captions: quoted official sentences only, or short plain captions that each link to a cited value?
3. Should a chapter control time (for example, jump to an eclipse date or a mission arrival)? The Tour never changes time.
4. Split: **M2b.5a**, the chapter engine, the bar, the timeline and one body end to end; then **M2b.5b**, the other bodies. Recommended, because the content is most of the work.

**Done when:** every chosen body plays its chapters from start to end and back to the user. Every caption is cited. Goldens are reviewed through the screenshot-and-refine loop.

---

### Step 3: M2 hardening, performance and the carry-over

**Goal:** M2a and M2b run well before M2c adds costlier effects. M2c adds shadow maps, glass refraction and strong depth of field.

**Why now:** on the dev machine, Auto quality settles at Low (about 100 ms a frame on High and Medium). Effects-off still costs about 33 ms. No discrete GPU has ever been measured ([[render]], carry-over "Performance on integrated GPUs"). Four views were checked on SwiftShader only.

**Proposed scope:**
- **Measure first.** Run `npm run perf` on the Intel UHD, and on a discrete GPU if one is available. Make a profile of each Explore view.
- **Known candidates:** god rays and depth of field at half resolution, and cheaper base shaders. Also small per-frame costs, such as `matchMedia` in `FieldsModel.tsx`.
- **Carry-over triage:** sort each open item into one of three groups: fix now, move to M2c, or drop. Then fix the "fix now" group. Quick wins are already listed, such as the parked Fields-turn cancel and the non-UTF-8 `hotkeys.ts`.
- **Real-GPU check** of the four SwiftShader-only views, with the user's hardware or a screenshot from it.

**Questions for the user:** is there a machine with a discrete GPU to test on? What frame time on the dev machine counts as good enough (for example, Medium at 33 ms)?

**Done when:** each change is measured before and after. The carry-over note is triaged. Auto picks a higher tier on the dev machine, or the note says why it cannot.

---

### Step 4: M2c, Exhibit mode

**Goal:** the second style in M2 spec §9: low-poly planets, labelled **stylized**, built from official elevation and colour data, with Lab and Studio staging. The disabled Exhibit button in the control panel comes to life. M2 is complete after this step.

**Proposed split:**
- **M2c.1, stylized bodies:** a pipeline step that builds faceted meshes with fewer colours from official data. The data is MOLA for Mars, GEBCO for Earth, the CGI Moon Kit for the Moon, Magellan for Venus and MESSENGER for Mercury. The giants have no elevation, so they use bands from the OPAL colour maps. Add the Realistic ↔ Exhibit toggle, with the `aria-disabled` fix from the carry-over.
- **M2c.2, staging:** an exhibit stand with dials, soft studio lighting with shadow maps, strong depth of field, and glass shells (refraction and Fresnel). Views: Lab, Exploded (reusing the M2b.3 cutaways) and Studio.

**Questions for the brainstorm:** how far to stylize (the facet count, the palette size); whether Exhibit keeps the time-accurate positions or is a single-body showroom; how chapters (Step 2) look in Exhibit.

**Done when:** every golden view passes the look checklist in both styles. "Exhibit style is M2c" is the open line in [[Code quality and requirements]].

---

### Step 5: M3 design, moons and dwarf planets

**Goal:** the brainstorm, spec and section split for M3. Only the first section's plan is written in this step, and no code. M3 is the first step past the inner Solar System scene. It is the road to "grows to stars and galaxies".

**Scope from M2 spec §3:** dwarf planets, major moons, top-down, from-body and fly views, layers, and search.

**Topics for the brainstorm:**
- **Which bodies:** for example, the Galilean moons, Titan, Enceladus, Triton, Pluto and Charon, Ceres, Eris, Makemake and Haumea. The list is fixed in the spec.
- **Positions:** Horizons tables in the style of [[0008-moon-chebyshev-table]], or the JPL satellite mean elements. Each needs a measured accuracy ([[0004-measured-accuracy]]).
- **Imagery:** official USGS or NASA maps where they exist (Galileo, Cassini, New Horizons, Dawn). Bodies with no maps get an honest placeholder that says so.
- **Details:** reuse the M2b.1 schema, so moons get the drawer, Explore and chapters.
- **Split:** for example, M3.1 the views and search, M3.2 the major moons, M3.3 the dwarf planets.

**Done when:** the M3 spec is approved and the M3.1 plan is written.

## Not in the next five steps

M4 (curated small bodies and filters), M5 (bulk populations, and a WebGPU re-check), M6 (spacecraft) and M7 (deploy and scale), as in M2 spec §3.
