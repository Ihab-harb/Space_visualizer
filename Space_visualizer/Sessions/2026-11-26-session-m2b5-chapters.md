---
title: M2b.5 chapters and the mission timeline
date: 2026-11-26
tags: [session, m2b, chapters]
---

# M2b.5 chapters and the mission timeline

Back to [[Home]] · Plan: [[2026-11-26-m2b5-chapters]] · Spec: [[2026-11-26-m2b5-chapters-design]] · Before: [[2026-11-26-session-roadmap]]

Dates: 2026-11-26 to 2026-11-27. Branch `m2b5-chapters`, from `m2b4b-fields` (`858fa87`).

## Request
After the roadmap session ([[2026-11-26-session-roadmap]]), the user chose to start the implementation of the M2b.5 plan: "start the implementation". It was executed subagent-driven (the user's standing choice): a fresh implementer and a fresh sonnet reviewer per task. Task 8 ran on opus. No question was needed during the build; the rulings below were made on the user's behalf.

## What was built, per task
1. **The chapter model** (`45a6891`): `buildChapters` gives up to five chapters from the cited details, each with beats (a scene and a caption). Text parts never hold a digit; every number or quote carries its source.
2. **The store** (`0db223f`): `chapterStore` (start, open, play, pause, goTo, finish, stop) ends its session when Explore ends or moves to another body. `exploreStore` gained the missions panel state.
3. **The mission timeline** (`bd2c067`): a pure layout (`timelineLayout.ts`) and the Missions panel, opened by a Missions button in Explore; Esc closes it first.
4. **The player** (`e6af185`): it applies beats, times them (6 to 16 s from the word count), keeps elapsed time across pauses, and pauses on pointer, wheel or touch input outside the bar.
5. **The chapter bar** (`d3d31a0`): the bar, the caption with `[n]` links and its own Sources list; cards and the strip hide while playing; phone rules.
6. **Entry points** (`fd2b88a`): key C (while playing, any key pauses; Esc only pauses), a Chapters button in the bottom bar, and `chapter=` links.
7. **The drift** (`fee7f3d`): the camera turns 1.5 degrees a second while playing, not under reduced motion, a turn or user input.
8. **End-to-end tests and goldens** (`b2c9f19`): `e2e/chapters.spec.ts` (7 tests), a phone check in `layout.spec.ts`, and four goldens (10, 10b, 10c, 10d) in `Assets/m2b5/`.
9. **Docs and the vault** (this commit).

## Rulings
Written in full in the plan's Execution record.
1. The `none` Fields lead is a cited value, not a quote, because it is our wording.
2. A missing or failed details file gives `chapters = []`, so the session ends quietly and Play is disabled.
3. The layout file is `timelineLayout.ts`, because Windows resolved `./MissionTimeline` to the `.ts` file.
4. The chart and the missions panel are exclusive.

## Task 8: the screenshot-and-refine loop
The goldens show the playing state (the cinematic mode). Round 1 found:
- **A bug:** the Missions panel ran off the top of the screen on golden 10c. `--chapter-bar-height` was published only when the bar resized, but the bar moves down without a resize when play starts and the strip goes. It is now also published on a resize of the bar's parent and of the window, and the panel is capped under the top bar.
- **Type:** the caption values in the mono face at 24 px looked technical beside bold sans words, and wrapped badly. The caption is now 17 to 22 px, weight 600, `max-width: 62ch`, with values in the caption's own face.
- **Phone:** "2 / 5 · Surface" wrapped next to Pause and the close button dropped to its own row; it is now a full-width kicker above one row of controls. The "All features" button still showed under the bar while playing, against the spec, so the FeatureList and LayerList buttons are hidden while playing on a phone. The Sources list was cutting a third line in half; it now shows two whole lines.
- **A jump in the progress line** on every resume (the delay was added to a paused animation). The line now reads its offset once.

Round 2 checked the four goldens, plus Venus Overview (a bright globe), Uranus Fields (a dark scene) and a phone Venus Overview. All read well.

SwiftShader screenshots take longer than a beat, so the tests hold the beat timer (any new timer of 4 s or more never fires) once the page has settled. The goldens say so in Home's Assets list.

## Results
- `npm test`: 1,507 passed (1,405 at the start of the section). Typecheck clean.
- Focused end-to-end set (chapters, golden, layout, explore, fields, features): run 1 passed 139 of 140 (one racy chapters test, since fixed); run 2 passed 133 of 140 on machine load (the 7 passed on a rerun); run 3 with `--workers=3` passed 140 of 140 in 24.1 min.

## Final review
- The whole-branch review (opus) found no Critical issue. Every number in every caption is cited. Two Important issues: the mission a beat marks was often below the fold of the Missions panel, and the Uranus and Neptune "From the outside in" captions named the layers with no citation.
- One fix wave fixed both, plus the Earth Fields caption (now "Dipole pole: 80.65° N, 72.68° W"), a repeated Venus quote, "sample return", `aria-keyshortcuts` on the Chapters button, the `ChapterBar` and `ExploreOverlay` import cycle, a shared e2e timer helper, two test gaps and the docs. Rulings 5 and 6 are in the plan's Execution record.
- The scoped re-review found every item addressed and no new breakage.
- After the fix wave: 1,518 unit tests, typecheck clean; chapters, golden and layout end-to-end 110 of 110 (20.1 min, first run). The goldens were taken again.

## Open for the user
1. Read the spec §11 calls and §12 "Amended while building".
2. Look at the four goldens in `Assets/m2b5/`: 10-earth-chapter-overview, 10b-mars-chapter-interior, 10c-venus-chapter-missions, 10d-phone-mars-chapter-surface.
3. Roadmap Step 1 (push `m2b4b-fields`, PR #10) still waits for "push". This branch also waits for "push".
4. The "cloud shadows (M2b Earth chapters)" item in [[2026-10-05-m2a1-carry-over]] stays open; chapters do not need it. The deferred minors are in the carry-over note ("From M2b.5"); the final fix wave fixed the ones tagged [final wave]; the rest stay open there.
5. One look to judge on a real GPU: the bar covers the lower body at 1280x720 (the camera does not leave room for it). (The Earth Fields caption is fixed.)

## State at the end
- Branch `m2b5-chapters`. The section is complete: all nine tasks, the whole-branch review, its fix wave and the scoped re-review are done. Not pushed; no PR is open.
