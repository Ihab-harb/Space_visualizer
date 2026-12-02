---
title: H2 carry-over implementation
date: 2026-11-29
tags: [session, hardening]
---

# H2 carry-over implementation

The user asked to check the implementation against the vault and continue the plans. H1 was complete. The local branch `h2-carry-over` had H2 Task 1 reviewed and Task 2 implemented. [[2026-11-28-session-push-plans-pause]] records the previous stop. The H2 plan is [[2026-11-28-h2-carry-over]].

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

The full focused browser run passed 168 of 168 in 23.3 minutes. All 40 golden screenshots were inspected alongside their milestone copies. The chapter globe and cutaway now clear the bar. The older snapshots also show UI differences from later milestones, including the Explore and chapter controls, the illustrative light on the Moon feature and the phone layout. The existing eclipse guard measured 76.21 mean luminance in the night patch against its 77.5 ceiling. At matched Low settings, two full quality cycles returned to 14 textures, 14 geometries and 10 programs each time.

### First Intel UHD acceptance run, before stationary flare reuse

The 70-case run took 26.4 minutes. It passed 68 cases on the first run. One timer-on High Explore Surface window recorded a gap over 250 ms. Earth Auto ended at Medium after a drop to Low and a subsequent recovery, failing its direction check. Both cases passed on a separate retry. The table gives GPU / animation-frame medians in milliseconds. The Explore Surface High row uses the retry. Its longest frame was 200 ms. The performance harness now retains measurements across worker restarts, including failed windows (`949d2a0`).

| View | High | Medium | Low | Auto at end |
|---|---:|---:|---:|---|
| Earth | 69.09 / 66.7 | 14.24 / 16.7 | 8.36 / 16.7 | Medium |
| Overview | 89.11 / 99.9 | 14.10 / 16.7 | 8.07 / 16.7 | Medium |
| Sun | 92.12 / 100.0 | 15.85 / 16.7 | 8.40 / 16.7 | Low |
| Explore Surface | 67.34 / 66.7 | 12.61 / 16.7 | 8.91 / 16.7 | Medium |
| Explore Exploded | 73.79 / 66.7 | 14.80 / 16.7 | 10.63 / 16.7 | Medium |
| Explore Section | 63.29 / 66.7 | 13.23 / 16.7 | 9.92 / 16.7 | Medium |
| Explore Fields | 63.53 / 66.6 | 10.50 / 16.7 | 8.35 / 16.7 | Medium |
| Chapters | 66.50 / 66.7 | 12.45 / 16.7 | 8.55 / 16.7 | Medium |

- **Initial S1 callback check.** All ten timer-off callback windows stayed below 250 ms. The longest callback interval was 16.8 ms. Explore Fields Auto read a GPU median of 10.43 ms at full progress and focus.
- **S2 passed.** Both Sun-in-view presets met the 16 ms GPU and 16.7 ms frame targets at Medium. The combined rays, flare, exposure and tone-map pass measured 28.09 / 28.13 ms in overview / Sun before H2, 10.19 / 10.21 at half resolution, and 5.75 / 5.79 at quarter resolution in the matched pass trials.
- **S3 partly met.** Overview settled at Medium. Sun settled at Low after one probe.
- **S4 partly met.** Every Auto view ended at least as high as H1. The largest High GPU increase was in Surface (+2.34 ms on retry), above the 1 ms tolerance.
- **S5 and S6 passed.** All 20 Fields repetitions and all 40 golden captures passed. Six additional real-GPU views were compared with H1. The five non-chapter images had mean absolute RGB differences of 0.005–0.030 on a 0–255 scale. Venus Missions showed the expected chapter framing change.
- All 1,665 unit cases passed after the cache fix. Typecheck and the production build passed.

## Final H2 verification, December 2–3

The stationary Medium flare refreshes its slow hue cycle every 0.1 seconds and redraws immediately when the lens moves or its opacity or size changes (`2e75426`). Sun Auto settled at Medium in three targeted trials. The eight-view run then yielded the following medians on the Intel UHD at 1600 × 900. Each preset column gives GPU / animation-frame time in milliseconds. The final column compares the High GPU median with H1’s published median in [[render]].

| View | High | Medium | Low | Auto | High minus H1 (ms) |
|---|---:|---:|---:|---|---:|
| Earth | 68.75 / 66.7 | 14.06 / 16.7 | 7.59 / 16.7 | Medium | +1.95 |
| Overview | 88.95 / 99.9 | 12.21 / 16.7 | 6.50 / 16.7 | Medium | +2.05 |
| Sun | 93.10 / 100.0 | 14.64 / 16.7 | 8.14 / 16.7 | Medium | +2.30 |
| Explore Surface | 66.63 / 66.7 | 12.61 / 16.7 | 8.84 / 16.7 | Medium | +1.63 |
| Explore Exploded | 76.29 / 83.3 | 14.79 / 16.7 | 10.53 / 16.7 | Medium | +3.99 |
| Explore Section | 63.85 / 66.7 | 13.14 / 16.7 | 9.99 / 16.7 | Medium | +1.25 |
| Explore Fields | 64.69 / 66.7 | 10.43 / 16.7 | 9.37 / 16.7 | Medium | +3.29 |
| Chapters | 64.94 / 66.7 | 11.97 / 16.7 | 9.14 / 16.7 | Medium | −0.46 |

- **S1 passed.** Ten six-second windows covered all four Explore views and chapters at High and Medium with the timer off. The corrected test timed actual scene submissions and counted the intervals at both ends. High submitted 76 to 89 scenes per window and had a maximum gap of 85.5 ms. Medium submitted 361 in each window and had a maximum gap of 24.4 ms. The limit is 250 ms.
- **S2 passed.** At Medium, overview took 12.21 ms GPU and Sun took 14.64 ms. Both frame medians were 16.7 ms. The combined rays, flare, exposure and tone-map pass took 4.06 ms and 4.11 ms respectively.
- **S3 passed.** All eight views settled at Medium. Fields probed once and reported 11.04 ms GPU at full progress and focus. The other seven had zero probes.
- **S4 partly met.** All Auto levels equalled or exceeded H1. High exceeded H1’s 1 ms GPU tolerance in seven views, with a maximum increase of 3.99 ms in Explore Exploded.
- **S5 and S6 passed.** The repeated Fields exit check passed 20/20. The final focused browser run passed 168/168 in 22.3 minutes. The 40 golden captures passed. The eclipse night patch measured 76.22 against the 77.5 ceiling.

The hardware results span several runs. During the eight-view run one timer-off High Fields callback took 600 ms and the Medium Fields case timed out waiting for textures after 60 s. The run stopped during the effect breakdown. Both Fields cases and both breakdowns passed on resumption (4/4). The subsequent ten-window submission check passed in 2.4 minutes. The local ledger contains `h2-verified-perf.log`, `resumed-perf.log`, `submission-gaps.json` and `h2-verified-browser.log`.

The independent whole-branch review found three issues. The timer-off assertion previously observed animation callbacks while the composer could skip rendering. The new assertion measures gaps between submitted scenes. Skipped callbacks also discarded animation deltas. The pacer now forwards their elapsed time on the next submission and resets on visibility or context changes. Concurrent source refreshes could associate one URL with another body. Text and binary caches now publish immutable body generations with one atomic metadata rename. Previously returned binary paths keep their original bytes.

The scoped re-review checked both fix commits (`2b4d47c` and `4a443bf`) against the three findings. It traced the scene-pass timer through both window boundaries, the composer’s skipped-delta and reset paths, and the cache pointer through concurrent publication and legacy reads. All three findings are addressed. The reviewer reran the 37 focused pacing and cache tests. All passed, including the independent writer-process test. All 1,671 unit tests in 150 files and the production build with typecheck passed on the final H2 code. Program Step 3 is underway on `m2c1-stylized-data` in the sibling worktree. [[2026-11-28-m2c1-stylized-data]]
