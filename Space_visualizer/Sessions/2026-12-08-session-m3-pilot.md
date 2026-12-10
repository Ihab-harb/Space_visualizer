---
title: M3.0 ephemeris pilot
date: 2026-12-08
tags: [session, m3, ephemeris]
---

# M3.0 ephemeris pilot

The main checkout is on `m3-0-foundations`, stacked on the completed M2 Exhibit branch. The app can evaluate the new ellipse tables and existing Chebyshev tables. The system state handles multiple moons and dates outside the table range. The pipeline fits official JPL Horizons vectors in ecliptic J2000 coordinates and measures the rounded file against independent positions. [[2026-11-28-m3-0-foundations]] · [[0013-moon-and-dwarf-planet-positions]]

The subsequent full-catalogue sweep and the open decisions are in [[2026-12-08-session-m3-sweep]].

## Pilot findings

All three candidates cover the planned 1800–2051 span. Errors below are maximum differences from the independent JPL Horizons positions.

| Body | Accuracy target | Held-out maximum | Dense-window maximum | Table size | Outcome |
|---|---:|---:|---:|---:|---|
| Titan | 355.4 km | 260.872 km | 153.326 km | 12,129 bytes | Published |
| Mimas | 54.1 km | 38.894 km | 19.455 km | 418,871 bytes | Published with the mean-plane fit |
| Phobos | 5 km | 4.667 km | 1.738 km | 2,438,099 bytes | Accuracy and continuity passed. Publication awaits a size decision. |

## Open Phobos decision

**Should we keep the 1,500,000-byte limit and test a more compact Phobos model, or approve the measured 2,438,099-byte table as a Phobos-only exception under the existing 8,000,000-byte catalogue budget?**

- **Keep the per-body limit.** Use the cached Horizons positions to test a smaller representation. It must still cover 1800–2051 and pass the 5 km accuracy and 10 km continuity limits.
- **Approve the exception.** The measured candidate exceeds the per-body limit by 938,099 bytes. Publishing it alongside Titan and Mimas would leave 5,130,901 bytes for the other 15 bodies.

**Decision pending.** Deimos is next in the sweep. The four Phobos trials and boundary measurements appear below. [[#Task 7 · Phobos file-size decision|Phobos trial results]]

### Claude's recommendation (not a ruling)

Defer the choice. Leave the Phobos table unpublished and keep its cached Horizons positions. Continue the sweep with Deimos and the remaining bodies. Then decide with the measured sizes of all eighteen tables in hand.

- **Why wait.** The exception is only safe if the other 15 bodies fit in 5,130,901 bytes, and their sizes are not yet measured.
- **Deimos is the risk.** Its 6.8 km target is nearly as tight as Phobos's 5 km, and it also orbits Mars quickly. It may hit the same size limit.
- **One ruling for both Mars moons.** If Deimos is also large, both cases can be settled together: exceptions, a compact model, or a mix.
- **The plan expected this.** Plan Task 7 already names Phobos over 1.5 MB as the expected ruling. [[2026-11-28-m3-0-foundations]]

`ACCEPTED_MISSES` and the size limits stay unchanged until the user decides.

## Initial ecliptic-plane trials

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

The two-orbit trial improved the maximum error from 343.685 km to 90.754 km. It still exceeds the 54.1 km target and the 1,500,000-byte per-file budget. Keeping only the segments covering 2000–2051 yields a 1,364,404-byte candidate, but it still contains the worst sample. It would need a revised accuracy limit and fresh dense validation. The user chose to keep the limits and try another model. The result is below.

## Verification

The orbital math, system composition, table loader and validation passed 1,923 unit tests in the December 8 integration run. The loader and frame changes also passed all nine app browser cases. An offline rebuild produced 10 catalogue bodies, 223 sources and 10 details files. Those outputs matched the baseline after excluding generation timestamps. The Titan file is a foundation for later catalogue integration. [[2026-11-27-next-ten-steps]]

After restacking both milestones in the main checkout, all 1,929 unit tests across 185 files passed in 46.87 seconds. All 18 app and staging browser cases passed together in 1.1 minutes. Typecheck and the production build passed.

## Accepted Mimas fit

The fitter used a single mean orbital plane derived from the even Horizons positions. This lets the ellipse’s node advance around the fitted pole. Positions and orbit paths are returned in Saturn-centred ecliptic J2000 kilometres. The odd grid rows and the three dense windows were compared in that original frame.

| Periods per segment | Maximum held-out error (km) | Maximum dense error (km) | Table size (bytes) |
|---|---:|---:|---:|
| 8 | 17.6885 | 9.5259 | 1,674,088 |
| 16 | 24.2620 | 10.6789 | 837,354 |
| **32** | **38.8942** | **19.4551** | **418,871** |
| 64 | 71.7958 | 47.1553 | 209,508 |

The 32-period candidate is the smallest that passes both limits over 1800–2051. Its 3,040 segments cover 292,074 held-out and 627 dense positions. The largest jump across neighbouring segment boundaries is 59.873 km against the 108.2 km continuity limit. Titan and Mimas together occupy 431,000 bytes of the 8 MB budget. These tables supply positions for later catalogue integration. [[0013-moon-and-dwarf-planet-positions]]

The production offline replay reproduced both files byte for byte. The Mimas table SHA-256 is `a5356a7cb1631e428745d8c3d7e4b25a79bbcdf77f44b012279c71e7feaabf4b`. The check file SHA-256 is `67be6178794d2731a8dd5f140467fb98735729897fbc40e204edb43b47c04268`. The runtime and pipeline changes are in `d1be785` and `79d1277`. The production build, typecheck and all 1,940 unit tests passed. All nine Chromium app smoke tests passed in 55.7 seconds. Across the stored table’s 3,039 internal boundaries the largest jump was 59.873261 km. At segment starts, the displayed orbit-line conic and evaluated position agreed within 1.2 × 10⁻¹⁰ km.

## Task 7 · Phobos file-size decision

The catalogue sweep fetched 1,100,193 grid positions for Phobos in 56 resumable chunks. It stopped at the first file-size decision before publishing a Phobos table or starting Deimos.

| Orbital periods per segment | Worst validation error |
|---:|---:|
| 8 | 6.865279 km |
| 16 | 4.667469 km |
| 32 | 7.481351 km |
| 64 | 14.207585 km |

The offline check of the 16-period candidate reproduced 4.667469 km maximum error over 550,040 in-range held-out positions and 1.738204 km over 690 dense positions. Both meet the 5 km target. Its 17,966 segments of 5.1026 days have a largest boundary jump of 7.541152 km against a 10 km limit.

The serialized table needs 2,438,099 bytes against the 1,500,000-byte per-body limit. With Titan and Mimas the subtotal would be 2,869,099 bytes, leaving 5,130,901 bytes for the other 15 bodies. Deferring Phobos would let the sweep proceed to Deimos while the file remains unpublished. The current catalogue validation suite passed all 1,941 unit tests.
