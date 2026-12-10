---
title: M3.0 catalogue sweep
date: 2026-12-08
tags: [session, m3, ephemeris]
---

# M3.0 catalogue sweep

The user asked to proceed with the recommendation recorded in the pilot note. The Phobos size decision is deferred. Its 2,438,099-byte candidate remains in the budget projection and its Horizons samples are cached. Titan and Mimas account for 431,000 published bytes. [[2026-12-08-session-m3-pilot#Open Phobos decision|Phobos decision]]

The sweep measured all eighteen bodies across 1800–2051. Twelve more tables passed, bringing the published total to fourteen. Each fit used official JPL Horizons vectors. The measurements below use the serialized candidates against independent held-out samples and three dense windows. [[2026-11-28-m3-0-foundations]]

## Full-span measurements

| Body | Target (km) | Held-out maximum (km) | Dense maximum (km) | Table bytes | Outcome |
|---|---:|---:|---:|---:|---|
| Phobos | 5 | 4.667469 | 1.738204 | 2,438,099 | Held for size |
| Deimos | 6.8 | 7.710911 | 6.532241 | 1,229,761 | Closest trial, accuracy miss |
| Io | 122.7 | 70.014594 | 37.052285 | 110,406 | Published |
| Europa | 195.2 | 280.923509 | 219.471317 | 440,893 | Closest trial, accuracy miss |
| Ganymede | 311.4 | 3,141.915655 | 635.436140 | 109,643 | Closest completed trial, accuracy miss |
| Callisto | 547.7 | 500.346124 | 448.777254 | 11,552 | Published |
| Mimas | 54.1 | 38.894158 | 19.455065 | 418,871 | Published, mean-plane ellipse |
| Enceladus | 69.3 | 33.111166 | 24.477222 | 143,583 | Published |
| Titan | 355.4 | 260.872234 | 153.325843 | 12,129 | Published |
| Iapetus | 1,036.1 | 415.271453 | 369.745631 | 736,600 | Published, half-period Chebyshev fallback |
| Triton | 103.2 | 80.349737 | 36.277483 | 258,780 | Published |
| Charon | 5.7 | 0.033976 | 0.022310 | 28,374 | Published |
| Pluto system barycentre | 1 | 0.196496 | 0.192860 | 222,323 | Published |
| Ceres | 1 | 0.196798 | 0.193823 | 241,293 | Published |
| Vesta | 1 | 0.196965 | 0.193205 | 243,551 | Published |
| Eris | 1 | 0.196452 | 0.193132 | 220,450 | Published |
| Makemake | 1 | 0.196182 | 0.192987 | 222,562 | Published |
| Haumea | 1 | 0.196853 | 0.193222 | 222,829 | Published |

The follow-up tested all three moons in their mean orbital planes. [[2026-12-09-session-m3-mean-plane]]

The later trials measured all eighteen files within the shared budget. [[2026-12-10-session-m3-validation#Full-span result and publication decision|Full-span measurements and publication decision]]

## Budget and decision

The fourteen published tables occupy **3,093,303 bytes**. Adding the measured Phobos candidate would bring that to **5,531,402 bytes**, leaving **2,468,598 bytes** of the 8,000,000-byte budget for Deimos, Europa and Ganymede. Phobos still exceeds the individual 1,500,000-byte limit by 938,099 bytes.

The closest measured candidates for the three accuracy misses would add 1,780,297 bytes. That scenario totals 7,311,699 bytes and leaves 688,301 bytes. Replacement fits that meet the accuracy targets may have different sizes. The final eighteen-body total is open.

An offline replay reproduced all fourteen passing tables and all fourteen validation files byte for byte. The catalogue test requires each passing body. It rechecks the worst saved positions, the dense windows, the per-file and total budgets, and the boundary jumps for every ellipse. The production build and all 1,957 unit tests passed.

**Decision requested. Should we try the Mimas mean-plane method on the cached Deimos, Europa and Ganymede samples, keep their full span and current accuracy targets, and revisit the Phobos exception once their passing sizes are known?** This is the recommended next experiment. Deimos and Europa exhausted their configured ellipse settings. Ganymede stopped under the plan’s three-times-target rule. Its two longer ellipse trials also failed to converge.

## Deimos

The 8-period trial was the closest. It fits the size budget and misses the 6.8 km target by 0.910911 km on held-out positions. Shortening the segments to four and two periods increased the worst error. All six trials used the full planned span. Deimos remains unpublished.

| Periods per segment | Held-out maximum (km) | Dense maximum (km) | Table bytes |
|---:|---:|---:|---:|
| 8 | 7.710911 | 6.532241 | 1,229,761 |
| 16 | 19.115725 | 16.533494 | 620,861 |
| 32 | 24.515492 | 18.628979 | 310,481 |
| 64 | 23.122200 | 18.629114 | 155,991 |
| 4 | 9.278535 | 6.897605 | 2,482,971 |
| 2 | 10.848314 | 13.444248 | 4,979,894 |

## Europa and Ganymede

| Body | Periods per segment | Held-out maximum (km) | Dense maximum (km) | Table bytes |
|---|---:|---:|---:|---:|
| Europa | 8 | 280.923509 | 219.471317 | 440,893 |
| Europa | 16 | 367.656934 | 222.505184 | 220,388 |
| Europa | 32 | 610.342318 | 312.769506 | 110,342 |
| Europa | 64 | 982.948109 | 470.624195 | 55,312 |
| Europa | 4 | 284.289718 | 223.765965 | 883,168 |
| Europa | 2 | 418.285254 | 302.943242 | 1,775,202 |
| Ganymede | 8 | 6,447.988684 | 447.289501 | 220,257 |
| Ganymede | 16 | 3,141.915655 | 635.436140 | 109,643 |

The 32-period Ganymede fit stopped at segment 227. The 64-period fit stopped at segment 0. The best completed trial exceeded the 934.2 km escalation threshold, so the pipeline stopped before fetching its finer fallback grid.

## Camera precision

The four Task 9 arithmetic tests passed. They cover close camera placement at 97.5 AU, the first float32 orbit vertex near Eris, logarithmic depth at Pluto and Eris, and the far clip plane relative to the camera’s zoom limit. The near and far clip distances are now shared constants. Typecheck passed. All 81 app, interface and golden-view browser checks passed in 27.5 minutes.

At 97.5 AU the close camera offset lost 0.0000244 km in float32. The calculated 24-bit logarithmic depth step was 0.0212 km at ten Pluto radii and 26,049 km at a viewing distance of 14.6 billion km.
