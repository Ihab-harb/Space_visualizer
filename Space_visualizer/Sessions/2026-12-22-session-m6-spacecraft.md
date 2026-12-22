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

## Handoff

The design [[2026-12-22-m6-spacecraft-design]] is approved. M6.1 is being built on `m6-spacecraft`.
