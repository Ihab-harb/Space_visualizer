---
title: M6.1 Spacecraft paths, moments and facts
date: 2026-12-22
tags: [plan, m6]
---

# M6.1 Spacecraft paths, moments and facts

Spec: [[2026-12-22-m6-spacecraft-design]]. Branch `m6-spacecraft`, from `m5-2-comets-and-picking`. Built in one session, task by task, then reviewed as a whole.

**Goal:** seven missions at their real places on their real paths, with moments to jump to and cited facts.

**Architecture:** each mission is a catalogue body with a new orbit type, `trajectory`. A small index loads at the start. The path of a mission loads when the mission is first shown, and a new catalogue takes the place of the old one. `systemState` places a craft from the Sun, from a planet as the app draws it, or from a mix during the overlap.

**Limits from the spec:** fit within 0.01% of the distance from the centre and at most 1,000 km (1 km near a planet). All files at most 1.5 MB. No path file at the start. Medium below 14 ms median. Every value cited.

**Review focus**

- A date outside the mission, or a link to one: no marker, no camera at the Sun's centre, a card that says when it flew.
- A mission chosen before its file has arrived, or whose file fails.
- Joins between Sun-centred and planet-centred parts: no jump, also when time runs backwards.
- Places that assume a round body: Explore, Chapters, From-body, the facts drawer, the tour, Top-down, filters and counts.
- A saved view or preset with missions switched on.

## Tasks

- [x] **1. Path core.** `src/core/spacecraft/path.ts`: `decodePath(buffer, knots): FlightPath`, `arcState(path, arc, jd): {positionKm, velocityKmS}`, `centreWeights(orbit, jd): {arc, weight}[]`, `nearCentre(orbit, jd): Arc | null`. `TrajectoryOrbitSchema` and `mission` in `src/core/catalog/schema.ts`. `systemState` and `hasPosition` handle the new type. Tests: a known ellipse within the tolerance; weights sum to 1; no jump across a join in steps of a minute; unknown without a path or outside the dates.
- [ ] **2. Data.** `pipeline/build/spacecraft.ts` (missions, sections, refinement by halving), `pipeline/scripts/fetchSpacecraft.ts` (`npm run spacecraft`, `--offline`), `pipeline/curated` moments with exact quotes. Output: `public/data/solar-system/spacecraft/index.json` and one `.bin` per mission. Check file with independent Horizons samples in `pipeline/reference/spacecraft-check.json`. Tests: the committed files against the check file; every flyby moment within one day of the closest approach on the path; total size.
- [ ] **3. State.** `src/state/spacecraftStore.ts`: `shown`, `status`, `setShown`, `toggle`, `load`, `showCraft(id)`, `showMoment(id, momentId)`. Choosing a mission shows it. `craft=` in links and presets. The index joins the catalogue in `loadCatalog`; without it the app still opens.
- [ ] **4. Scene and camera.** `src/scene/spacecraft/CraftMarker.tsx`, `FlightLine.tsx`. The camera waits for a path that is still loading. View distances from the planet or the Sun.
- [ ] **5. Interface.** `SpacecraftControls`, `SpacecraftCard`, "See it" in the Missions timeline, search.
- [ ] **6. Checks.** Browser tests, reviewed screenshots, GPU view, whole-branch review and fixes.
- [ ] **7. Close.** README, setup guide, vault, source register.

## Execution record
