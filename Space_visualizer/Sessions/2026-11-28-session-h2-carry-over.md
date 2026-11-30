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
- **Task 7.** The GPU query now measures the composer. Each sample window resets the log. The resource test visits High and Medium with effects enabled and compares three Low checkpoints at the same settings.
- **Task 8.** The timer-off test reproduces the stalls on every High view. The standalone pacer and timer-availability modules passed four unit tests. Renderer integration and comparison of pacing methods follow.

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
