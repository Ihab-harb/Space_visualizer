---
title: M4.2 full regression
date: 2026-12-16
tags: [plan, m4, performance]
---

# M4.2 full regression

From [[2026-12-16-session-m4-2-medium-render#Handoff]]. Branch `m4-2-regression` starts at `aa1eb64`. [[2026-12-16-session-m4-2-regression|Session]]

## Scope

Verify the complete browser and GPU suites on the post-optimization build. Preserve the release criteria, catalogue and graphics settings. Check the new shape controls and citations, solar and lunar eclipses, cutaway visuals, Auto, startup and submission gaps. Keep previous failures and repeat outcomes distinct. Compare the full results against [[2026-12-16-m4-2-medium-render#Hardware verification]] and [[2026-12-16-m4-2-filters#Hardware measurements]].

- [x] Run `npm run build` for the production startup comparison.
- [x] Run `npm run e2e -- --workers=3 --retries=1`. Inspect failed assertions and screenshots. Record first attempts and retries separately.
- [x] Run `npm run perf` with the single hardware worker. Keep the detailed measurements before further runs. Evaluate the numerical budgets in addition to pass counts.
- [x] Address reproducible defects with tests. Check affected views after fixes. Keep the full run and targeted repeats distinct.
- [x] Record the release evidence and handoff in the vault, then commit by path.

## Execution record

- The user asked to continue. Began the browser suite on December 16 after a successful build. Vite retained the bundle-size warning. Use separate output directories under the ignored run ledger and a JSON reporter in addition to console logs. Run the two suites sequentially. Browser retries are for diagnosis. Keep hardware reruns separate from the main results.
- Added an offline reader for saved GPU results. A passing probe alone does not establish that the GPU budget was met. The report reads the original frame query, checks unrounded Medium medians, uses the probe's existing Auto analysis, and lists incomplete rows and submission gaps separately. It has no effect on the measured scene or the test runner. Five tests pass, including the regression where one missing sample hid a real stall in the other quality.
- Checked the report against the earlier filter archive. It recovered all four known Medium overruns, both long submission gaps and the missing Fly measurement in the first run. [[2026-12-16-m4-2-filters#Hardware measurements]]

Two further tests failed before adding the frame-time checks and passed afterwards. The report now checks the Medium frame median for the eight original views, and p95 for the six H1 views with the Sun off screen. A one-millionth of a millisecond allowance handles subtraction of fractional timestamps. GPU time uses the raw median. Missing or empty callback samples mark a row incomplete. The older filter run shows two frame-time misses in addition to the GPU overruns, in Surface and Exploded. See [[2026-11-27-h1-performance-design]] and [[2026-11-28-h2-carry-over-design]].

### Browser suite

| Run | Cases | Passed first time | Passed on retry | Failed |
|---|---:|---:|---:|---:|
| December 16, from `aa1eb64` | 313 | 308 | 5 | 0 |
| December 18, from `71d02fe` | 319 | 315 | 3 | 1 |
| December 18, layout and search only, from `8b66234`, no retries | 81 | 81 | 0 | 0 |

The December 18 full run took 45.1 minutes. The failure was "panels never overlap at 1280x720 for moon, drawer closed". Both attempts timed out waiting 5 seconds for the canvas while the page was still loading. The three retried cases were two more canvas waits and one wait for a landmark card. None reached its layout check. `8b66234` makes every layout test wait for the first frame, and gives the landmark card 20 seconds. The full suite was not run again after that change.

### Review fixes

`71d02fe` fixes the five bugs in [[2026-12-16-session-m4-2-regression#Review of M4.2]]. Each has a test that failed first. Typecheck, the build and 2,410 unit tests passed. The dev-only `window.__svCamera` reports the camera's view, pivot and distance to the browser tests.

### GPU medians on December 18

All 162 hardware checks passed in 57.3 minutes on the Intel UHD, with source from `8b66234`. Times are in milliseconds. The submission gaps cover High and Medium.

| View | High | Medium | Low | Limit | Medium frame | Gap | Gap, timer off |
|---|---:|---:|---:|---:|---:|---:|---:|
| `earth` | 69.20 | 11.79 | 8.92 | 14 | 16.70 | — | — |
| `overview` | 92.74 | 13.76 | 8.94 | 16 | 16.70 | — | — |
| `sun` | 96.22 | 15.37 | 9.47 | 16 | 16.70 | — | — |
| `explore-surface` | 74.11 | 13.45 | 9.82 | 14 | 16.70 | 232.20 | 84.70 |
| `explore-exploded` | 75.48 | **14.24** | 10.59 | 14 | 16.80 | 149.90 | 85.30 |
| `explore-section` | 69.57 | 13.92 | 10.81 | 14 | 16.70 | 215.40 | 85.80 |
| `explore-fields` | 68.71 | 11.16 | 8.93 | 14 | 16.70 | 249.70 | 84.90 |
| `chapters` | 71.46 | 12.50 | 9.46 | 14 | 16.70 | 220.50 | 99.80 |
| `jupiter-system` | 64.15 | 9.72 | 8.54 | 14 | 16.70 | — | — |
| `saturn-system` | 66.07 | 10.32 | 8.65 | 14 | 16.70 | — | — |
| `top-down` | 63.32 | 9.84 | 8.41 | 14 | 16.70 | — | — |
| `from-body` | 64.30 | 10.59 | 9.20 | 14 | 16.70 | — | — |
| `from-body-sun` | 93.24 | 14.79 | 8.51 | — | 16.70 | — | — |
| `fly` | 66.13 | 10.96 | 8.88 | 14 | 16.70 | — | — |
| `exhibit-lab` | 68.93 | 11.75 | 10.09 | 14 | 16.60 | 87.80 | 84.80 |
| `exhibit-exploded` | 75.53 | 12.60 | 10.42 | 14 | 16.70 | 156.40 | 84.90 |
| `exhibit-studio` | 70.14 | 12.02 | 10.34 | 14 | 16.60 | 145.00 | 85.60 |
| `exhibit-earth` | 67.42 | 11.64 | 8.93 | 14 | 16.70 | — | — |
| `exhibit-overview` | 93.28 | 14.99 | 9.28 | — | 16.70 | — | — |
| `exhibit-explore-surface` | 68.91 | 11.54 | 9.97 | 14 | 16.60 | 88.60 | 85.10 |
| `exhibit-chapters` | 68.94 | 11.25 | 9.27 | 14 | 16.70 | 99.70 | 103.00 |

- **Met.** Auto settled at Medium in all 21 views. No submission gap passed 250 ms, although Fields came to 249.70 ms with the timer on. Startup took 558.2 ms with the original ten bodies and 792.5 ms with all 35, a difference of 234.3 ms against the 1,000 ms allowance.
- **Missed.** Exploded took 14.24 ms against 14 ms. Its frame median in the full run was 16.80 ms against 16.7 ms. Repeats gave 16.60 ms, so only the GPU miss is steady.

**Cause of the Exploded miss.** The five-view comparison of December 16 was repeated. Then the December 16 source (`aa1eb64`) and the current source were measured in turn on the same afternoon.

| View | December 16 | Repeat 1 | Repeat 2 | Old source | New source | Old source again |
|---|---:|---:|---:|---:|---:|---:|
| Earth | 11.08 | 11.90 | 11.81 | 11.82 | 11.88 | 11.90 |
| Surface | 12.58 | 13.49 | 13.43 | 13.43 | 13.48 | 13.44 |
| Exploded | 13.53 | 14.34 | 14.30 | 14.32 | 14.33 | 14.29 |
| Section | 13.21 | 13.93 | 13.94 | 13.94 | 14.00 | 14.37 |
| Chapters | 11.66 | 12.54 | 12.57 | 12.61 | 12.66 | 12.85 |

The old source is just as slow now, so the review fixes added no GPU time. The machine itself ran about 0.8 ms slower than on December 16. The reason is not known. The margin won on December 16 is too small to hold on every day. Exploded misses the limit and Section sits on it.
