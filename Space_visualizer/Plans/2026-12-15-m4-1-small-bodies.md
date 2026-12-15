---
title: M4.1 Curated small bodies
date: 2026-12-15
status: in progress
tags: [plan, m4]
---

# M4.1 Curated small bodies

[[2026-12-15-m4-small-bodies-design|Design]] · [[2026-12-15-session-m4-1-small-bodies|Session]] · [[2026-11-27-next-ten-steps|Programme]]

## Goal and architecture

Start from `2096bb9` on `m4-1-small-bodies`. Keep the 28 existing bodies. Build six JPL records and corrected ephemerides, then expose their categories, designations, filters and details through the normal catalogue. Vesta stays in the catalogue exactly once.

## Constraints and review focus

Check the JPL solution in every response. Preserve source dates and replay the cache. Keep independent validation separate from fitting and from observation uncertainty. No unverified orbital extrapolation. Test the label, layer, filter and date rules together. Run browser suites serially. Review actual screenshots. Commit locally by path. No remote operations.

## Tasks

Start each group with a failing test, run the named suite to green, review the diff and commit the group.

- [x] **1. Source identity.** Add the curated list and an SBDB reader in `pipeline/sources/smallBodies.ts`. Test exact designations, comet solution strings, near-Earth flags, element units, epoch and diameter. Run `npm test -- smallBodies sbdb`.
- [x] **2. Propagation.** Add a validated optional element basis to the Chebyshev file in `src/core/catalog/schema.ts`. Propagate in `src/core/ephemeris/chebyshev.ts`. Check zero corrections, retrograde motion, range edges and wrong provenance with `npm test -- chebyshev tables smallBodies`.
- [x] **3. Fit and verify.** In `pipeline/scripts/fetchSmallBodies.ts` obtain matched geometric vectors and fit residuals with `pipeline/lib/chebyshevFit.ts`. Reject a mismatched grid, centre, frame or solution. Run online, replay offline, compare hashes and verify held-out dates and joins before catalogue publication.
- [x] **4. Catalogue.** Wire `pipeline/run.ts`, `pipeline/build/buildSolarSystem.ts`, `buildDetails.ts` and `pipeline/exhibit/build.ts`. Add the six bodies, citations and illustrative models. Test generated files, presentation and chapter fallbacks. Run `npm run data:offline`, `npm run exhibit -- --offline` and `npm test`.
- [x] **5. Search and drawer.** Match designations in the search index, display the element epoch and fit separately in `src/ui/accuracy.ts` and `citations.ts`, show missing dates and verify links. Check Vesta and all six new targets.
- [x] **6. Filters.** Implement one category predicate shared by the scene, label layer, camera Fit and catalogue search. Connect it to layer controls and URL state. Check selection, hidden targets, reset and mobile controls.
- [x] **7. Visual review.** Add interaction and screenshot cases to `e2e/small-bodies.spec.ts`, `layout.spec.ts` and `golden.spec.ts`. Inspect, refine and save desktop and phone views under `Assets/m4-1/`.
- [ ] **8. Closeout.** Run typecheck, build, full unit tests, `npx playwright test --workers=3` and then `npm run perf`. Verify the production ten-body comparison and Auto. Regenerate sources. Review the branch, record limitations and update the README, setup guide, vault and programme.

## Execution record

- Choose Eros, Itokawa, Pallas, Psyche, Halley and 67P. A direct Bennu query selected the mission trajectory rather than JPL solution 118. Keep it out of this set until there is a verified match. Vesta already exists.
- The uncorrected 67P ellipse diverged from the matched Horizons solution by 46,034,800 km at JD 2461317.5. Use measured residual corrections. Direct comet SPK requests can fail or select a time-limited file. Explicit designations with the current apparition resolve both comets. Verify identity again on every refresh.

- `46570cd` preserves alphanumeric solution IDs. The direct 67P request stopped in 2016. Query comets by numbered designation and current apparition. Bennu returned `ORX_merged_DE424`. Itokawa provided the second matched near-Earth solution.
- `2407179` adds the element basis and elliptic propagation. `c3574a3` publishes six correction tables. At two-day spacing the best Itokawa trial missed by 13.761 km near July 2004. At one-day spacing a 32-day Halley segment missed by about 9.94 km. Both use 16-day segments. Use 5 km for the generator’s maximum sampled difference and join. Catalogue validation also checks the published 10 km limit. [[0014-small-body-orbit-corrections#Measurements|Full results]]
- Two offline replays gave identical hashes for all twelve tables and reports. The six tables occupy 1,351,176 bytes. Use the exact inclusive JD interval from each table. Suppress extrapolation even though the reference ellipse alone can be evaluated.
- `0a51cbc` publishes 34 bodies, 34 detail records, 34 Exhibit models and 323 cited sources. For the first build, seed the Exhibit input with the six new records and the existing 28. Subsequent builds use the published catalogue. The offline catalogue build passed. Reverted timestamp-only churn on existing records. The normal offline Exhibit rebuild reproduced all models. The source register found no uncited entries.
- Reserve full numerical designation priority for exact matches. Searching for 2 should select Pallas before partial matches within 25143. Treat 67P and 1P as names in the narrative citation check. Keep the six spheres visibly illustrative. Preserve Vesta’s original table and image. Its JPL solution 36 lists class MBA.
- `ed57117` shares the filtered catalogue between scene, Fit and search. Retain the Sun, planets, dwarf planets and moons. Clear hidden selections and stale frame entries. Leave orbit switches independent. The first screenshot review found a clipped select and an unsupported equatorial radius on the plaque. Widen the row, show the group in the collapsed summary, shorten the floating 67P label and display the sourced diameter. All 13 focused cases passed on the second run. [[2026-12-15-session-m4-1-small-bodies#Reviewed views|Images]]

### Verification

Typecheck, production build and all 2,375 unit tests across 214 files passed. Vite still reports large bundles. The 49.5-minute run with three workers passed 293 of 294 browser tests. The missing Venus test still expected 27 models and one placeholder. The actual result was 33 models and one placeholder. Both Exhibit count checks now use the published catalogue. Added a seventh reviewed image for the open phone selector and checked its value. Typecheck and all 16 affected Exhibit and screenshot cases passed on rerun. This covers all 295 current browser cases across the two runs. Hardware checks follow in a separate run.
