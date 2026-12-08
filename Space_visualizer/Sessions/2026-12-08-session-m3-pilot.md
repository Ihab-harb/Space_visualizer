---
title: M3.0 ephemeris pilot
date: 2026-12-08
tags: [session, m3, ephemeris]
---

# M3.0 ephemeris pilot

The main checkout is on `m3-0-foundations`, stacked on the completed M2 Exhibit branch. The app can evaluate the new ellipse tables and existing Chebyshev tables. The system state handles multiple moons and dates outside the table range. The pipeline fits official JPL Horizons vectors in ecliptic J2000 coordinates and measures the rounded file against independent positions. [[2026-11-28-m3-0-foundations]] · [[0013-moon-and-dwarf-planet-positions]]

## Pilot measurements

| Body | Target | Maximum on held-out samples | Maximum in dense windows | Result |
|---|---:|---:|---:|---|
| Titan | 355.4 km | 260.872234 km across 17,284 positions | 153.325843 km across 603 positions | Passed. The smallest passing table is 12,129 bytes, with 90 segments of 1,020.5087 days. |
| Mimas | 54.1 km | 343.684940 km across 292,075 positions | 284.225122 km across 627 positions | Stopped at 6.35 times target. The eight-orbit fit used 12,160 segments of 7.5394 days. |

All four Titan candidates passed. Offline replay reproduced the table and check file byte for byte. Across the 89 boundaries between adjacent segments, the largest position jump was 266.244 km against a 710.8 km limit. One held-out row fell beyond each body's measured table range. For Mimas the longest error was at JD 2389816.293055556 TDB. The 16-, 32- and 64-orbit trials failed to converge at segment 8, 0 and 0 respectively. Resuming an interrupted Mimas download reused the first 20,000-row chunk and fetched the remaining 29 grid chunks.

### Shorter Mimas trials

The request to continue was taken as approval to measure the two remaining ellipse settings with the original limits. All positions came from the local cache. Both settings cover the full planned span.

| Periods per segment | Held-out maximum | Dense maximum | Serialized size |
|---|---:|---:|---:|
| 4 | 173.307 km | 118.636 km | 3,363,919 bytes |
| 2 | 90.754 km | 78.429 km | 6,695,402 bytes |

The two-orbit trial improved the maximum error from 343.685 km to 90.754 km. It still exceeds the 54.1 km target and the 1,500,000-byte per-file budget. Keeping only the segments covering 2000–2051 yields a 1,364,404-byte candidate, but it still contains the worst sample. It would need a revised accuracy limit and fresh dense validation. A decision on the model, span or accepted error is needed before the pipeline can publish Mimas or start the other-body sweep.

## Verification

The orbital math, system composition, table loader and validation passed 1,923 unit tests in the December 8 integration run. The loader and frame changes also passed all nine app browser cases. An offline rebuild produced 10 catalogue bodies, 223 sources and 10 details files. Those outputs matched the baseline after excluding generation timestamps. The Titan file is a foundation for later catalogue integration. [[2026-11-27-next-ten-steps]]

After restacking both milestones in the main checkout, all 1,929 unit tests across 185 files passed in 46.87 seconds. All 18 app and staging browser cases passed together in 1.1 minutes. Typecheck and the production build passed.
