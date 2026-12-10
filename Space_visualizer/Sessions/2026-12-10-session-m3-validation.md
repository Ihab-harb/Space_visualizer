---
title: M3.0 moon fits and camera verification
date: 2026-12-10
tags: [session, m3, ephemeris, performance]
---

# M3.0 moon fits and camera verification

At the start of these trials, the fourteen published tables occupied 3,093,303 bytes. The Phobos size decision was open. The experiments below retain the 1800–2051 span, the 1,500,000-byte per-body limit and the existing accuracy and continuity targets. [[2026-12-09-session-m3-mean-plane]] · [[2026-11-28-m3-0-foundations]]

## Full-span result and publication decision

Deimos, Europa and Ganymede passed all measured accuracy, continuity and size limits with orbital-harmonic tables. The largest position errors in the table below include the finer held-out grid, the independent points on the original grid, the three standard dense windows and additional Horizons samples around the worst epochs. The boundary jumps use the rounded files. At this checkpoint all three candidates awaited publication.

| Body | Fine held-out positions | Worst position error / target (km) | Largest jump / limit (km) | Serialized bytes |
|---|---:|---:|---:|---:|
| Deimos | 1,179,047 | 6.272418 / 6.8 | 0.808995 / 13.6 | 700,822 |
| Europa | 415,271 | 99.125352 / 195.2 | 163.608166 / 390.4 | 1,048,456 |
| Ganymede | 205,923 | 300.042077 / 311.4 | 174.426861 / 622.8 | 279,815 |

The three candidates add 2,029,093 bytes. The subtotal with the fourteen published files would be **5,122,396 bytes**. Adding the measured 2,438,099-byte Phobos candidate would bring all eighteen to **7,560,495 bytes**, leaving **439,505 bytes** under the 8,000,000-byte budget. Phobos exceeds the individual file limit by 938,099 bytes. Its measured accuracy and boundary jump passed. [[2026-12-08-session-m3-pilot#Open Phobos decision|Phobos measurements]]

**Publication decision, December 10.** The project proceeded with the recommendation below. All four pairs are now in the repository. [[0013-moon-and-dwarf-planet-positions#Published measurements|Published measurements]]

**Decision requested. Should the project adopt the harmonic table format for these three moons and grant Phobos a 2,438,099-byte file-size exception?** I recommend both. All eighteen then retain the planned span and accuracy targets. Approval would allow the runtime loader, position evaluator, orbit paths and catalogue tests to support the new format before the four table pairs are published. The alternative is to adopt the three tables and keep searching for a smaller Phobos fit.

Reproduce the three candidates from the cached JPL inputs with `node --import tsx pipeline/scripts/measureHarmonicCandidates.ts --offline deimos europa ganymede`. The command prints the serialized size, SHA-256, held-out and dense maxima, maximum boundary jump and additional audit results. The original-grid audit excludes epochs used for training. An independent evaluator read the serialized coefficients and the original Horizons responses and reproduced the dense-window and boundary measurements within 0.00001 km.

| Body | SHA-256 |
|---|---|
| Deimos | `3d15d9efe61bf4f49087547c0175f6cf47df0a8bc45aa2bb5799bd9de238d123` |
| Europa | `79172fd1b022e1ee84c575976881390c09566e3199b3b3dfdcfbdb7fddf7a4c7` |
| Ganymede | `357da117e48787889df792d6a7d01707750d940df1e11ece48728dafbb8e89b8` |

## Deimos ellipse fits

Each candidate used the same mean plane and 2,270 segments of 40.3981 days. The fitter chose coefficients using training positions alone. To give larger position errors more influence, it first minimized the sum of fourth powers of distances. A second run continued with powers 8 and 16. At every segment it retained the rounded coefficients with the smallest maximum training error among the converged fits.

| Training objective | Table bytes | Held-out maximum (km) | Standard dense maximum (km) | New dense maximum (km) | Largest boundary jump (km) |
|---|---:|---:|---:|---:|---:|
| Original least squares | 309,303 | 7.082930 | 5.748486 | 7.102259 | 6.605735 |
| Fourth power | 308,682 | 7.082930 | 5.729212 | 7.102259 | 6.642241 |
| Powers 4, 8 and 16 | 308,747 | 6.825479 | 5.838340 | 6.838045 | 7.171010 |

The last fit exceeded 6.8 km at one of 218,631 held-out positions. Four fresh Horizons windows each supplied 521 positions, spaced seven minutes apart. They cover the three original held-out misses and the revised dense worst. Each starts 17 seconds off the whole-minute grid. The peak on these 2,084 positions was 38 metres above target. The previous proposed 7.083 km exception would also understate the original candidate’s newly measured maximum.

## Alternative fits on short windows

Direct Chebyshev fits to Jupiter-centred positions met the accuracy limits in the three standard dense windows for Europa and Ganymede. The smallest projected files used one period per segment and degree 10. Europa measured 193.908 km against 195.2 km, with a projected 8.02 MB. Ganymede measured 259.038 km against 311.4 km, with a projected 4.05 MB. These are full-span size estimates based on serialized sample segments.

The second prototype modeled each Cartesian coordinate with a constant plus sine and cosine terms at the orbital frequency and twice that frequency. Each term’s amplitude is quadratic in time within the segment. The 45 coefficients per segment are rounded to 0.001 km. The training grid used every other sample at roughly 32 samples per orbit. The remaining samples, independent dense positions and a shared boundary at each trial location supplied the checks.

| Moon | Periods per segment | Worst held-out or dense error (km) | Largest sampled boundary jump (km) | Projected table (MB) |
|---|---:|---:|---:|---:|
| Deimos | 8 | 6.774 | 2.588 | 2.806 |
| Deimos | 32 | 6.245 | 0.425 | 0.698 |
| Europa | 8 | 244.679 | 44.692 | 1.167 |
| Europa | 32 | 468.758 | 533.268 | 0.307 |
| Ganymede | 8 | 562.710 | 921.929 | 0.571 |
| Ganymede | 32 | 557.397 | 153.009 | 0.147 |

Each row covers four locations, including the moon’s worst held-out epoch from the mean-plane trial. For Deimos, using the original coarse grid across the full span exposed poor sampling of the orbital phases. A two-for-training, two-for-validation split on that grid still missed at 12.974343 km. Retesting that worst epoch on the finer grid produced a maximum of 6.156521 km for the 32-period fit. This fifth location qualified the finer cadence for a full-span Deimos trial.

### Europa and Ganymede

The next fits included frequencies calculated from the periods of Jupiter’s other three Galilean moons. For a neighbouring moon with frequency ratio `f = target period / neighbour period`, the candidate frequencies were the absolute values of `f`, `2 − f`, `2f − 1` and `3 − 2f`, in that order. Frequencies above seven cycles per orbit were dropped. Two frequencies needed at least one cycle of separation across a segment. Each retained frequency contributed one sine and one cosine term per coordinate. Selection depended on the periods and segment length alone.

| Moon | Periods per segment | Extra frequencies | Worst held-out or dense error (km) | Largest sampled boundary jump (km) | Projected table (MB) |
|---|---:|---:|---:|---:|---:|
| Europa | 8 | 6 | 34.027 | 48.315 | 1.950 |
| Europa | 16 | 7 | 76.633 | 117.580 | 1.047 |
| Europa | 32 | 7 | 315.431 | 541.310 | 0.536 |
| Ganymede | 8 | 7 | 49.618 | 86.137 | 1.028 |
| Ganymede | 32 | 8 | 239.486 | 134.049 | 0.280 |

The trial settings chosen for full-span validation were Deimos at 32 periods, Europa at 16 and Ganymede at 32. The first uses the two orbital harmonics alone. The other two include the additional frequencies. All three are experimental table formats.

## Camera precision and GPU checks

At a distance of 97.5 AU, converting a close camera offset to float32 lost 0.0000244 km. The 24-bit depth step at ten Pluto radii was 0.0212 km. At a viewing distance of 14.6 billion km the step was 26,049 km. The camera now uses the near and far clip constants exercised by the tests. [[2026-12-08-session-m3-sweep]]

When the Sun’s ray-source sphere lies entirely outside the camera view, the light mask contains no source. Skipping that GPU work brought three Intel UHD Earth Medium medians from 14.53, 14.77 and 14.95 ms to 11.47, 11.34 and 11.36 ms. The target is 14 ms. Auto settled at Medium on Earth, in all four Explore views and in Chapters.

The separate Sun close-up ended at Low on both the M3 build and the M2 closeout control (`ad87707`). The wider GPU suite still has that failing view. Five before-and-after image pairs covered Earth’s terminator, the Sun, occultation, partial visibility and the 2024 eclipse. Their mean absolute channel differences ranged from 0.0025 to 0.0815 on the 0–255 scale. The production build and all 1,958 unit tests passed.

All 81 app, interface and golden-view browser checks passed on the final renderer in 22.5 minutes.
