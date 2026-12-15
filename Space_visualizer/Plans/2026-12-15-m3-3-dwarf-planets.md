---
title: M3.3 Dwarf planets
date: 2026-12-15
status: in progress
tags: [plan, m3]
---

# M3.3 Dwarf planets

[[2026-11-27-next-ten-steps|Step 9]] · [[2026-11-28-m3-moons-and-dwarf-planets-design|Design §§3–14]] · [[0013-moon-and-dwarf-planet-positions]] · [[2026-12-11-session-m3-2-major-moons|Previous handoff]]

## Goal and architecture

Build on `m3-2-major-moons` at `a90cf78`. Use local branch `m3-3-dwarf-planets`. Add five dwarf planets, the asteroid Vesta and Pluto’s moon Charon. Fit the visible Sun-centred orbits in Top-down. Keep the 21 existing bodies working. Publish all seven together once their data and details can pass the catalogue checks.

M3.0 already supplied six Sun-centred Chebyshev files and one Pluto-centred ellipse file. Use the fitted state for the body and a momentary ellipse for each Sun-centred line. Only the Pluto system line follows a barycentre among these six. Draw Pluto at the corrected centre. Follow the existing satellite path for Charon.

## Constraints and review focus

Use official sources, exact quotes for curated facts and offline rebuilds. Keep table error, the orbit solution’s uncertainty and centre error distinct. Check the layer toggles, missing dates, links, mobile panels and reduced motion. Check scale and precision at Eris and Charon. Keep the performance limits from §14. Run browser suites serially. Stage by path. Keep local commits with the project trailer. No push, merge or PR without a request.

## Tasks

Start each task with a failing check for its missing behaviour. Run the named checks to green, inspect the diff and commit each completed group locally.

- [x] **1. Prepare the seven orbit records.** In `pipeline/build/dwarfOrbits.ts` build the table references from the published files and both check summaries. Use BODY10 for the six ellipses and BODY901/BODY9 for Charon. Add a reproducible Horizons 999 reference under `pipeline/reference/`. Exercise `systemState` and `centreCheck` against six dates in `pipeline/build/dwarfOrbits.test.ts`. Reject mismatched files and missing GM. Run `npm test -- dwarfOrbits ephemerisData naifGm`.
- [x] **2. Draw and fit the Sun-centred paths.** Share the conic at the requested date between `src/scene/OrbitLine.tsx` and `src/camera/topDown.ts`. Update `SceneRoot.tsx`. Check all six real paths with the camera offset, both range ends, absent tables and hidden layers in `src/camera/dwarfFit.test.ts`. Run `npm test -- dwarfFit topDown osculating precision`.
- [x] **3. Explain orbit accuracy.** Extend `TableOrbitSchema` in `src/core/catalog/schema.ts` and the drawer in `src/ui/accuracy.ts` and `citations.ts`. Show Pluto’s correction, the centre check and what the dated ellipse represents. Verify source numbers with `npm test -- accuracy citations schema`.
- [x] **4. Source the small-body solutions.** Add a cached JPL SBDB reader in `pipeline/sources/sbdb.ts`, registry entries and fixture tests. Check designations, condition code including zero, observation arc and solution identity against each table. Expose cited context on the five small bodies. Run `npm test -- sbdb accuracy citations`.
- [x] **5. Build facts and physical models.** Add `pipeline/build/dwarfSpecs.ts` and source parsers for Pluto, Charon, Ceres and Vesta. Validate NASA quotes for the outer three. Check the NAIF axes, Vesta’s triaxial shape and null rotations. Run `npm test -- dwarfSpecs naifPck`.
- [x] **6. Assemble and publish.** Wire `pipeline/run.ts`, `buildSolarSystem.ts`, `buildDetails.ts` and `pipeline/reference/` for all seven. Add cited missions, discovery, available interiors, named features and landmarks. Test all 28 bodies, the generated search index and details with `npm run data:offline` and `npm test`. Vesta belongs under Asteroids.
- [x] **7. Build the maps.** Check the New Horizons and Dawn products in [[USGS moon and dwarf planet mosaics]]. Update `pipeline/textures/build.ts`, `placement.test.ts` and the manifest. Run `npm run textures` and `npm test -- pipeline/textures`. Check four features, filled regions, budgets and the three illustrative bodies.
- [x] **8. Build Exhibit and check interactions.** Extend `pipeline/exhibit/build.ts` and guards. Run `npm run exhibit`, rebuild offline and verify 28 models. Check search, labels, disabled From-body, surface and missing positions in `e2e/dwarfs.spec.ts`.
- [ ] **9. Review the result.** Inspect desktop and phone Kuiper belt, Pluto and Charon, Dawn and unmapped views in `e2e/golden.spec.ts` and `layout.spec.ts`. Save reviewed views under `Assets/m3-3/`. Run typecheck, build, unit tests, `npx playwright test --workers=3` and then `npm run perf`. Record the GPU, Auto quality and Earth Medium against 14 ms.
- [ ] **10. Close M3.** Review the branch and recheck fixes. Regenerate the source register with `node scripts/sources-register.mjs`. Update README, setup, architecture, source notes, decision, design amendments, carry-over, session, Home, Start here and Step 9. Verify links, commit the documentation and hand off to Step 10.

## Execution record

December 15. The published files and check reports exist for all seven. The initial catalogue has 21 bodies. The renderer and Fit only handle approximate planet orbits and satellites. The original reference set ends at Neptune’s centre.

| Task | Result | Local commit |
|---|---|---|
| 1 | All seven orbit records tested. Separate 999 reference fetched and replayed offline. | `5999d6e` |
| 2 | All six Sun-centred paths fit on desktop and phone. Charon remains on the moon layer. | `9defc01` |
| 3 | The table schema preserves centre errors. The drawer distinguishes the system orbit from the body centre and numbers each citation. | `d6a32d3` |
| 4 | All 30 Horizons response headers match the five [[JPL Small-Body Database]] records. Rebuilt online and offline. | `ccd0318` |
| 5 | Built and checked the physical models, seven descriptions and 59 facts. Verified against full cached pages and trimmed fixtures. | `8836fb5` |
| 6 | Published all 28 bodies with 313 sources, 343 new named features and eight new searchable landmarks. Removed the browser fixture routes. | `f9253ab` |
| 7 | Four greyscale mosaics at 1k and 2k. All 127 texture tests passed. | `b8ebae6` |
| 8 | Four mapped Exhibit models, 28 models in total. Verified coverage, availability messages and selection across styles. | `c4a0f6c` |

### Task 9 progress

Commit `7c41f1d` adds the visual cases and fixes the caption and phone card overlaps. [[2026-12-15-session-m3-3-dwarf-planets#Task 9, visual review|Findings and checks]]. Commit `87e9596` updates the catalogue and setup documentation. All 281 browser tests passed in 38.3 minutes. [[2026-12-15-session-m3-3-dwarf-planets#Reviewed views|Eleven reviewed views]]. The hardware run remains open.

### Decisions and checks

- Keep the six Pluto centre vectors separate to preserve retrieval dates. The worst corrected distance was 4.86482 km. Keep full precision for table centre checks because rounding to 0.1 arcsecond hid the angular error.
- The first Fit used the three-dimensional aphelion. On desktop the projected system used less than half the available height. Solve the screen constraints at the same 361 vertices as each rendered line. Keep the planet and satellite fit rules. A link with an explicit distance keeps it.
- Test the integration before publishing the physical records. The browser tests use temporary body and source routes and load the actual ephemerides. Remove those routes in Task 6. No temporary physical values enter the public catalogue.
- The small-body solution belongs in the fit report. A build can reproduce it even when JPL publishes a newer orbit. Documented in [[JPL Small-Body Database]].
- Verification passed for 2,280 unit tests, typecheck, production build and 20 focused browser tests. See [[2026-12-15-session-m3-3-dwarf-planets]] for the handoff.
- Task 5 uses the two NSSDCA sheets with exact unit checks. The source sentences in `pipeline/reference/dwarf-facts.json` supply the three outer diameters, distances, periods, moons and rings. Makemake’s diameter has no equatorial qualifier. Its mass is absent. JPL’s gravitational constant and the two available DE440 GM values give approximate masses for Eris and Haumea. Both sources appear beside each mass.
- The active PCK assigns 606 km to Charon. Vesta uses 289, 280 and 229 km. The outer three have null rotation. Haumea’s note explains the spherical model and missing ring. Typecheck, build, all 2,297 unit tests and six focused browser tests passed.
- Task 6 passed the offline catalogue and Exhibit builds, typecheck, production build, 2,315 unit tests and 19 focused browser tests. Search puts Vesta under Asteroids. The 13 Moon orbits toggle together. The source register accounts for every source.
- The seven additions used illustrative colours at Task 6. See [[2026-12-15-session-m3-3-dwarf-planets#Task 6, catalogue and details]] for the source choices and checks.
- Task 7 registered four official products and checked both axis directions against independent samples. [[USGS moon and dwarf planet mosaics#New Horizons and Dawn placement on December 15|Measurements and sources]]. The 26,430,914 bytes include the imagery manifest and fit the 60 MiB limit.
- Task 8 reads the latest imagery manifest to avoid building from a stale catalogue. All 28 models fit in 922,600 bytes. The four new models use greyscale imagery only. The other three additions stay illustrative. The catalogue cites all 317 sources. See [[2026-12-15-session-m3-3-dwarf-planets#Tasks 7 and 8, maps and Exhibit]].
