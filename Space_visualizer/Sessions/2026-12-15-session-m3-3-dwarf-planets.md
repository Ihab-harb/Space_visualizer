---
title: M3.3 Dwarf planets, catalogue and visual review
date: 2026-12-15
tags: [session, m3]
---

# M3.3 Dwarf planets, catalogue and visual review

[[Home]] · [[2026-12-15-m3-3-dwarf-planets|Plan and execution record]] · [[2026-11-28-m3-moons-and-dwarf-planets-design|Design]] · [[2026-11-27-next-ten-steps|Programme]]

The user asked to continue after the [[2026-12-11-session-m3-2-major-moons|M3.2 handoff]]. Work is local on `m3-3-dwarf-planets`, stacked on `a90cf78`. All ten tasks are complete locally. The four Medium performance misses are recorded below. The public catalogue now has 28 bodies and 317 cited sources. No push or merge.

## Results

- Six independent [[JPL Horizons]] positions for Pluto’s centre showed a maximum separation of 4.86482 km after the Charon correction. Using the system barycentre alone gave up to 2,131.78 km. The centre still differs from the 0.19650 km fit error of the barycentre table. Both are reported separately.
- Top-down Fit now considers the projected vertices of each dated Sun-centred ellipse. The first desktop image left much of the available height unused. The revised fit zoomed in while keeping all six orbits in view. Checked desktop 1280×720 and phone 390×844. Labels settle after the declutter pass. The phone test opens Controls before using Fit. Production goldens come with the actual bodies.
- All five [[JPL Small-Body Database]] solutions match all six Horizons responses per body. The online and offline runs left the position files unchanged. The fit reports gained only the solution record. The eighteen M3 tables still total 7,560,495 bytes.
- Full unit run passed 2,280 tests in 208 files. Typecheck and production build passed. The build still warns about the Vite configuration import and large bundle. The three focused Chromium files `dwarfs.spec.ts`, `moons.spec.ts` and `interface.spec.ts` passed all 20 tests. The full browser and hardware results after publication appear below.

## Task 5, physical models

The user asked to continue. Commit `8836fb5` builds 59 facts from [Pluto and Charon](https://nssdc.gsfc.nasa.gov/planetary/factsheet/plutofact.html), [Ceres and Vesta](https://nssdc.gsfc.nasa.gov/planetary/factsheet/asteroidfact.html), NASA Science and [[NAIF GM DE440]]. The [JPL gravitational constant](https://ssd.jpl.nasa.gov/astro_par.html) is cited for the two mass conversions. The source parser preserves the superscripts and each quantity’s original units. The NASA description quotes replace truncated page summaries.

The complete cached responses produced the same seven models as the trimmed fixtures. The 2,297 unit tests passed in 210 files. Typecheck, production build and all six focused Chromium tests passed. Reviewed the phone and desktop Fit views again with the new models. The Vite import and chunk warnings remain.

## Task 6, catalogue and details

Commit `f9253ab` publishes the seven bodies together. The pipeline requires all seven orbit tables, their independent checks and the six Pluto centre samples. The same catalogue drives search, the details drawer, chapters and the browser tests. The 21 existing details files matched their previous contents except for build time, so they retain their original timestamps.

| Body | Gazetteer features | Searchable landmarks | Encounter |
|---|---:|---|---|
| Pluto | 73 | Tombaugh Regio, Sputnik Planitia | New Horizons |
| Charon | 15 | Argo Chasma, Butler Mons | New Horizons |
| Ceres | 149 | Occator, Ahuna Mons | Dawn |
| Vesta | 106 | Rheasilvia, Veneneia | Dawn |

[NASA’s New Horizons page](https://science.nasa.gov/mission/new-horizons/) identifies both Pluto and Charon. [Dawn Quick Facts](https://science.nasa.gov/mission/dawn/toolkit/quick-facts/) gives separate arrival dates and a shared mission end. [JPL’s Vesta interior](https://www.jpl.nasa.gov/images/pia15510-vestas-internal-structure/) gives an approximate 110 km core radius. The crust and mantle thicknesses are illustrative. Pluto and Ceres also have cited layers with illustrative sizes. [Charon’s icy exterior](https://science.nasa.gov/photojournal/plutos-hulk-like-moon-charon-a-possible-ancient-ocean/) and a possible ancient ocean do not establish a complete present-day interior, so the cutaway remains absent.

Discovery gained the `reported` variant. The drawer and overview quote the verified account when a precise day or an agreed discoverer is missing. [Makemake](https://science.nasa.gov/dwarf-planets/makemake/) has a month and year. [Haumea](https://science.nasa.gov/dwarf-planets/haumea/) has no officially listed discoverer. The other five have dated discoveries. The regenerated [[Sources register]] groups the SBDB API with JPL Solar System Dynamics. All 313 sources have uses.

### Verification

- The first generated-data checks failed against 21 bodies. The first full unit run exposed an old Exhibit count and a moon visibility test that loaded Charon without Pluto’s table. The updated test verifies Charon near Pluto. A browser fallback test also needed to expect 27 models plus the one missing Venus model.
- Built the seven illustrative models first with a temporary manifest to meet the existing publication checks. Then ran `npm run exhibit -- --offline` against the published catalogue and `npm run data:offline`. The 28 models total 921,738 bytes. Offline data, typecheck, production build and all 2,315 tests in 210 files passed. The existing Vite config and chunk size warnings remain.
- All 19 Chromium checks passed with one worker across `dwarfs.spec.ts`, `search-layers.spec.ts` and `exhibit.spec.ts`. The tests use the actual catalogue. They include Vesta’s search group, the Dawn details and core radius, opening Ahuna Mons, 28 labels, all 13 moon orbits and the missing-model fallback.

## Tasks 7 and 8, maps and Exhibit

Commit `b8ebae6` added the [New Horizons](https://astrogeology.usgs.gov/search/map/new-horizon-global-mosaics) and [Dawn](https://astrogeology.usgs.gov/search/map/dawn-space-probe) mosaics. Interrupted Pluto and Vesta transfers were recovered in 8 MiB ranges. The multipart digests matched the server ETags before the cache accepted them. The texture pipeline rebuilt offline. The eight new WebPs add 2,164,590 bytes. The full committed texture tree including the manifest is 26,430,914 bytes. All 127 texture tests passed. See [[USGS moon and dwarf planet mosaics#New Horizons and Dawn placement on December 15|Placement checks]].

Commit `c4a0f6c` made the Exhibit build read `public/textures/imagery.json` so a new map is picked up even when `bodies.json` still lists a plain colour. Rebuild in order with `npm run textures -- --offline`, `npm run exhibit -- --offline` and `npm run data:offline`. The 28 models total 922,600 bytes. The 28 details files were unchanged apart from build time and retain their original timestamps. Regenerating [[Sources register]] found no unused sources.

| Body | Unmapped Exhibit faces | Lightness correlation | Strongest wrong orientation |
|---|---:|---:|---:|
| Pluto | 4,528 | 0.968 | 0.530 |
| Charon | 5,134 | 0.952 | 0.332 |
| Ceres | 44 | 0.850 | 0.391 |
| Vesta | 0 | 0.957 | 0.625 |

The comparison uses 20,480 faces and the 1k map. The tests require correlation at least 0.80 in the correct orientation and at most 0.70 for a mirror, half-turn or vertical flip. Black fill is excluded before averaging. Empty cells get one grey shade. No elevation was added. Eris, Makemake and Haumea retain the illustrative colours.

The 29 focused browser cases passed. Charon kept Butler Mons selected across styles. Both Pluto system labels disappeared outside the date range. Review exposed an unsupported atmosphere claim on Charon. The strip now distinguishes missing data from a cited zero pressure and the interior notice describes model availability. A concurrent cache publication test hit Windows `EPERM`. Commit `aa2393c` retries the atomic pointer rename for a maximum of 150 ms while preserving the old pointer. Typecheck, production build and the full 2,329 tests in 211 files passed. Vite still warns about the config import and large chunks.

## Task 9, visual review

Commit `7c41f1d` added eleven reference views and four phone layouts. The first pass exposed three issues.

- Charon fell outside the phone label area at the desktop link’s 78,000 km. Use 132,000 km for the narrow reference frame. Explicit distances remain under the reader’s control.
- The default centred labels covered the lower half of Pluto and crossed the middle of larger bodies. The selected caption and a lone moon’s caption now clear the visible discs when room permits. The layout retains the original position if the bottom bar would cover the caption.
- A visible Ahuna Mons pin was behind the phone detail sheet. The sheet now stops 40 CSS pixels below the viewport centre. The test compares the pin’s actual rectangle with the sheet, title, switch and close button after focus settles. Charon, Ceres and Io passed.

The first focused browser run passed 17 of 18. The rerun passed all nine selected checks, including both corrected phone screenshots. Typecheck and the production build passed. One cached mission check timed out while the browsers were running. With the suites run separately, all 2,330 unit tests in 211 files passed without changing the timeout.

## Reviewed views

All 281 Chromium tests passed with three workers in 38.3 minutes. These eleven High quality views come from that run. Each uses JD 2461317.5, paused with camera effects on and reduced motion. Desktop is 1280 × 720. Phone is 390 × 844.

**Top-down Fit with Eris and Haumea**

![[15-kuiper-belt.png|850]]

**Pluto and Charon, 78,000 km**

![[15b-pluto-system.png|850]]

**Sputnik Planitia, Pluto**

![[15c-pluto-surface.png|850]]

**Butler Mons, Charon in Exhibit**

![[15d-charon-exhibit.png|850]]

**Occator, Ceres**

![[15e-ceres.png|850]]

**Vesta and its Dawn map**

![[15f-vesta.png|850]]

**Eris in illustrative colour**

![[15g-eris.png|850]]

**Phone Fit with Eris**

![[15h-phone-kuiper-belt.png|360]]

**Phone view of Pluto and Charon, 132,000 km**

![[15i-phone-pluto-system.png|360]]

**Ahuna Mons above its detail sheet**

![[15j-phone-ceres.png|360]]

**Haumea with its illustrative sphere**

![[15k-phone-haumea.png|360]]

## Benchmark setup

The old cold-start filter dropped only the additional moons. On the production catalogue that gave 16 bodies for the baseline and 28 for the full load. The benchmark now selects the Sun, eight planets and Earth’s Moon explicitly. It compares five fresh contexts per group and keeps the one-second limit on the difference between medians.

Commit `d3bf3f8` passed in the full performance run. First-frame medians were 557.3 ms and 706.4 ms. The increase was 149.1 ms. Keep loading the referenced tables at startup.

## Hardware results

All 162 checks passed on Intel UHD Graphics. Auto settled at Medium in all 21 views. Earth measured 12.44 ms at Medium. Four views remain above the broader 14 ms goal. Explore Surface took 15.72 ms, Exploded 15.51 ms, Section 14.12 ms and Chapters 14.07 ms. Each is within 0.1 ms of the previous milestone. [[2026-12-15-m3-3-dwarf-planets#GPU medians on December 15|All 63 medians and the comparison]].

## Handoff to Step 10

M3 is complete locally. The phone layout and caption fixes are in `7c41f1d`. The README, setup instructions, design amendments, decision and architecture notes are in `87e9596`. The reviewed images and browser results are in `bfbc5ad`. Regenerating [[Sources register]] found 317 sources in eleven families with no unused entries. The Vite config import and large-chunk warnings remain. The two local Obsidian settings changes were left alone.

Next is [[2026-11-27-next-ten-steps#Step 10: M4.1 Curated small bodies|M4.1 curated small bodies]] on `m4-1-small-bodies`, branching from the local M3.3 closeout. Start with the M4 spec and the M4.1 task plan. Reuse the existing [[JPL Small-Body Database]] note and `pipeline/sources/sbdb.ts`. The current reader checks numbered objects against Horizons fits. Define how to handle comet designations, epochs, element units, validity and independent position checks before using those elements for display. Vesta already has a table and should appear only once. Include the search, filter, drawer and scale checks in the plan.
