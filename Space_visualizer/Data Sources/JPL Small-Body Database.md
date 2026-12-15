---
title: JPL Small-Body Database
date: 2026-12-15
tags: [source, m3]
---

# JPL Small-Body Database

[[Home]] · [[JPL Horizons]] · [[2026-12-15-m3-3-dwarf-planets|M3.3 plan]]

The [SBDB API](https://ssd-api.jpl.nasa.gov/doc/sbdb.html) supplies the orbit solution number, condition code and observation span. Each link below opens the corresponding official record. The live record can change. The table records the solution matched to the saved fit.

| Body | JPL solution | Condition code | Observation dates | Arc in days |
|---|---|---|---|---|
| [Ceres](https://ssd-api.jpl.nasa.gov/sbdb.api?des=1) | 48 | 0 | 1995-01-05 to 2021-01-28 | 9,520 |
| [Vesta](https://ssd-api.jpl.nasa.gov/sbdb.api?des=4) | 36 | 0 | 1950-09-23 to 2021-03-17 | 25,743 |
| [Eris](https://ssd-api.jpl.nasa.gov/sbdb.api?des=136199) | 103 | 3 | 1954-09-03 to 2026-02-06 | 26,089 |
| [Makemake](https://ssd-api.jpl.nasa.gov/sbdb.api?des=136472) | 130 | 1 | 1955-01-29 to 2026-04-05 | 25,999 |
| [Haumea](https://ssd-api.jpl.nasa.gov/sbdb.api?des=136108) | 132 | 1 | 1955-03-22 to 2026-04-14 | 25,956 |

## Reproduction

Run `npm run ephemerides -- --only=ceres,vesta,eris,makemake,haumea`. Add `--offline` to replay the cache. The cache key includes the solution number. Each report in `pipeline/reference/ephemeris-checks/` keeps the SBDB retrieval date separately from the vector retrieval date.

`pipeline/sources/sbdb.ts` checks the target and JPL solution in every Horizons header. The designation and both SBDB orbit identifiers must match. A changed solution needs a consistent set of vectors. Do not relabel an old fit with a newer solution. The original 30 responses matched on December 15. The retrieval dates in the reports use UTC.

The drawer reports agreement with the Horizons model separately from uncertainty in the model. The table error alone cannot establish the physical position to within a kilometre. The condition code has no distance unit. Zero is a valid value. Use the returned `data_arc` directly.

For Ceres and Vesta, query by numbered designation. The SBDB SPK identifiers and the NAIF kernel keys for the shapes use different numbering. Keep the kernel keys from the M3 design.
