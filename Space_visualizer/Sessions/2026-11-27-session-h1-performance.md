---
title: H1 performance
date: 2026-11-27
tags: [session, hardening, performance]
---

# H1 performance

Back to [[Home]] · Program: [[2026-11-27-next-ten-steps]] (Step 1) · Spec: [[2026-11-27-h1-performance-design]] · Plan: [[2026-11-27-h1-performance]] · Before: [[2026-11-27-session-ten-steps]]

Dates: 2026-11-27 to 2026-11-28. Branch `h1-performance`, from `m2b5-chapters`. Status: H1 is complete: the whole-branch review, the fix wave and the scoped re-review are done; not pushed.

## Request
The user asked for the ten-step program and then said: "start implementing each step after the other using the same method we have been following (subagent driven)" ([[2026-11-27-session-ten-steps]]). H1 is Step 1. The spec was written on the builder's judgement. The program hit a usage limit and stopped. The one-shot check-in set for 3:03 AM ran, read the program plan and the ledger, and resumed the work. It was executed subagent-driven: a fresh implementer and a fresh Sonnet reviewer per task (Task 8 on Opus). No question to the user was needed; the rulings below were made on the user's behalf.

## What was built, per task
1. **The perf probe covers every view** (`b93cf01`): eight views, Auto per view and the effect breakdown. Baseline: High and Medium about 100 ms a frame in the normal views; Explore read 16.7 ms and then froze for seconds.
2. **The frame-cost probe** (`5872616`, fix `79c81e4`): GPU time per frame and per pass from the GPU timer. It showed the Explore frame times were false: the GPU needed 85 to 98 ms a frame. Fix round: safe reads, bogus samples dropped.
3. **The Sun effects skip hidden work** (`3122ce3`): the flare returns early and the god rays skip at opacity 0. The rays and flare pass fell from about 31 ms to 5.6 to 8.7 ms with the Sun off screen.
4. **Presets** (`a901b8e`): MSAA, resolution scales, depth of field and streaks became preset values. Medium has no MSAA, no depth of field and no streaks. Earth at Medium: 61.5 to 13.9 ms GPU.
5. **Explore freezes** (`9e7b3f5`, docs only): the long frames added no programs and no textures, so there was no warm-up to write. With the timer on, no frame in the window is over 250 ms.
6. **Small per-frame costs** (`91b89a9`): one cached reduced-motion query and no per-frame allocation in the orbit lines, the Sun effects, the focus point and Auto's median.
7. **Auto reads the GPU time** (`afd75a2`, then `16aadcc`, `30fc0dc`, `4bd7aec`, `94221be`): step-down on the larger of frame and GPU time, step-up on GPU headroom, one designed probe, `downAboveMs` 20, and moving Explore transitions skipped for at most 4 s. Two review rounds.
8. **The real-GPU look, goldens and the final measurement** (`1085054`): six views shot on the Intel UHD, 42 goldens, the final `npm run perf` (57 passed, 23.0 min).
9. **Docs and the vault** (this commit).

## Rulings
Written in full in the plan's Execution record ("Rulings").
1. Medium kept its flare ghosts off for the moment; Task 8 re-checked and **reversed it**: the ghosts cost 2 ms and T3 is missed by 6 ms either way, so Medium has them again.
2. Task 5 measured each Explore window twice, with the GPU timer on and forced off. A browser without the timer is not paced, so T4 had to hold there too.
3. `downAboveMs` is 20, not 18, because 60 Hz frame deltas alternate about 15 and 20 ms.
4. T1 allows one designed probe (up, then back down, never retried); the Auto trace is 45 s.
5. `overview` is a recorded T1 miss, because the Sun is in its frame; the Sun-in-view cost at Medium moves to H2.
6. Auto does not count moving Explore transitions (at most 4 s), because one slow second at a chapter change dropped it to Low.

## Targets, met and missed
Intel UHD, `npm run perf`, final run (spec §6 and §12):
- **T1 (Auto settles at Medium): missed in `overview`** (Low after one probe; the Sun is in frame). Met in the Earth view, three Explore views and chapters; `explore-fields` ends at Medium after one High probe. `sun` ends at Low.
- **T2 (Medium GPU at most 14 ms with the Sun off screen): missed in `explore-exploded` by 0.9 ms** (14.9 ms; the scene pass alone is 8.2 ms). Met elsewhere (the Earth view 14.0 ms, at the limit; the others 10.6 to 13.3 ms).
- **T3 (Medium in `sun`, GPU at most 30 ms and frame at most 33.4 ms): missed** (38.0 ms and 49.9 ms). The Sun-in-view cost is with H2.
- **T4 (no frame over 250 ms): met** with the GPU timer on. Without the timer, at High, the 1.7 to 4.3 s frames remain; with H2.
- **T5 (High and Low no slower): met.** High is 20 to 26 ms lower in most views; Low is within 1 ms.
- **T6 (goldens): met.** 42 passed; every guard holds.

Before and after, GPU median at Medium: Earth view 81 to 14 ms, Explore views 83 to 88 ms down to 11 to 15 ms. Tables are in [[render]] ("H1") and the plan's Execution record.

## Moved to H2
In the program plan, Step 2, items 5 and 6: the timer-off backlog at High (cap the frames in flight), and the Sun-in-view cost at Medium (cheaper rays and flare).

## Results
- `npm test`: 1,573 passed in 144 files before the review; 1,582 after the fix wave. Typecheck clean.
- `npm run perf`: 57 passed. Goldens: 42 passed. One Fields leave test failed once under load and passed 4 of 4 alone (watch).
- One 45 s `explore-fields` run stayed at High and did not come back in later runs (watch).

## Open for the user
1. Read the spec "My calls" (§11) and "Amended while building" (§12).
2. **Medium lost its depth of field and streaks** (and MSAA). This changes the M2 quality table; [[render]] has the new table. Say if you want Medium to keep a lighter depth of field and accept Low in more views.
3. Look at the six screenshots in `Assets/h1/`. The look notes (Jupiter's two blues, the "0 km" label, the thin aurora, the bar over Venus) are in [[2026-10-05-m2a1-carry-over]] ("From H1").
4. Nothing is pushed. The branch waits for "push", with `m2b4b-fields` and `m2b5-chapters`.
5. The whole-branch review, the fix wave and the scoped re-review of H1 are done (see the plan's "Final review"). H2 is next.
