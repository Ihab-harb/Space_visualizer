---
title: JPL Small-Body Database
date: 2026-12-15
tags: [source, m3, m4]
---

# JPL Small-Body Database

[[Home]] · [[JPL Horizons]] · [[2026-12-15-m3-3-dwarf-planets|M3.3 plan]] · Many objects at once: [[JPL SBDB Query API]]

The [SBDB API](https://ssd-api.jpl.nasa.gov/doc/sbdb.html) supplies the orbit solution number, condition code and observation span. Each link below opens the corresponding official record. The live record can change. The table records the solution matched to the saved fit.

| Body | JPL solution | Condition code | Observation dates | Arc in days |
|---|---|---|---|---|
| [Ceres](https://ssd-api.jpl.nasa.gov/sbdb.api?des=1) | 48 | 0 | 1995-01-05 to 2021-01-28 | 9,520 |
| [Vesta](https://ssd-api.jpl.nasa.gov/sbdb.api?des=4) | 36 | 0 | 1950-09-23 to 2021-03-17 | 25,743 |
| [Eris](https://ssd-api.jpl.nasa.gov/sbdb.api?des=136199) | 103 | 3 | 1954-09-03 to 2026-02-06 | 26,089 |
| [Makemake](https://ssd-api.jpl.nasa.gov/sbdb.api?des=136472) | 130 | 1 | 1955-01-29 to 2026-04-05 | 25,999 |
| [Haumea](https://ssd-api.jpl.nasa.gov/sbdb.api?des=136108) | 132 | 1 | 1955-03-22 to 2026-04-14 | 25,956 |

## M3.3 reproduction

Run `npm run ephemerides -- --only=ceres,vesta,eris,makemake,haumea`. Add `--offline` to replay the cache. The cache key includes the solution number. Each report in `pipeline/reference/ephemeris-checks/` keeps the SBDB retrieval date separately from the vector retrieval date.

`pipeline/sources/sbdb.ts` checks the target and JPL solution in every Horizons header. The designation and both SBDB orbit identifiers must match. A changed solution needs a consistent set of vectors. Do not relabel an old fit with a newer solution. The original 30 responses matched on December 15. The retrieval dates in the reports use UTC.

The drawer reports agreement with the Horizons model separately from uncertainty in the model. The table error alone cannot establish the physical position to within a kilometre. The condition code has no distance unit. Zero is a valid value. Use the returned `data_arc` directly.

For Ceres and Vesta, query by numbered designation. The SBDB SPK identifiers and the NAIF kernel keys for the shapes use different numbering. Keep the kernel keys from the M3 design.

## M4.1 elements and sizes

The following [API records](https://ssd-api.jpl.nasa.gov/doc/sbdb.html) use numbered designations, full precision and physical parameters. The table records the December 15 build and the December 16 addition of Ryugu. All seven solutions reported condition code 0. Live links can move to later solutions.

| Object | Class | Solution | Epoch, JD TDB | Diameter, km | Observation dates | Arc, days |
|---|---|---|---:|---:|---|---:|
| [433 Eros (A898 PA)](https://ssd-api.jpl.nasa.gov/sbdb.api?des=433&full-prec=true&phys-par=true) | AMO | 659 | 2461200.5 | 16.84 | 1893-10-29 to 2021-05-13 | 46,582 |
| [25143 Itokawa (1998 SF36)](https://ssd-api.jpl.nasa.gov/sbdb.api?des=25143&full-prec=true&phys-par=true) | APO | 237 | 2461200.5 | 0.33 | 1998-09-19 to 2024-12-19 | 9,588 |
| [162173 Ryugu (1999 JU3)](https://ssd-api.jpl.nasa.gov/sbdb.api?des=162173&full-prec=true&phys-par=true) | APO | 270 | 2461200.5 | 0.896 | 1986-04-14 to 2025-07-23 | 14,345 |
| [2 Pallas (A802 FA)](https://ssd-api.jpl.nasa.gov/sbdb.api?des=2&full-prec=true&phys-par=true) | MBA | 74 | 2461200.5 | 513 | 1804-08-27 to 2025-12-14 | 80,828 |
| [16 Psyche (A852 FA)](https://ssd-api.jpl.nasa.gov/sbdb.api?des=16&full-prec=true&phys-par=true) | MBA | 92 | 2461200.5 | 222 | 1984-06-22 to 2024-12-11 | 14,782 |
| [1P/Halley](https://ssd-api.jpl.nasa.gov/sbdb.api?des=1P&full-prec=true&phys-par=true) | HTC | 75 | 2439875.5 | 11 | 1835-08-21 to 1994-01-11 | 57,852 |
| [67P/Churyumov-Gerasimenko](https://ssd-api.jpl.nasa.gov/sbdb.api?des=67P&full-prec=true&phys-par=true) | JFc | K284/1 | 2457305.5 | 3.4 | 2008-06-01 to 2025-06-21 | 6,229 |

`pipeline/sources/smallBodies.ts` reads the semimajor axis in au, eccentricity, inclination, ascending node, argument of perihelion, mean anomaly in degrees and mean motion in degrees per day. It verifies the period in days against the daily motion. The drawer shows the source diameter. The renderer uses half that diameter to draw an illustrative sphere. No shape model follows from this value.

Use the JPL class and near-Earth flag together for asteroids. Keep numbered comets in their own group. The near-Earth flag alone cannot establish a hazard. Preserve solution IDs as text, including the slash in `K284/1`. Run `npm run small-bodies` to build the seven orbit tables and reports, or append `-- --offline` for the cached snapshot. [[0014-small-body-orbit-corrections#Measurements|Validation results]]

## Links from the population card

The card of a picked population object links to JPL's own page for it, `https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=<SPK-ID>`. The lookup accepts the SPK-ID, which the app has for every object. The values on the card come from [[JPL SBDB Query API]], not from this page. [[2026-12-20-m5-2-comets-and-picking-design]]
