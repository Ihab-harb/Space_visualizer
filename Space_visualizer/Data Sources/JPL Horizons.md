---
title: JPL Horizons
publisher: NASA/JPL Solar System Dynamics
url: https://ssd.jpl.nasa.gov/horizons/
used-for: [reference vectors, accuracy measurement, comet orbits in the populations]
tags: [data-source]
---

# JPL Horizons

Back to [[Home]]

- **Publisher:** NASA/JPL Solar System Dynamics
- **URL:** https://ssd.jpl.nasa.gov/horizons/ (API: https://ssd.jpl.nasa.gov/api/horizons.api)
- **Used for:** Reference vectors (system barycentres 1–8, Sun centre, ecliptic J2000, TDB), committed in `pipeline/reference/horizons-heliocentric.json`. Used to test the planet model and to measure the error shown in each info panel. Since M2b.2 the file also holds 9 Earth-centre samples (command 399) that check where Earth is drawn once it leaves the barycentre.
- **Moon:** geocentric Moon vectors (command 301, centre 500@399, ecliptic J2000, TDB, 180-minute steps, 1800–2051) are fetched by `npm run moon:ephemeris`, compressed into the Chebyshev table `public/data/solar-system/ephemeris/moon.json` and checked against held-out samples ([[0008-moon-chebyshev-table]]). The check file is `pipeline/reference/horizons-moon-check.json`.
- **Accuracy / caveats:** Planet-*centre* ephemerides (199, 499, …) only cover limited spans (for example Jupiter 1600–2200), so the reference uses system barycentres, which DE441 covers for every reference date.
- **License:** NASA/JPL public web content (JPL Image Use Policy)
- **How it is refreshed:** `npm run horizons:reference` (reference vectors); `npm run moon:ephemeris` (the Moon's table)
- **Parsed by:** `pipeline/sources/horizons.ts` (`parseHorizonsVectorTable` rejects empty fields)

The M3 generator requests parent-centred geometric vectors for the twelve satellites and Sun-centred vectors for the six other bodies. Pluto uses command 9 for its system barycentre. Coordinates are ecliptic J2000 kilometres and epochs are JD TDB. Production tables cover JD 2378499.5 through 2470172.5. Each check file records its command, centre and grid cadence. The three harmonic tables also use finer grids and separate windows around the measured peaks. [[0013-moon-and-dwarf-planet-positions#Published measurements|Published measurements]]

## Major moon checks

The committed heliocentric reference contains 105 positions. It includes 72 system barycentre vectors and nine Earth-centre vectors. Six vectors each for Mars (499), Jupiter (599), Saturn (699) and Neptune (899) test the corrected planet centres. `centreCheck` measures the full three-dimensional separation and angular error. The planet model contributes to these errors. Each moon’s separate table check measures its position relative to its parent. See [[2026-12-11-m3-2-major-moons#Execution record]].

The shared end date above is the required coverage. Some fitted segments extend farther. The runtime reads the exact final JD from each table.

## M3.3 centre and solution checks

`pipeline/reference/horizons-pluto-centre.json` records six heliocentric ecliptic J2000 positions for target 999. Reproduce them with `node --import tsx pipeline/scripts/fetchPlutoCentre.ts` and optionally `--offline`. The parent position file represents target 9. Charon’s table is relative to 999. After subtracting Charon’s mass share once, the largest centre discrepancy is 4.86482 km. The [[JPL Small-Body Database]] note explains the five numbered bodies and their solution checks. [[2026-12-15-session-m3-3-dwarf-planets]]

## M4.1 geometric vectors

`pipeline/scripts/fetchSmallBodies.ts` requests heliocentric geometric positions following the [Horizons manual](https://ssd.jpl.nasa.gov/horizons/manual.html). Select numbered asteroids with a trailing semicolon and periodic comets with `DES=1P;CAP;` or `DES=67P;CAP;`. The direct 67P lookup ended in 2016. Check the full target name, JPL solution, Sun 10, ecliptic J2000, KM-S, TDB and the complete grid on every chunk.

Each report in `pipeline/reference/small-bodies/` retains the query URLs, retrieval dates, [[JPL Small-Body Database#M4.1 elements and sizes|element record]], trial measurements, worst comparison vector and table digest. See [[0014-small-body-orbit-corrections#Measurements]].

## M5 populations

`npm run populations` checks 40 objects of each asteroid group at six dates (`DES=<SPK-ID>;`). For the comets it asks each of the 1,474 candidates for its state once a year from June 2016 to June 2036 (`DES=<SPK-ID>;CAP;`, Sun-centred, ecliptic J2000, TDB). The even years become the comet's eleven ellipses and the odd years check them. The positions are kept in `pipeline/reference/populations-check.json`. All 1,476 requests answered at the first attempt on 2026-12-20. [[JPL SBDB Query API#Comets]] · [[0015-bulk-populations-on-webgl2#Amended 2026-12-20: comets get eleven ellipses]]

## December 16 checks

For JD 2461317.5 and 2461318.5 TDB the same heliocentric query with command `101955;` again named Bennu but used `ORX_merged_DE424`. [[JPL Small-Body Database]] returned 118. Reject this combination. Command `162173;` named Ryugu with JPL solution 270. Both chunks of the full grid matched. The saved report includes the precise query parameters. [[2026-12-16-m4-2-small-body-products#Ryugu]]

## M6 spacecraft

`npm run spacecraft` posts lists of up to 3,000 dates to the [Horizons file API](https://ssd-api.jpl.nasa.gov/doc/horizons_file.html), one request at a time, for commands −31, −32, −82, −98, −61, −96 and −170. Positions and velocities are geometric, ecliptic J2000, in km and km/s, at TDB dates. Each part of a path has its own centre: the Sun (10) or a planet's centre such as 599. The object page of each spacecraft gives the dates where tracking ends and prediction begins. The replies and the page live in `pipeline/raw/spacecraft/`.

**Steps in JPL's own paths.** Horizons joins several solutions, and the position jumps where two of them meet. The builder lists each jump:

| Spacecraft | Date | Jump |
|---|---|---:|
| Parker Solar Probe | 2025-06-25 | 79,885 km |
| Voyager 1 | 1980-12-31 | 65,177 km |
| Voyager 2 | 1989-08-29 | 13,362 km |
| Cassini | 2002-04-10 | 6,211 km |
| New Horizons | 2021-09-30 | 4,719 km |

Smaller ones are on Cassini in 2004, New Horizons at the end of 2006, Parker in 2026 and Webb in 2027. For Parker, the object page lists a new segment from 06:00 on 25 June 2025, which is the date of the jump. [[0016-spacecraft-paths-from-the-planet]]
