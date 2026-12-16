---
title: M4.2 Eros registration
date: 2026-12-16
status: complete locally
tags: [plan, m4]
---

# M4.2 Eros registration

[[2026-12-16-session-m4-2-ryugu-products#Handoff]] · [[NAIF asteroid shapes]] · [[2026-12-16-session-m4-2-eros-registration]]

Branch `m4-2-eros-registration` starts at `61c8a55`. The goal is to decide whether any NEAR MSI map can be shown on the measured Eros model. Focus review on the frame, overlap, missing data, attribution, errors and startup cost. Keep scientific inputs independent of screenshots. No orbital calculations or dated appearance changes.

Build and check the raster in `pipeline/scripts/eros_albedo.py` with `test_eros_albedo.py`. Add the optional product in `pipeline/sources/missionShapes.ts` and `src/core/catalog/`. Confirm the new assertion in `pipeline/build/missionShape.test.ts` fails against the previous catalogue. Regenerate data and the register, then commit those files together. Wire the layer through `src/scene/missionShape.ts` and `src/ui/MissionShape.tsx`. Test opt-in loading, a failed request, retry, rendering and focus restoration in `e2e/mission-shape.spec.ts`. Commit the viewer and tests, then the reviewed captures and vault notes.

- [x] Resolve the model dates and verify the frame and mesh correspondence. Measure differences between 64Q and 512Q.
- [x] Read the USGS NEAR MSI filter 4 cylindrical map and its labels. Count missing samples and check axes, coverage and visibility. Keep ambiguous pixels separate.
- [x] Make the validated evidence available from Facts & sources. Keep the orbit scene and Exhibit unchanged. Avoid claims of visible colour or dated orientation.
- [x] Verify offline reproducibility, citations, tests and desktop and phone views. Update the handoff.

## Execution record

- Followed the Ryugu handoff after the request to continue. The existing Eros hold covered orientation, surface correspondence, missing data and the suitability of a colour composite. Review one band first. The [USGS archive](https://astrogeology.usgs.gov/search/map/near_msi_albedo_mosaics) reports that filter 4 accounts for most MSI images. Its detached label gives 950 nm. This is a qualitative near-infrared layer. Do not infer visible colour or combine other bands.
- Reconcile the [PDS4 citation](https://sbn.psi.edu/pds/resource/doi/erosshape_1.0.html) with [NAIF’s 512Q notes](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/dsk/asteroids/eros/near-a-msi-5-erosshape-v1_0_512q.cmt). The 2020 publication identifies a model prepared on 23 February 2008. The [USGS processing document](https://astrogeology.usgs.gov/ckan/dataset/d5795858-2f78-44f1-b719-e5fe99a5e440/resource/852bbd62-9965-49b0-bf9a-a408e27255de/download/eros_global-albedo-maps_golish_2023_doc.pdf) matches the vertex, plate and total voxel counts of 512Q. Its coarse voxel count of 75,554 differs from NAIF’s 75,544. Treat 512Q as a close reference. The review does not establish identical control files.
- Compare shared grid nodes at every eighth index on the six ICQ faces. The 30 m maximum shared-node guard catches large mismatches between these pinned kernels. It is a build check, independent of the archive’s registration estimate. The initial single-diagonal calculation gave 92 m between grids. Inspection found 12,160 coarse quads split one way and 12,416 the other. Use the actual pairs of triangle indices and welded boundary vertices. The corrected comparison includes repeated face borders.
- Use the ISIS upper-left edge and GeoTIFF tie point to locate sample centres. PDS4 describes a bottom-to-top display direction. Reversing the array contradicts the projected coordinates and the empty northern padding row. Check a bright crater independently against reflected and shifted controls. This checks for gross axis mistakes. It cannot establish individual pixel placement.
- Use 1,024 × 512 cells to keep the transfer to 512 KiB. Mask every cell containing any missing input, plus conservative bounds around radial overlaps on both models. Reserve zero for these cells. Display valid values as unlit greys with a percentile stretch. Keep the normal studio view as the default and the entire map optional.

## Verification

- The new catalogue assertion initially failed because the previous data lacked the layer. `python pipeline/scripts/test_eros_albedo.py` passed all five checks. Tested range reads of both detached labels. The full GeoTIFF matched its archive CRC. Two runs of `npm run eros:albedo -- --offline` gave SHA-256 `10fee6a8e8b6caf048bfaee4af38f6fabe8257e14f8494bcabf575955329e601`.
- `npm run data:offline` regenerated the 35-body catalogue. Only Eros metadata and the new source changed beyond timestamps. `node scripts/sources-register.mjs` found 329 sources in 13 families with none unused.
- `npm test` passed 2,394 cases in 217 files. `npm run typecheck` and `npm run build` passed. Vite retained its existing large bundle warning.
- The first two albedo browser cases passed. Screenshots prompted five-sample filtering, an active indicator and clearer legend wrapping. The revised cases check for both cyan gaps and grey terrain after a deliberately truncated response, retry and cache reuse.
- The combined run initially passed 12 of 13. The small-body filter timed out waiting for the Eros heading after navigation and did so again in isolation. The isolated trace passed. It showed navigation taking 9.6 seconds and the first heading check taking another 2.4 seconds. The filter test now waits for the existing first-frame mark on navigation and reload before checking the interface and paths. All original assertions remain. After `deb9259`, all 13 checks passed together with `npx playwright test e2e/small-bodies.spec.ts e2e/mission-shape.spec.ts --workers=2`. Typecheck passed again.
- `npm run perf -- --grep "to first frame"` passed. Five cold loads per catalogue gave medians of 931.4 ms for the ten-body baseline and 1,362.5 ms for all 35. The 431.1 ms difference covers all 25 additions and is within the 1,000 ms allowance. No shape files were requested before the first frame. The complete browser and frame-time suites remain outside this targeted run.

## Medium GPU check

On the request to continue, repeat the five relevant Medium views from [[2026-12-16-m4-2-filters#Hardware measurements]] on the same machine. The scope is a comparison before changing graphics code. Use the 1,600 × 900 hardware project. Collect six seconds of frame timings and eight seconds of individual pass timings per view after settling. These are separate runs. Compare each pass with its counterpart on Earth. Adding the medians would not give a measured frame time.

```powershell
npm.cmd run perf -- --grep "(frame time (earth|explore-surface|explore-exploded|explore-section|chapters) at medium|gpu per pass at medium in (earth|explore-surface|explore-exploded|explore-section|chapters))$"
```

| View | GPU median (ms) | GPU samples | Main render (ms) | Bloom (ms) | Lighting and tone (ms) | Lens effects (ms) | Copy (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Earth | 12.63 | 360 | 5.95 | 2.52 | 1.32 | 1.23 | 0.68 |
| Surface | 15.93 | 327 | 9.41 | 2.45 | 1.29 | 1.14 | 0.58 |
| Exploded | 15.60 | 337 | 9.21 | 2.50 | 1.30 | 1.13 | 0.61 |
| Section | 14.20 | 359 | 7.52 | 2.56 | 1.35 | 1.24 | 0.71 |
| Chapters | 14.14 | 359 | 7.41 | 2.53 | 1.33 | 1.14 | 0.60 |

All ten probes passed on Intel UHD Graphics through ANGLE D3D11. The longest gap between scene submissions in the four monitored views was 31.1 ms, below the 250 ms limit. The separate 14 ms GPU median target is still exceeded in all four. The probes check timer availability and stalls independently of that target.

Compared with Earth, the main render took an extra 3.46 ms in Surface, 3.26 ms in Exploded, 1.57 ms in Section and 1.46 ms in Chapters. No subsequent individual pass differed from Earth by more than 0.10 ms. The next investigation should hold the camera constant in each view and isolate the visible meshes and materials within the main pass. These measurements do not identify an individual shader or establish a cause related to catalogue growth. The Eros viewer stayed closed.
