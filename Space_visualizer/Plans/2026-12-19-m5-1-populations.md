---
title: M5.1 Bulk populations
date: 2026-12-19
tags: [plan, m5]
---

# M5.1 Bulk populations

Spec: [[2026-12-19-m5-populations-design]]. Branch `m5-1-populations`, from `moon-date-range`.

**Review focus:** units and angle conventions, the date window, duplicate catalogue bodies, high eccentricity in 32-bit arithmetic, cost when switched off, and statements on screen that match the data.

- [x] **1. Data.** `src/core/populations/` (schema, orbit maths), `pipeline/sources/sbdbQuery.ts`, `pipeline/build/populations.ts`, `pipeline/scripts/fetchPopulations.ts`. Tests on recorded rows. Publish the files and the Horizons check.
- [x] **2. State.** `src/state/populationStore.ts`: shown groups, loading on first use, retry. Links and presets.
- [x] **3. Scene.** `src/scene/populations/`: material and `PopulationPoints`.
- [x] **4. Interface.** Switches, note, sources and the date message.
- [x] **5. Checks.** Browser tests, screenshots, hardware measurements at High, Medium and Low.
- [x] **6. Close.** README, setup guide, vault, source register, review.

## Execution record

### Measurements

Intel UHD, 1600 × 900, GPU median in milliseconds on 2026-12-19. The `populations` view shows every group from above with the Sun in frame. Its limit is 16 ms, as for the overview.

| View | High | Medium | Low |
|---|---:|---:|---:|
| `populations` | 95.17 | 13.88 | 7.64 |
| `overview` | 90.19 | 12.52 | 7.06 |
| `top-down` | 60.69 | 9.25 | 8.18 |

The main pass took 4.03 ms against 2.74 ms in `top-down`, so the dots cost about 1.3 ms. Auto ended at Medium. Exploded took 12.45 ms and Section 12.63 ms in the same run, so the views without dots are unchanged. The `populations` row and both other Medium figures except `top-down` are from the final code. With the groups off nothing is mounted or downloaded.

### Orbit checks

- The build compares 200 objects with JPL Horizons and stores the positions. A unit test repeats the comparison from the committed file.
- A unit test follows every object over the shown dates against the exact solver.
- A browser test reads the screen: more than 97% of 400 trojans are lit where the tested code puts them, and fewer than 35% on the opposite side of the Sun.

### Review

A separate review of `m4-2-exploded-margin..243029b` found six problems. All were confirmed and fixed in `2ccf179`.

1. **Solver.** Four steps misplaced five very eccentric objects, one by 1.7°. The first test tried only two points per orbit. Six steps leave less than 0.001°.
2. **Dates.** Year-only dates were wrong for part of the first and last year, for the dots and for every moon.
3. **Earth's accuracy text** claimed a correction for the Moon on dates when the Moon has no position.
4. **A failed download** was visible only inside Layers.
5. **Mixed epochs.** A rebuild with one stale group could have emptied the others. It now stops.
6. **A later switch or preset** did not try a failed download again.

### Browser suite

The full run on `2ccf179` had 334 tests and took 44.7 minutes. 330 passed first time and 4 on retry. Three retries were short waits for a page or a download. The fourth measured a Top-down fit before the fonts had settled the panels. Those waits are longer now. The filter, population and quality files and the eight cutaway screenshots then passed without retries, 44 tests in all. The complete hardware suite, now 168 checks, was not repeated.

### Also done

Screenshots now wait for the star map. `data-textures-ready` was true before the map's index had arrived.
