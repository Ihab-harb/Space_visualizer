---
title: M4.2 Small-body products
date: 2026-12-16
status: complete locally
tags: [plan, m4]
---

# M4.2 · Small-body products

[[2026-12-16-session-m4-2-filters#Handoff]] · [[2026-12-15-m4-small-bodies-design]] · [[2026-12-16-session-m4-2-small-body-products]]

Branch `m4-2-small-body-products` from `m4-2-filters` at `75d8664`.

- [x] Check rights, frame, projection, coverage and shape for Eros and Itokawa. Repeat the Bennu identity check and review a second candidate against [[0014-small-body-orbit-corrections]].
- [x] Test and convert approved mission geometry. Keep the simulation spheres and diameter citations. Reject mismatched or corrupt products.
- [x] Let readers turn a measured model in Facts & sources. Show its provenance and limitations. Load geometry on demand and keep camera and time controls separate.
- [x] Publish Ryugu only after matching JPL solution 270, testing against independent dates and replaying the fit offline. Check search, filters and a cited view.
- [x] Check the models on desktop and phone, review screenshots and failure handling, verify the catalogue, record results and update the handoff.

## Scope

The first review found measured shape models for both bodies. A separate viewer can show those coordinates without inventing a pole or surface colour. No new orbit or map goes into the catalogue on a candidate check alone.

## Geometry

See [[NAIF asteroid shapes]] for the two PDS citations, kernel and frame checks, map decisions and reprojection risks. Each compact model is 589,856 bytes. Both reproduce from cached kernels with `npm run shapes -- --offline`. The new sources bring the catalogue to 325 before Ryugu. `4a699a9` adds conversion and validation. `09175ef` adds the viewer.

The first screenshots exposed clipping even though drag and keyboard events worked. The orthographic camera used a depth range of 20 scene units while the mesh radius was in pixels. Normalising the mesh first fixes this. The test checks visible lit area. The revised view bounds the height across all pitches and both starting rolls. A request during React development replay also consumed a simulated failure. Wait one microtask and skip a disposed effect. Verify one request on opening and a successful Retry.

## Ryugu

`d324170` publishes the additional orbit, the model, search and filter changes, tests and two reviewed images.

[SBDB 162173](https://ssd-api.jpl.nasa.gov/sbdb.api?des=162173&full-prec=true&phys-par=true) and both [[JPL Horizons#December 16 checks|Horizons chunks]] matched solution 270. The first 64-day degree-10 trial missed the 5 km fit target at 7.190 km. Degree 14 reached 1.25015 km over 15,040 unused days and 0.03269 km at the largest join. The maximum is a sample measurement. Keep the independent condition code and observation arc visible. The initial scratch fit and the offline pipeline replay produced identical report and table data. [[0014-small-body-orbit-corrections#M4.2 extension]]

The catalogue rejected the first attempt because the new Exhibit reference was missing. The shared colour list now lets Exhibit build a new illustrative model before the catalogue includes that body. The deterministic build test compares the old catalogue input with the newly published one. The complete offline rebuild produced 35 bodies, 35 detail records, 35 Exhibit models and 326 sources. The register found no unused sources. All earlier orbit tables stayed unchanged.

## Verification

Typecheck, production build and 2,392 tests in 217 Vitest files passed. Vite still warns about the main bundle size. Ran 21 distinct Chromium cases across the shape, small body, filter, search and Ryugu image selections. The first 20-case batch passed 17. Three expectations still counted the old filtered sets. Corrected the radius and discovery tests to include Ryugu. Restored the Earth-only assertion changed in the first edit. All affected cases passed on repeat. Adjusted the two Ryugu views to keep the sphere clear of the header. [[2026-12-16-session-m4-2-small-body-products#Reviewed views]]

The three targeted hardware checks passed on Intel UHD through ANGLE D3D11 at 1600 × 900. At Medium, Earth measured 12.50 ms GPU and the overview 13.34 ms GPU. Both frame medians were 16.7 ms. Five cold production loads per group gave median first frames of 583.7 ms for the ten-body baseline and 743.8 ms for the full 35. The 160.1 ms difference covers all 25 additions. Neither shape downloaded before the first frame. The browser checks also verified no geometry download before opening the viewer.

Ran the targeted browser and hardware selections only. The complete suites and the four older Medium overruns remain to be rechecked. [[2026-12-16-m4-2-filters#Hardware measurements|Previous baseline]]
