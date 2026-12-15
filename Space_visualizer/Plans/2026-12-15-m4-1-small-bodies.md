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

- [ ] **1. Source identity.** Add the curated list and an SBDB reader in `pipeline/sources/smallBodies.ts`. Test exact designations, comet solution strings, near-Earth flags, element units, epoch and diameter. Run `npm test -- smallBodies sbdb`.
- [ ] **2. Propagation.** Add a validated optional element basis to the Chebyshev file in `src/core/catalog/schema.ts`. Propagate in `src/core/ephemeris/chebyshev.ts`. Check zero corrections, retrograde motion, range edges and wrong provenance with `npm test -- chebyshev tables smallBodies`.
- [ ] **3. Fit and verify.** In `pipeline/scripts/fetchSmallBodies.ts` obtain matched geometric vectors and fit residuals with `pipeline/lib/chebyshevFit.ts`. Reject a mismatched grid, centre, frame or solution. Run online, replay offline, compare hashes and verify held-out dates and joins before catalogue publication.
- [ ] **4. Catalogue.** Wire `pipeline/run.ts`, `pipeline/build/buildSolarSystem.ts`, `buildDetails.ts` and `pipeline/exhibit/build.ts`. Add the six bodies, citations and illustrative models. Test generated files, presentation and chapter fallbacks. Run `npm run data:offline`, `npm run exhibit -- --offline` and `npm test`.
- [ ] **5. Search and drawer.** Match designations in the search index, display the element epoch and fit separately in `src/ui/accuracy.ts` and `citations.ts`, show missing dates and verify links. Check Vesta and all six new targets.
- [ ] **6. Filters.** Implement one category predicate shared by the scene, label layer, camera Fit and catalogue search. Connect it to layer controls and URL state. Check selection, hidden targets, reset and mobile controls.
- [ ] **7. Visual review.** Add interaction and screenshot cases to `e2e/small-bodies.spec.ts`, `layout.spec.ts` and `golden.spec.ts`. Inspect, refine and save desktop and phone views under `Assets/m4-1/`.
- [ ] **8. Closeout.** Run typecheck, build, full unit tests, `npx playwright test --workers=3` and then `npm run perf`. Verify the production ten-body comparison and Auto. Regenerate sources. Review the branch, record limitations and update the README, setup guide, vault and programme.

## Execution record

- Choose Eros, Itokawa, Pallas, Psyche, Halley and 67P. A direct Bennu query selected the mission trajectory rather than JPL solution 118. Keep it out of this set until there is a verified match. Vesta already exists.
- The uncorrected 67P ellipse diverged from the matched Horizons solution by 46,034,800 km at JD 2461317.5. Use measured residual corrections. Direct comet SPK requests can fail or select a time-limited file. Explicit designations with the current apparition resolve both comets. Verify identity again on every refresh.
