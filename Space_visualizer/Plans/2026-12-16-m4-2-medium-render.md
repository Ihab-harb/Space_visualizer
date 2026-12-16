---
title: M4.2 Medium scene rendering
date: 2026-12-16
status: complete locally
tags: [plan, m4, performance]
---

# M4.2 Medium scene rendering

From [[2026-12-16-session-m4-2-eros-registration#Handoff]], branch `m4-2-medium-render` starts at `9870a2b`. The goal is to bring the four Realistic views under the 14 ms Medium GPU target without changing camera, image quality, simulation or lighting. Focus review on grazing eclipses, atmospheric colour, lifted shells, rings, true distance units, numerical margins and existing shader behaviour.

- [x] With the camera fixed, isolate the main render cost using the hardware probe and controlled omissions. Save baseline screenshots.
- [x] Test shadow bounds in `src/scene/materials/bodyUniforms.test.ts`. Establish failures before changing the uniforms. Keep the four original ranked candidates and skip only impossible shadows.
- [x] Implement in `bodyUniforms.ts`, `useBodyUniforms.ts`, material call sites and shared eclipse code if necessary. Verify the optimization on the GPU.
- [x] Check eclipse scenes, compare screenshots, run typecheck, unit tests, build and the five-view hardware comparison. Commit by path and update the vault.

## Execution record

The request was to continue. The first fixed-camera probe found that bypassing eclipse evaluation in the Earth surface, cloud and atmospheric shaders removed most of the extra time. The probe temporarily changed only the live diagnostic page. Preserve the actual eclipse model.

### Fixed-camera investigation

Used the same paused Earth URLs, 1,600 × 900 viewport, Medium preset, hardware Chromium with ANGLE D3D11, texture wait and six-second settling time as `e2e-perf/perfViews.ts`. The temporary probe used the existing composer and frame-cost hooks. After each change, allowed 750 ms to settle and measured the main render pass for 2.3 seconds. Disabling an object group changes depth coverage as well as shading. The deltas are diagnostic estimates.

| Diagnostic change | Surface (ms) | Exploded (ms) |
|---|---:|---:|
| Original | 9.44 | 9.22 |
| Hide atmospheres | 5.04 | 8.49 |
| Hide clouds | 8.70 | 9.07 |
| Hide Earth surface | 8.20 | 8.91 |
| Bypass eclipse calculations on atmosphere, Earth surface and clouds | 5.78 | 8.74 |
| Restore original | 9.47 | 9.19 |

With shadow pruning alone Surface took 6.10 ms and Exploded took 8.76 ms. In Exploded, replacing the texture multiplier on all cut faces, shells and hollow interiors with 1 reduced the main pass to 4.63 ms. Restoring it gave 8.74 ms. Section showed 7.14, 4.74 and 7.15 ms in the same sequence. This isolated procedural shading as a second large cost.

### Shadow bounds

Commit `3fbfeb9` keeps the ranked four candidates and uses the transformed frame including the Explore offset. For a sample anywhere within radius R, a ray that hits both discs must be inside both angular cones from the origin to spheres enlarged by R. Compare the direction dot product with the cosine of the sum of the two cone half angles. Keep an extra margin of 0.000001 in cosine and retain uncertain cases. Use true radii throughout. Account for all three axes, cloud height, each atmosphere and the ring geometry including its margin. Keep the original order and atmospheric flags.

When the list is empty the shaders can return full visibility. Eclipse fractions and atmospheric tint are unchanged for possible overlaps. Three new tests failed before implementation. Coverage includes grazing contacts, partial shadows, rings, atmospheric samples, a sweep against the CPU lighting model, the 2024 solar and 2025 lunar eclipses and an Io transit. The two uniform test files initially passed all 21 checks.

A separate seeded comparison sampled 100,000 synthetic points around the receiver across radii 1, 1.006, 1.035 and 2.5. Each case included four candidates, with one biased towards an eclipse on alternate iterations. In 63,938 cases the CPU model returned some attenuation. Dropping 313,556 of the 400,000 candidates left all 100,000 RGB results unchanged. The seed was 9870. A 2,048-case version of the comparison is now in the automated tests. This exercises the CPU model. The browser checks cover actual shader output.

### Interior texture

Commit `75724c0` keeps the existing Ashima simplex lattice. The final hash input is the sum of two integers in 0–288 and one corner bit. Cache the last permutation and gradient construction for all 578 possibilities in a 9,248-byte float texture. The parts of one model share it and release it together. Other shaders retain the arithmetic path. Keep all five octaves, the original scales and the animated flow. Skip the flow sample when its weight is zero. The new table test failed before implementation and then passed.

## Hardware verification

Reused the [[2026-12-16-m4-2-eros-registration#Medium GPU check|earlier five-view test]] on the Intel UHD machine. The following command passed all ten probes. Columns show medians in milliseconds. Sample counts refer to the new whole-frame GPU timer. Per-pass timings were collected separately.

```powershell
npm.cmd run perf -- --grep "(frame time (earth|explore-surface|explore-exploded|explore-section|chapters) at medium|gpu per pass at medium in (earth|explore-surface|explore-exploded|explore-section|chapters))$"
```

| View | GPU before | GPU after | Main pass before | Main pass after | Samples |
|---|---:|---:|---:|---:|---:|
| Earth | 12.63 | 11.08 | 5.95 | 4.62 | 361 |
| Surface | 15.93 | 12.58 | 9.41 | 6.09 | 359 |
| Exploded | 15.60 | 13.53 | 9.21 | 6.96 | 359 |
| Section | 14.20 | 13.21 | 7.52 | 6.64 | 359 |
| Chapters | 14.14 | 11.66 | 7.41 | 5.07 | 359 |

All five medians are below 14 ms. Exploded has the smallest margin. Its GPU 95th percentile was 14.51 ms. The budget applies to the median. The complete quality and hardware matrix remains a separate check.

## Verification

- The solar and lunar eclipse screenshots passed after the shadow change. The fixed-camera comparisons and final captures are in [[2026-12-16-session-m4-2-medium-render#Reviewed views]].
- `npm run typecheck`, `npm run build` and `npm test` passed on the combined changes. The final Vitest run after the seeded regression test in `500ab70` passed 2,399 cases across 217 files. The existing Vite bundle-size warning remains.
- The largest scene submission gap measured across the four monitored Medium views was 18.7 ms. No timing limits changed.
- All 11 final Chromium checks passed in `e2e/golden.spec.ts` with `--grep "golden (7[a-h]?-|6[de]-)|earth atmosphere keeps"`. This covers eight cutaways including a phone viewport, two eclipse views and the Earth atmosphere, background stars and depth of field checks. Complete browser and hardware sweeps are still pending.
