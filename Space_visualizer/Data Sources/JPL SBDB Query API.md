---
title: JPL SBDB Query API
tags: [data-source]
---

# JPL SBDB Query API

Back to [[Home]] · Used by [[2026-12-19-m5-populations-design]] and [[2026-12-20-m5-2-comets-and-picking-design]] · Single objects: [[JPL Small-Body Database]]

- **Publisher:** NASA/JPL Solar System Dynamics
- **URL:** https://ssd-api.jpl.nasa.gov/sbdb_query.api ([documentation](https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html))
- **Source id:** `jpl-sbdb-query`
- **Licence:** NASA/JPL public web content
- **Command:** `npm run populations`, or `-- --offline` to replay the cache

## What is fetched

One request per group, full precision, with the fields `spkid, epoch, e, a, i, om, w, ma, condition_code, class, full_name, H, diameter, data_arc, pha, pdes, prefix, two_body`. The comets are asked for by kind (`sb-kind=c`), the others by class. A second request with `limit=1` reads JPL's total for the same classes. Counts on 2026-12-19:

| Group | Classes | Listed by JPL | Shown |
|---|---|---:|---:|
| Near-Earth | IEO, ATE, APO, AMO | 43,470 | 15,340 |
| Main belt | IMB, MBA, OMB, MCA | 1,531,272 | 65,018 |
| Jupiter trojans | TJN | 16,991 | 14,535 |
| Centaurs | CEN | 1,173 | 680 |
| Kuiper belt and beyond | TNO | 9,219 | 3,954 |
| Comets | all comet classes | 4,098 | 1,168 |
| **Total** | | **1,606,223** | **100,695** |

## Rules

- The belt is limited to absolute magnitude 15 or brighter (65,034 objects). It includes the Mars-crossing class MCA.
- Condition code 0 to 5 only. JPL uses 0 for the best known orbits and 9 for the worst.
- The epoch must be the one that most records share, JD 2461200.5 TDB (9 June 2026). Every group must agree on it, or the build stops.
- Objects the catalogue draws itself are left out: Ceres, Pallas, Vesta, Psyche, Eros, Itokawa, Ryugu, Pluto, Eris, Makemake and Haumea. SBDB numbers an asteroid as 20,000,000 plus its number.

### Comets

- Prefix D is left out. JPL marks disappeared comets with it.
- Records fitted with the low-precision two-body model are left out (1,824).
- Condition code 0 to 5. Most long-period comets have no code. Those need observations that span at least 365 days.
- 1,474 comets pass. Their own elements are not used, because each record has its own epoch. [[JPL Horizons]] gives each comet's state once a year from 2016 to 2036.
- The state must describe a closed orbit at all eleven epochs, which leaves 1,168. The other 306 are on an open path, or seem to be for a while because the Sun itself moves.

### Names

`names.txt` has one line per object, in the order of the orbits: SPK-ID, full designation, class, absolute magnitude, diameter, condition code, days observed and the potentially-hazardous flag, separated by tabs. Numbers keep JPL's digits. An empty field means that JPL gives no value.

## Caveats

- **The elements are a snapshot.** They describe the orbit at one moment. The error grows with time from the epoch. The build compares 40 objects per group with [[JPL Horizons]] at 1, 5 and 10 years either side.

| Group | 90% within | Worst of 40 |
|---|---:|---:|
| Near-Earth | 2.543° | 16.284° |
| Main belt | 1.555° | 3.561° |
| Trojans | 1.65° | 6.289° |
| Centaurs | 1.215° | 5.115° |
| Kuiper belt | 0.041° | 0.068° |
| Comets (all 1,168) | 0.028° | 6.978° |

- **Comets** are checked at the ten dates halfway between their epochs. The worst, P/2022 P2, passed about 0.05 AU from Jupiter in July 2020 (Horizons).

- **JPL moves the shared epoch** about twice a year. A refresh then moves the shown dates too. Run `npm run populations`, then `npm run data:offline`, then `node scripts/sources-register.mjs`.
- **A few records have empty elements.** They have no orbit to draw and are skipped. A malformed number still stops the build.
- **A long-period comet's ellipse says where it is, not when it returns.** For 2016 M1 the period changes from about 60,000 to 240 million years between epochs, because the Sun moves about the solar system's centre of mass. The card gives a period only where the eleven ellipses agree within 10%.
