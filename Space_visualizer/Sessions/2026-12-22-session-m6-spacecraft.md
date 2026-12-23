---
title: Session — M6 spacecraft
date: 2026-12-22
tags: [session, m6]
---

# Session: M6 spacecraft

Back to [[Home]]

## Requests

1. "What is the next step". Claude suggested pushing M5.2, then starting the M6 design with seven missions.
2. "go ahead, push the branch and start M6".
3. "Go ahead", approving the design.

## Push

`m5-2-comets-and-picking` (`c5a5ee4`) is on GitHub and matches the local branch. No PR was opened. `m6-spacecraft` starts from it.

## Research

- **Coverage.** Horizons answered for all seven missions. The dates are in [[2026-12-22-m6-spacecraft-design#2. Missions|the spec]].
- **Path size.** Trial paths, with points of position and velocity joined by cubic curves:

| Trial | Points for 10 km | 100 km | 1,000 km | 0.01% of distance |
|---|---:|---:|---:|---:|
| Voyager 1 from the Sun, to 2051 | 548 | 302 | 148 | 32 |
| Voyager 1 at Jupiter, 90 days | 112 | 43 | 23 | 30 |
| New Horizons from the Sun, to 2049 | 389 | 219 | 102 | 22 |
| Cassini cruise | 359 | 208 | 116 | 53 |
| Cassini at Saturn, 90 days of 2005 | 210 | 116 | 64 | 122 |
| Cassini at Saturn, 44 days of 2017 | 280 | 157 | 88 | 215 |
| Juno at Jupiter, 80 days of 2017 | 117 | 52 | 28 | 49 |
| Parker from the Sun, 2018 to 2026 | 3,475 | 2,013 | 1,103 | 798 |
| Webb from Earth, 2021 to 2031 | 919 | 503 | 272 | 453 |

- **Horizons is slow for long tables:** 40 to 140 seconds for 10,000 to 27,000 rows. The builder must cache its answers and ask for one table at a time.
- **Voyager encounters.** Compared with six [NAIF reconstructions](https://naif.jpl.nasa.gov/pub/naif/VOYAGER/kernels/spk/) at 17 times each, within two days of closest approach. The results are in [[2026-12-22-m6-spacecraft-design#4. Accuracy|the spec]].
- **Models.** [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources) has GLB files for Voyager, Cassini, Juno, Parker and Webb, and only 3D printing parts for New Horizons.

## Build

M6.1 was built the same day on `m6-spacecraft`. The results, and what went wrong, are in [[2026-12-22-m6-1-spacecraft-paths#Execution record|the plan]].

## Reviewed views

- Voyager 1 at Jupiter: ![[19a-voyager-1-jupiter.png]]
- Voyager 2 at Neptune: ![[19b-voyager-2-neptune.png]]
- Cassini's orbits in June 2005: ![[19c-cassini-orbits.png]]
- New Horizons at Pluto: ![[19d-new-horizons-pluto.png]]
- Juno at Io: ![[19e-juno-io.png]]
- Parker's loops from above: ![[19f-parker-loops.png]]
- Webb at L2: ![[19g-webb-l2.png]]
- Voyager 2 at Neptune on a phone: ![[19h-phone-neptune.png]]

## Open for the user

- **Neptune's far north.** Hubble's map does not cover it, so it shows black with coloured streaks. Voyager 2 passed over exactly that part. Explore already fills the gap from the nearest imagery, and other views keep the raw map by an earlier decision. Filling it everywhere would look better and show colours nobody measured there. **Answered on 2026-12-23: fill it, labelled illustrative.** Built on `neptune-north-fill`.
- **`populations` at Medium** and Auto's drop to Low. [[2026-12-22-m6-1-spacecraft-paths#Speed]]
- The complete hardware suite and a tap test on a real iPhone before a release.

## Handoff

M6.1 is finished and committed on `m6-spacecraft`. It was pushed on December 23. M6.2, NASA's 3D models for a close look, followed on its own branch. [[2026-12-23-session-m6-2-models]] PRs #9 to #12 are open, and later branches have no PR.
