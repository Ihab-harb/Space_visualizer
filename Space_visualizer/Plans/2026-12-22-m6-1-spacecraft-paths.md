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
- [x] **2. Data.** `pipeline/build/spacecraft.ts` (missions, sections, refinement by halving), `pipeline/scripts/fetchSpacecraft.ts` (`npm run spacecraft`, `--offline`), `pipeline/reference/spacecraft.json` with moments and exact quotes. Output: `public/data/solar-system/spacecraft/index.json` and one `.bin` per mission. Check file with independent Horizons samples in `pipeline/reference/spacecraft-check.json`. Tests: the committed files against the check file; every flyby moment within one day of the closest approach on the path; total size.
- [x] **3. State.** `src/state/spacecraftStore.ts`: `shown`, `status`, `setShown`, `toggle`, `load`, `showCraft(id)`, `showMoment(id, momentId)`. Choosing a mission shows it. `craft=` in links and presets. The index joins the catalogue in `loadCatalog`; without it the app still opens.
- [x] **4. Scene and camera.** `src/scene/spacecraft/CraftMarker.tsx`, `FlightPath.tsx`. The camera waits for a path that is still loading. View distances from the planet or the Sun.
- [x] **5. Interface.** `SpacecraftControls`, `SpacecraftCard`, "See it" in the Missions timeline, search.
- [x] **6. Checks.** Browser tests, reviewed screenshots, GPU view, whole-branch review and fixes.
- [x] **7. Close.** README, setup guide, vault, source register.

## Execution record

Built on 2026-12-22 on `m6-spacecraft`. Changes to the design are in [[2026-12-22-m6-spacecraft-design#10. Amendments while building M6.1|§10 of the spec]].

### Paths

Largest difference from Horizons at dates the builder did not use, 400 for each part of a path:

| Spacecraft | Points | File | From the Sun | From a planet |
|---|---:|---:|---:|---:|
| Voyager 1 | 1,462 | 64 KB | 450 km | 71 km |
| Voyager 2 | 2,499 | 110 KB | 500 km | 61 km |
| Cassini | 13,603 | 599 KB | 652 km | 114 km |
| New Horizons | 1,059 | 47 KB | 418 km | 56 km |
| Juno | 8,028 | 353 KB | 941 km | 199 km |
| Parker Solar Probe | 4,096 | 180 KB | 567 km | 31 km |
| Webb | 930 | 41 KB | – | 73 km |

All seven take 1.39 MB, under the limit of 1.5 MB. Every tested date is within 0.01% of the distance from its centre, or 1 km close to a planet. The app's own positions give each flyby distance that Horizons gives. JPL's paths jump on some dates: [[JPL Horizons#M6 spacecraft]].

### What went wrong on the way

1. **32-bit positions** were too coarse for Voyager 1. Points now hold 64-bit dates and positions.
2. **Three dates missed the limit.** Each lay in a jump in JPL's own path. The builder now names the jumps and tests outside them.
3. **The closest approach was read from samples five minutes apart,** which was 1.5 km off for Cassini at Earth. It is now sampled every five seconds.
4. **Choosing a moment used the wrong camera view.** Two camera requests met in one frame and the plain one won. A browser test found it.
5. **Planets hid behind the panels.** The screenshots showed Jupiter under the card and Pluto under the controls. A moment now puts the body right of the spacecraft, or below it on a phone. Over a pole it can only be above or below.
6. **The card ran under the bottom bar** in a 1280 × 720 window. Its text now scrolls and its buttons stay in reach.

### Speed

Intel UHD, 1600 × 900, GPU median on 2026-12-22, all seven shown from above:

| View | High | Medium | Low |
|---|---:|---:|---:|
| `spacecraft` | 94.00 ms | 13.75 ms | 6.83 ms |

The limit at Medium is 14 ms. Auto stays at Medium. Building the lines takes at most 14 ms, once per spacecraft.

**`populations` was slower that day.** It took 14.6 to 14.7 ms at Medium, against 13.9 ms on December 20, and Auto ended at Low in every run. The version before M6 (`c5a5ee4`), run in turn with this one, did exactly the same. So M6 is not the cause. M5.2 saw the same drop once. It is still open.

### Browser suite

The full run had 354 tests and took 48.0 minutes. 350 passed. The other four, all in `filters.spec.ts`, had one cause: the Filters button counted the seven spacecraft while a filter was on. After the fix the filter, spacecraft and interface files passed (32 tests). The full suite was not repeated, because the fix only changes that number.
