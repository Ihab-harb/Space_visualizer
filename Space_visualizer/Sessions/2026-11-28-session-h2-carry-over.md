---
title: H2 carry-over implementation
date: 2026-11-29
tags: [session, hardening]
---

# H2 carry-over implementation

The user asked to check the implementation against the vault and continue the plans. H1 was complete. The local branch `h2-carry-over` had H2 Task 1 reviewed and Task 2 implemented. [[2026-11-28-session-push-plans-pause]] records the previous stop. [[2026-11-28-h2-carry-over]] is the active plan.

## Execution record

- **Task 2.** The review found a dipole value could parse only its numeric prefix, a missing source page could mask a reversed bound, and the 60 MiB texture budget lacked a boundary test. Seven regression cases failed before the fix. Independent re-review passed at `432442c`. All 391 pipeline tests passed on Node 24.13.1. The offline build reproduced 10 bodies and 222 sources. Only timestamps changed during regeneration.
- **Task 3** (`b1ee369`). Tab and Shift+Tab preserve playback. On phones, focus follows the control that replaces the focused one on pause and resume. Closing a feature card outside playback returns focus to Surface. Eight chapter browser tests passed and the focus correction passed re-review.
- **Task 4** (`1bc0f5b`). All 72 interface and layout browser tests passed. Two additional integration tests reproduced focus loss when returning from Explore and opening Controls on a phone. Both passed after the review fix. The 390 px screenshot revealed clipping in the footer and header actions. Both now fit in a browser geometry check.
- **Task 5** (`ee860e1`). Leaving Fields cancels the camera turn. Reduced-motion tours hold still during a dwell and hand back to the displayed stop. All 15 Fields and app browser tests passed.
- **Task 6.** Desktop and phone chapter bars reserve space in the camera view. Independent review caught a framing jump on entering Fields. Two regression tests cover that transition. The phone screenshot also showed a bright star could fool the original five-pixel limb check. The test follows the broad lit surface.
- **Task 7.** The GPU query now measures the composer. Each sample window resets the log. The resource test visits High and Medium with effects enabled and compares three Low checkpoints at the same settings. The eight-view table below records the composer-only baseline.
- **Task 8.** The timer-off test reproduces the stalls on every High view. The standalone pacer and timer-availability modules passed four unit tests. The renderer now uses fence setting 1. The four-way comparison appears below.

## GPU baseline on November 30

The 50-case local run took 17 minutes. All eight Auto tests passed and all five Medium timer-off windows stayed below 250 ms. Each High timer-off window failed the stall target. A page reload interrupted the timer-on High overview sample. The table uses the console log across worker restarts.

The renderer was Intel UHD on Direct3D 11. Auto settled at the H1 quality level in all eight views. At Medium, Earth met the 14 ms H1 T2 target at 13.99 ms. Exploded Earth remained above it at 15.02 ms. The shared leak check returned to 14 textures, 14 geometries and 10 programs on Low after each High and Medium stack had been exercised twice. The three Low program counts were 10, 10 and 10.

| View | Medium GPU median (ms) | Sum of pass medians (ms) | Auto | Timer-off High frames over 250 ms | Timer-off High maximum (ms) |
|---|---:|---:|---|---:|---:|
| earth | 13.99 | 12.82 | medium | — | — |
| overview | 37.03 | 35.10 | low | — | — |
| sun | 38.03 | 37.07 | low | — | — |
| explore-surface | 12.76 | 11.84 | medium | 2 | 2883 |
| explore-exploded | 15.02 | 14.08 | medium | 1 | 4366 |
| explore-section | 13.26 | 12.40 | medium | 2 | 3783 |
| explore-fields | 10.56 | 9.62 | medium | 1 | 3333 |
| chapters | 12.14 | 11.13 | medium | 2 | 2333 |

## Follow-up measurements

The High overview retry passed with an 87.18 ms GPU median. The corrected chapter framing checks passed on desktop and phone. Visual review of the four new chapter goldens showed the Earth globe and Mars cutaway clear of the bar. On the phone, the lower edge of Mars moved from row 587 to row 487. Commit `ce3f8b8` includes the images. The performance probe is `41b666a`.

All four pacing strategies ran through ten six-second windows covering the four Explore views and chapters at High and Medium. The first scene pass counted actual submissions. The frame callback count measures responsiveness.

| Strategy | Frame callbacks | Scene submissions | Longest callback interval | Intervals over 250 ms |
|---|---:|---:|---:|---:|
| Fence setting 1 | 3,611 | 2,202 | 16.8 ms | 0 |
| Fence setting 2 | 3,611 | 2,191 | 16.8 ms | 0 |
| Wait for GPU completion | 2,240 | 2,242 | 83.4 ms | 0 |
| Read back one pixel | 2,032 | 2,052 | 83.5 ms | 0 |

Task 8 selected fence setting 1. Auto now measures the interval between submitted frames when the timer is missing. GPU context loss and composer replacement clear the pacing state. Commit `c72c8fb`.

Task 9 clamps grazing eclipses, tracks display-density changes and creates streaks only when the active pass list uses them. Commit `a48ebb5`.

The transition diagnostic reproduced 11 failures in 12 pre-fix trials. In one Saturn trial the next animation frame arrived 717 ms after the frame carrying Escape. The transition went straight from partly open to closed. Task 11 caps each animation step at 100 ms. The Fields test passed all 20 repetitions with three workers (4.4 minutes). The companion Explore run then passed all 30 cases with three workers in 6.1 minutes. The Auto cooldown regression drops to Low on the third 300 ms interval at 5.5 seconds. Commit `5ee5440`.

## December 1 verification

The quarter-resolution HDR flare retains the Sun’s halo and the overview flare pattern on the Intel UHD. The before and after images are in `Assets/h2/`. Mean absolute RGB differences across the full images were 0.028 for Sun and 0.016 for overview on a 0–255 scale. Commit `7e06d5b`.

| Medium view | Original GPU | Half-resolution GPU | Quarter-resolution GPU | Quarter-resolution frame median | Auto at half | Auto at quarter |
|---|---:|---:|---:|---:|---|---|
| Overview | 37.03 ms | 18.15 ms | 13.65 ms | 16.7 ms | Low | Medium |
| Sun | 38.03 ms | 20.10 ms | 15.53 ms | 16.7 ms | Low | Low |

Quarter resolution met the 16 ms GPU target in both trials. The Sun Auto trace returned to Low during the last five seconds of the 45-second run and failed its stability check. The overview settled at Medium. All 1,662 unit tests passed in isolation. Typecheck and production build passed. Two UI unit cases exceeded their timeouts during an earlier run alongside browser tests.

The focused browser suite and full real-GPU run provide the final acceptance measurements. The independent whole-branch review was requested. Both reviewers reached their service quota before returning findings.

The controller’s review found a provenance error on interrupted cache refresh. A failed replacement with the same byte count could leave new bytes paired with the old URL. The regression failed against the old implementation. Text and binary caches now stage both files and publish the metadata last (`720377b`). All 28 targeted cases and typecheck passed. An isolated offline rebuild produced 10 bodies, 222 sources and 10 details files. Comparison of all 14 generated JSON files found only timestamp changes.
