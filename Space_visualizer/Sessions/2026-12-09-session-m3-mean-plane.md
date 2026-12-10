---
title: M3.0 mean-plane trials for Deimos, Europa and Ganymede
date: 2026-12-09
tags: [session, m3, ephemeris]
---

# M3.0 mean-plane trials

After the request to continue, the three unpublished accuracy misses were refitted using the method that passed for Mimas. Each moon’s fixed plane came from its own even-numbered Horizons training samples. The experiment used the cached data, the production fitter and the existing 1800–2051 span. Both the independent odd-numbered samples and the three dense windows were checked in ecliptic J2000 coordinates. [[2026-12-08-session-m3-sweep]]

| Moon | Best prior error (km) | Best mean-plane error (km) | Dense maximum (km) | Target (km) | Periods per segment | Candidate bytes |
|---|---:|---:|---:|---:|---:|---:|
| Deimos | 7.710911 | 7.082930 | 5.748486 | 6.8 | 32 | 309,303 |
| Europa | 280.923509 | 280.916751 | 218.481036 | 195.2 | 8 | 442,203 |
| Ganymede | 3,141.915655 | 3,138.670248 | 447.353401 | 311.4 | 8 | 220,858 |

Deimos and Europa exhausted the six configured ellipse settings. Ganymede’s two longer settings failed at segments 287 and 0. Its best completed setting exceeded the 934.2 km threshold for escalation, so the planned finer-grid fallback still needs a ruling.

The fourteen published tables still total 3,093,303 bytes. Including Phobos would leave 2,468,598 bytes for these three moons. The mean-plane candidates above would occupy 972,364 bytes, but each exceeds its accuracy target. No accuracy or size exception has been recorded.

## How often the candidates exceeded their limits

A second offline fit of the best setting for each moon reproduced its maxima and measured every shared segment boundary. The counts exclude points outside each candidate’s table range.

| Moon | Held-out samples over target | Dense samples over target | Held-out 99th percentile (km) | Largest boundary jump (km) | Boundary limit (km) |
|---|---:|---:|---:|---:|---:|
| Deimos | 3 of 218,631 | 0 of 606 | 5.887 | 6.606 | 13.6 |
| Europa | 6,981 of 77,474 | 28 of 603 | 237.302 | 332.707 | 390.4 |
| Ganymede | 15,330 of 38,450 | 87 of 603 | 782.111 | 1,691.729 | 622.8 |

The subsequent trial retained 6.8 km and tested fresh Horizons positions. See [[2026-12-10-session-m3-validation]] for the measured maxima and the current decision.

## Decision at this checkpoint

**Should Deimos retain its 6.8 km maximum, or should the project accept a measured maximum of 7.083 km over the full span?** Keeping the target would justify a fit that reduces the largest training residuals. It should use training positions alone and be checked on fresh Horizons samples around the worst epochs. The 309,303-byte candidate is available from the cache if an explicit exception is chosen.

For Europa, the miss spans about 9% of the held-out grid. For Ganymede, it spans about 40%, and the boundary jump also fails. I recommend keeping their current targets and comparing alternative fits on representative windows before any new full-span download. The Phobos size decision can stay deferred until those passing sizes are known. [[2026-11-28-m3-0-foundations]]
