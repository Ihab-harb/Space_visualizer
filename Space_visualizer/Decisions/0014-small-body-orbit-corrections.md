---
title: Small-body orbit corrections
date: 2026-12-15
status: accepted
tags: [decision, m4]
---

# 0014 Small-body orbit corrections

[[2026-12-15-m4-small-bodies-design|M4 design]] · [[JPL Small-Body Database]] · [[JPL Horizons]]

## Why

The M4.1 catalogue needs positions at dates far from each element epoch. A fixed Kepler ellipse for 67P missed the matched Horizons point at JD 2461317.5 by 46,034,800 km. The mismatch would be visible even at system scale. A solution change can also invalidate comparisons between services.

## Decision

Keep the full-precision JPL elements and their solution ID. At the requested JD TDB, advance mean anomaly from the published epoch with JPL’s daily motion, solve the elliptic Kepler equation and rotate into ecliptic J2000 coordinates. Add a piecewise Chebyshev approximation of the difference between the Horizons vector and that ellipse. Both positions are relative to the Sun, in kilometres. Older tables without a basis still contain complete positions.

Check every response header and the sample grid before fitting. Publish the table together with its validation report and SHA-256 digest. Refuse publication if the largest validation difference or the jump between adjacent segments exceeds 5 km. This leaves room below the design target of 10 km. Use the corrected state for the orbit line at the current date. The line approximates the instantaneous orbit. It cannot predict an encounter.

## Measurements

The interval runs from JD 2444239.5 to 2474319.5 TDB, inclusive. All six fits use degree 10. For a two-day fit, check the intervening days. For a daily fit, check samples shifted by half a day. These dates were excluded from the fit and used to choose the segment length.

| Body | Solution | Fit spacing, days | Segment, days | Validation dates | Worst difference, km | Largest join, km | Bytes |
|---|---|---:|---:|---:|---:|---:|---:|
| Eros | 659 | 2 | 64 | 15,040 | 0.01498 | 0.00457 | 136,965 |
| Itokawa | 237 | 1 | 16 | 30,080 | 1.60612 | 0.01712 | 417,698 |
| Pallas | 74 | 2 | 64 | 15,040 | 0.01406 | 0.00455 | 137,808 |
| Psyche | 92 | 2 | 64 | 15,040 | 0.01415 | 0.00446 | 138,011 |
| Halley | 75 | 1 | 16 | 30,080 | 4.10076 | 0.07261 | 377,057 |
| Churyumov-Gerasimenko | K284/1 | 1 | 64 | 30,080 | 0.10194 | 0.12760 | 143,637 |

The six tables total 1,351,176 bytes. Every one of the 135,360 comparison dates fell inside the tables. The maxima describe agreement with the same JPL solution at the sampled dates. They give no bound on position between samples or on the real orbit. Observation dates and condition codes appear separately in the drawer.

## Consequences

Hide unavailable positions, labels and paths outside the interval. Keep the source record searchable. Rebuild the elements and vectors together when JPL replaces a solution. Reproduce with `npm run small-bodies -- --offline` using the local cache. See [[2026-12-15-m4-1-small-bodies#Execution record]] for alternatives and the release checks.

## M4.2 extension

On December 16 Ryugu passed the same checks with JPL solution 270. The 183,264-byte table uses 64-day segments, degree 14 and two-day fit spacing. The maximum difference at the 15,040 omitted days was 1.25015 km and the largest join was 0.03269 km. Together the seven tables cover 150,400 comparison dates in 1,534,440 bytes. The Bennu request still returned a mission source. [[2026-12-16-m4-2-small-body-products#Ryugu]]
