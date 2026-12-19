---
title: JPL SBDB Query API
tags: [data-source]
---

# JPL SBDB Query API

Back to [[Home]] · Used by [[2026-12-19-m5-populations-design]] · Single objects: [[JPL Small-Body Database]]

- **Publisher:** NASA/JPL Solar System Dynamics
- **URL:** https://ssd-api.jpl.nasa.gov/sbdb_query.api ([documentation](https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html))
- **Source id:** `jpl-sbdb-query`
- **Licence:** NASA/JPL public web content
- **Command:** `npm run populations`, or `-- --offline` to replay the cache

## What is fetched

One request per group, full precision, with the fields `spkid, epoch, e, a, i, om, w, ma, condition_code, class`. A second request with `limit=1` reads JPL's total for the same classes. Counts on 2026-12-19:

| Group | Classes | Listed by JPL | Shown |
|---|---|---:|---:|
| Near-Earth | IEO, ATE, APO, AMO | 43,469 | 15,340 |
| Main belt | IMB, MBA, OMB, MCA | 1,531,272 | 65,018 |
| Jupiter trojans | TJN | 16,991 | 14,535 |
| Centaurs | CEN | 1,173 | 680 |
| Kuiper belt and beyond | TNO | 9,219 | 3,954 |
| **Total** | | **1,602,124** | **99,527** |

## Rules

- The belt is limited to absolute magnitude 15 or brighter (65,034 objects). It includes the Mars-crossing class MCA.
- Condition code 0 to 5 only. JPL uses 0 for the best known orbits and 9 for the worst.
- The epoch must be the one that most records share, JD 2461200.5 TDB (9 June 2026). Every group must agree on it, or the build stops.
- Objects the catalogue draws itself are left out: Ceres, Pallas, Vesta, Psyche, Eros, Itokawa, Ryugu, Pluto, Eris, Makemake and Haumea. SBDB numbers an asteroid as 20,000,000 plus its number.

## Caveats

- **The elements are a snapshot.** They describe the orbit at one moment. The error grows with time from the epoch. The build compares 40 objects per group with [[JPL Horizons]] at 1, 5 and 10 years either side.

| Group | 90% within | Worst of 40 |
|---|---:|---:|
| Near-Earth | 2.543° | 16.284° |
| Main belt | 1.555° | 3.561° |
| Trojans | 1.65° | 6.289° |
| Centaurs | 1.215° | 5.115° |
| Kuiper belt | 0.041° | 0.068° |

- **JPL moves the shared epoch** about twice a year. A refresh then moves the shown dates too. Run `npm run populations`, then `npm run data:offline`, then `node scripts/sources-register.mjs`.
- **A few records have empty elements.** They have no orbit to draw and are skipped. A malformed number still stops the build.
- **Comets are not fetched.** Their records use many different epochs.
