---
title: M3.3 Dwarf planets, positions and framing
date: 2026-12-15
tags: [session, m3]
---

# M3.3 Dwarf planets, positions and framing

[[Home]] · [[2026-12-15-m3-3-dwarf-planets|Plan and execution record]] · [[2026-11-28-m3-moons-and-dwarf-planets-design|Design]] · [[2026-11-27-next-ten-steps|Programme]]

The user asked to continue after the [[2026-12-11-session-m3-2-major-moons|M3.2 handoff]]. Work is local on `m3-3-dwarf-planets`, stacked on `a90cf78`. Tasks 1 to 5 are complete. The public catalogue still has 21 bodies. The test catalogue uses the seven new orbits and physical models. No push or merge.

## Results

- Six independent [[JPL Horizons]] positions for Pluto’s centre showed a maximum separation of 4.86482 km after the Charon correction. Using the system barycentre alone gave up to 2,131.78 km. The centre still differs from the 0.19650 km fit error of the barycentre table. Both are reported separately.
- Top-down Fit now considers the projected vertices of each dated Sun-centred ellipse. The first desktop image left much of the available height unused. The revised fit zoomed in while keeping all six orbits in view. Checked desktop 1280×720 and phone 390×844. Labels settle after the declutter pass. The phone test opens Controls before using Fit. Production goldens come with the actual bodies.
- All five [[JPL Small-Body Database]] solutions match all six Horizons responses per body. The online and offline runs left the position files unchanged. The fit reports gained only the solution record. The eighteen M3 tables still total 7,560,495 bytes.
- Full unit run passed 2,280 tests in 208 files. Typecheck and production build passed. The build still warns about the Vite configuration import and large bundle. The three focused Chromium files `dwarfs.spec.ts`, `moons.spec.ts` and `interface.spec.ts` passed all 20 tests. Full browser and hardware performance runs await the published catalogue.

## Task 5, physical models

The user asked to continue. Commit `8836fb5` builds 59 facts from [Pluto and Charon](https://nssdc.gsfc.nasa.gov/planetary/factsheet/plutofact.html), [Ceres and Vesta](https://nssdc.gsfc.nasa.gov/planetary/factsheet/asteroidfact.html), NASA Science and [[NAIF GM DE440]]. The [JPL gravitational constant](https://ssd.jpl.nasa.gov/astro_par.html) is cited for the two mass conversions. The source parser preserves the superscripts and each quantity’s original units. The NASA description quotes replace truncated page summaries.

The complete cached responses produced the same seven models as the trimmed fixtures. The 2,297 unit tests passed in 210 files. Typecheck, production build and all six focused Chromium tests passed. Reviewed the phone and desktop Fit views again with the new models. The Vite import and chunk warnings remain.

## Next

At Task 6, wire `dwarfOrbit`, `dwarfSolutionSources` and the Pluto `centreCheck` into the catalogue builder. Use the separate 999 reference. Remove the temporary catalogue routes in `e2e/dwarfs.spec.ts` when the seven records ship, then rerun the same browser assertions. Update the generated sources register with the new public sources.
