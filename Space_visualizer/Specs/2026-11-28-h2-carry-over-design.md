---
title: H2 Carry-over triage and fixes — Design Spec
date: 2026-11-28
status: written on the builder's judgement (the user, 2026-11-27: 'start implementing each step after the other'); for the user to read
tags: [spec, hardening, carry-over, accessibility, render]
---

# H2 Carry-over triage and fixes — Design Spec

Back to [[Home]] · Program: [[2026-11-27-next-ten-steps]] (Step 2) · Plan: [[2026-11-28-h2-carry-over]] · Open items: [[2026-10-05-m2a1-carry-over]] · Before: [[2026-11-27-h1-performance-design]] · Handbook: [[Rules]], [[Code quality and requirements]]

## 1. Intent
The carry-over note holds every deferred item since M2a.1, about 230 lines. Many are fixed, many belong to later steps, and some are real defects. This step gives every open item one label and fixes the "fix now" group.

**How this spec was made:** the user asked for each step to be built in turn, on the builder's judgement. Every label and choice here is the builder's call; §9 lists the calls. Each "fix now" item was checked in the code on 2026-11-28 (branch `h2-carry-over` at `062147d`, the same code as the end of H1). Each "done" item has its evidence. The numbers in §3 were measured for this spec the same day.

**The labels:**
- **fix now:** a real defect a user could hit, an accessibility gap, a flaky test, a correctness risk, or cheap test and code hygiene. Fixed in this step.
- **M2c:** polish of the look or the Explore panels. M2c (Steps 3 to 5) is the look work, and Step 5 reuses the cutaways, labels and depth ruler.
- **M3:** items about moons, bodies, views, labels, ephemerides, interiors or the data checks that M3 will grow (Steps 6 to 9).
- **drop:** no longer applies, or costs more than it is worth. Each has a one-line reason.
- **done:** already fixed; the evidence is a commit, a file and line, or a note.

## 2. Goals, non-goals, anti-goals
**Goals**
- Every carry-over item has one label (§4). The note is rewritten as that table (plan Task 13).
- Every "fix now" item is fixed, or re-labelled with a reason in §10.
- The four H1 items move from "missed" to measured and fixed where the numbers allow: the timer-off backlog at High (§5.8), the Sun-in-view cost at Medium (§5.10), the probe refinements (§5.7), and the Fields leave flake (§5.11).
- The focused end-to-end set passes in one run.

**Non-goals**
- No new feature, no new data, no new source. No cited value changes.
- No look work beyond what a fix needs. Look items go to M2c.
- No change to High's look (the goldens are taken at High). The flare change (§5.10) is Medium only.

**Anti-goals (a failure even if it works)**
- A "fix now" item closed without a test that would have failed before.
- A pacing fix that slows a browser that has the GPU timer.
- A Medium that shows no flare when the Sun is in view.
- A change that makes Auto settle lower than after H1 in any view (program Review Focus 1).

## 3. Baseline (measured 2026-11-28)
**Machine:** the dev machine, Intel UHD (ANGLE, Direct3D 11), Chromium from Playwright, 1600x900, device pixel ratio 1. Branch `h2-carry-over` at `062147d`. Two scratch probes in the git-ignored `.superpowers/sdd/h2-probe/` (not committed), run with the perf config.

### 3.1 The Sun in view at Medium (program item 6)
Each variant was set at run time through `__svComposer` (an effect removed: its `update` stubbed and blend function 9, SKIP), 2.5 s after it was set. Medians in ms. "Pass" is the merged rays, flare, exposure and tone-map pass. "Pass sum" is the sum of the per-pass medians; "GPU" is the frame query (a different 6 s window).

| View, variant | Pass | Pass sum | GPU | Frame median | Frame p95 |
|---|---|---|---|---|---|
| `sun`, as is | 28.2 | 37.3 | 38.3 | 49.9 | 50.1 |
| `sun`, no flare | 4.1 | 13.2 | 14.5 | 16.7 | 33.3 |
| `sun`, no god rays | 25.3 | 34.4 | 35.6 | 33.4 | 50.1 |
| `sun`, rays at 20 samples (40 today) | 27.6 | 36.6 | 38.2 | 49.9 | 50.1 |
| `sun`, rays at resolution scale 0.25 (0.5 today) | 27.1 | 36.3 | 37.4 | 33.4 | 50.1 |
| `overview`, as is | 28.1 | 35.3 | 36.9 | 33.4 | 50.1 |
| `overview`, no flare | 4.1 | 11.2 | 12.2 | 16.7 | 16.7 |
| `overview`, no god rays | 25.3 | 32.4 | 33.4 | 33.3 | 50.1 |

- **The lens flare is the cost:** about 24 ms of the 28 ms pass, with the Sun in view. The god rays cost about 3 ms. Fewer ray samples or a smaller ray buffer save under 1 ms.
- Without the flare, Medium is 14.5 ms (`sun`) and 12.2 ms (`overview`) on the GPU, at one vsync. So a flare that costs about 2 ms would let Auto settle at Medium in both views.
- A "no ghosts" variant was also run, but `EffectsStack` sets `secondaryGhosts` from the preset every frame, so it was undone at once. H1's figure stands: the ghosts cost about 2 ms (H1 spec §12).
- The frame query reads 1.0 to 1.6 ms above the pass sum. This is consistent with H1's open point that the frame query covers more than the composer (§5.7).

### 3.2 The timer-off backlog at High (program item 5)
High, a 12 s window after a 6 s settle. "Timer off": `getExtension('EXT_disjoint_timer_query_webgl2')` returns null, as in a browser without it. "readPixels" and "finish": a 1x1 `gl.readPixels` or a `gl.finish()` after every animation frame.

| View | Mode | Frames | Median | p95 | Over 250 ms | Longest |
|---|---|---|---|---|---|---|
| `explore-exploded` | timer on | 163 | 66.7 | 133.2 | 0 | 133 |
| `explore-exploded` | timer off | 342 | 16.7 | 16.8 | 4 | 3,200, 2,133, 1,600 |
| `explore-exploded` | timer off, readPixels | 146 | 83.3 | 83.4 | 0 | 117 |
| `explore-exploded` | timer off, finish | — | — | — | — | the page did not report its textures ready within 60 s (not retried) |
| `chapters` | timer on | 175 | 66.7 | 116.7 | 0 | 133 |
| `chapters` | timer off | 148 | 16.7 | 16.8 | 4 | 3,600, 3,467, 1,817 |
| `chapters` | timer off, finish | 167 | 66.7 | 150.0 | 0 | 150 |
| `chapters` | timer off, readPixels | 151 | 83.3 | 83.4 | 0 | 100 |

- **The cause is confirmed:** a sync point each frame removes every long frame. So the long frames are the GPU's queue, which grows while the CPU runs ahead at 16.7 ms and then drains in one frame. Program item 5's "consistent with" is now "shown".
- A full sync costs throughput: readPixels gives 83.3 ms frames against 66.7 ms with the timer on. A cap of one or two frames in flight with a fence should keep the overlap (§5.8). `gl.finish` worked in `chapters` but stalled the `explore-exploded` load in its one run, so it is the second choice.

### 3.3 What H1 left (from H1 spec §12)
At Medium: `earth` 14.0 ms GPU, `explore-exploded` 14.9 ms (T2 asks 14; missed by 0.9 ms), `sun` 38.0 ms (T3 asks 30), `overview` 36.1 ms. Auto: Low in `overview` and `sun`, Medium elsewhere.

## 4. The triage
Every item of [[2026-10-05-m2a1-carry-over]], in its order. Items the note already marks as fixed are listed as **done** with the note's own evidence. "Task" is the plan task for "fix now". Duplicates point to the row that carries them.

### 4.1 Counts
| Label | Items |
|---|---|
| fix now | 69 |
| done | 48 |
| M2c | 29 |
| M3 | 49 |
| drop | 106 |
| **Total** | **301** |

The table above records planning-time labels. The implementation ledger in [[2026-10-05-m2a1-carry-over]] accounts for all 301 rows by their original number. After the 69 fixes, 117 are done, 29 move to M2c, 49 to M3 and 106 are dropped. Each H2 fix links its task to the local commit.

### 4.2 The table
| # | Source | Item | Label | Reason | Task |
|---|---|---|---|---|---|
| 1 | M2a.1 must-do | Tier changes flicker or blank | done | M2a.2 (note) | — |
| 2 | M2a.1 must-do | Texture cache reference leak on tier change | done | M2a.2 (note) | — |
| 3 | M2a.1 must-do | HD tiers on static hosts | done | M2a.2, build-time virtual module (note) | — |
| 4 | M2a.1 effects | Tone mapping | done | M2a.2, AgX, [[0007-tone-mapping-and-exposure]] | — |
| 5 | M2a.1 effects | Label occlusion and clutter | done | M2a.3 Task 8 (note) | — |
| 6 | M2a.1 effects | Phone layout (drawer covers the body) | done | M2a.3 Tasks 6 and 11 (note) | — |
| 7 | M2a.1 effects | Golden views (stars, Sun effects, Saturn date) | done | M2a.2 (note) | — |
| 8 | M2a.1 look | Cinematic fill, unlit ring face, Sun-limb ring, ocean glint, cloud-shadow offset | done | M2a.2 Task 9 (note) | — |
| 9 | M2a.1 look | Ring opacity has no slant correction (1 − e^(−τ/μ)) | M3 | Saturn's system goldens are an M3.2 deliverable; the ring model is checked there | — |
| 10 | M2a.1 look | Atmosphere over-brightens at grazing heights (pale day-limb line on Mars) | M2c | a look-tuning pass with the screenshot loop | — |
| 11 | M2a.1 look | Black Marble lights get a warm tint with no "illustrative" label | fix now | the shader tints them `vec3(1.0, 0.8, 0.55)` (`EarthMaterial.tsx:47`) and `illustrativeNotes` says nothing: a labelling-rule gap | T4 |
| 12 | M2a.1 effects | Startup cost (2k textures at start, about 200 MB) | M3 | a real cost in time to first image and GPU memory, and it grows with every map M3 adds. It moves to **Step 8 (M3.2 Major moons)**, which adds the most maps and must load by on-screen size (a body's tier only once it is more than a few pixels wide); KTX2 stays deferred ([[0006-webp-tiers-ktx2-deferred]]) | — |
| 13 | M2a.1 spec | Sun: illustrative sunspot patches | M2c | illustrative look work; M2c.1 builds the Sun's palette | — |
| 14 | M2a.1 spec | Pipeline: download checksums | drop | the sources publish no checksums to compare with; size checks and the placement guards catch a bad file | — |
| 15 | M2a.1 pipeline | `fetchBinary`: `meta.url` not compared on a cache hit | fix now | still open (`fetchBinary.ts:28`); a changed product URL reuses the old file | T1 |
| 16 | M2a.1 pipeline | `fetchBinary`: Content-Length check with content-encoding can fail falsely | fix now | still open (`fetchBinary.ts:58`) | T1 |
| 17 | M2a.1 pipeline | `fetchBinary`: cache names with subfolders are not created | fix now | still open: only `rawDir` is made (`fetchBinary.ts:50`) | T1 |
| 18 | M2a.1 pipeline | `fetchBinary`: response body not cancelled on a non-OK status | fix now | still open (`fetchBinary.ts:53`) | T1 |
| 19 | M2a.1 pipeline | `fetchBinary`: no HTTP-error tests | fix now | `fetchBinary.test.ts` has none | T1 |
| 20 | M2a.1 pipeline | `verifySources`: no HEAD timeout, no `approxBytes` compare | fix now | still open (`verifySources.ts:6`) | T1 |
| 21 | M2a.1 pipeline | TIFF reader: IFD read results unchecked | M3 | M3.2 and M3.3 add Galileo, Cassini, New Horizons and Dawn maps; harden the reader with the products that need it | — |
| 22 | M2a.1 pipeline | TIFF reader: only the first SampleFormat value is read | M3 | as row 21 | — |
| 23 | M2a.1 pipeline | TIFF reader: thin edge-case tests (big-endian, multi-row strips) | M3 | as row 21 | — |
| 24 | M2a.1 pipeline | No per-product orientation or aspect checks (Black Marble, Viking, OPAL, clouds); `fit: 'fill'` | M3 | the placement guards grow with each new map in M3 | — |
| 25 | M2a.1 pipeline tests | `derive` edge cases: `calibrateMask` with empty lists, `rollColumns` with a 0 shift | fix now | an empty list gives `Math.min()` of nothing (Infinity) and a meaningless threshold (`derive.ts:103`) | T2 |
| 26 | M2a.1 pipeline tests | A synthetic EXR test for the star-map decoder | drop | the star map is a committed one-off; the sky guard (row 38) checks the result | — |
| 27 | M2a.1 pipeline tests | Schema rejection tests | drop | `schema.test.ts` (catalogue and details) covers rejections; the all-files tests parse every output | — |
| 28 | M2a.1 pipeline tests | A test that `sky` is absent from `bodies.json` | fix now | cheap guard on the generated data | T2 |
| 29 | M2a.1 pipeline tests | Unit tests for `committedBytes` and the budget gate | fix now | cheap; the 60 MB gate (`build.ts:266`) has no test | T2 |
| 30 | M2a.1 runtime | Uniforms mutated in the render body (Rocky, Sky) | drop | an idempotent write of the current texture; safe under StrictMode; no bug in eight sections | — |
| 31 | M2a.1 runtime | `pickOccluders` allocates per frame and ranks by distance | M3 | allocation closed in H1 Task 6; ranking by angular size matters once moons occlude (the note says so) | — |
| 32 | M2a.1 runtime | The `FRAG_HEADER` contract is undocumented | M2c | M2c.2 writes the stylized body shader, the first new consumer | — |
| 33 | M2a.1 runtime | Earth has no fallback colour before its 1k tier loads; `uReady` is dead code | M2c | M2c.2 reworks the body material switch; both go with it | — |
| 34 | M2a.1 runtime | Camera override: `azSun` falls back to `[0,0,0]` if a body position is missing | drop | only with a missing position; every catalogue body has one | — |
| 35 | M2a.1 runtime | `TextureReadiness` can report ready before loads start | drop | the 300 ms debounce covers it; no failure traced to it | — |
| 36 | M2a.1 runtime | Golden specs swallow the readiness timeout | done | `golden.spec.ts:63` waits with no catch ("a golden fails if textures never load") | — |
| 37 | M2a.1 runtime | The TS `sunVisibleFraction` is not clamped near contact | fix now | `eclipse.ts:10-11` call `acos` unclamped; the GLSL clamps (`chunks.ts:140`); rounding gives a value just over 1 (1.0000000028 at `(1, 0.3, 1.2999999999999998)`), which reaches the flare's opacity | T9 |
| 38 | M2a.1 runtime tests | No permanent e2e sky-orientation guard | M3 | M3.1's from-body view shows the sky; the guard belongs with it | — |
| 39 | M2a.1 runtime tests | No GLSL/TS ring-shadow parity test | drop | needs a GPU read-back harness the project lacks; the ring goldens cover it | — |
| 40 | M2a.1 runtime tests | No test for Saturn rings in the Imagery section | done | `imagery.test.ts:53` | — |
| 41 | M2a.1 runtime tests | No negative test for the cloud-drift note | fix now | `imagery.test.ts` has only the positive case | T11 |
| 42 | M2a.1 runtime | Gas-giant limb haze ignores eclipses and ring shadows | M3 | M3.2 draws the giants' moons and their shadows | — |
| 43 | M2a.1 runtime | Uranus's sub-texel rings alias into dots | M3 | with Uranus's system in M3.2 | — |
| 44 | M2a.1 runtime docs | `pipeline.md` says 13.1 MB committed | done | `pipeline.md:34` now says 14.1 MB | — |
| 45 | M2a.3 must-do | Auto drops to Low on start-up hitches | done | M2a.3 Task 1 (note) | — |
| 46 | M2a.3 must-do | God rays are not masked by bodies | done | M2a.3 Task 2 (note) | — |
| 47 | M2a.2 | Cloud shadows do not read over the ocean | M2c | a model change to the in-scatter; look work (also row 253) | — |
| 48 | M2a.2 | Grazing-limb hatched patch | M2c | look work with the screenshot loop | — |
| 49 | M2a.2 | GodRays `autoClear` warning | done | M2a.3 Task 2 (note) | — |
| 50 | M2a.2 | Composer remount workaround (root cause in the library) | drop | the leak test passes and H1's presets rebuild cleanly; a library hunt costs more than a rare hitch on a quality change | — |
| 51 | M2a.2 | Performance on integrated GPUs | done | H1 (note); its two parts are rows 289 and 290 | — |
| 52 | M2a.2 | Auto quality (rAF headroom, median allocation) | done | H1 Task 7 (note) | — |
| 53 | M2a.2 | Q and E keys not filtered for modifiers or repeat | done | M2a.2 final review (note) | — |
| 54 | M2a.2 | Streaks read as a soft glow, not crisp lines | M2c | look work | — |
| 55 | M2a.2 | God rays not masked by bodies (streaks-and-rays item) | done | M2a.3 Task 2 (note) | — |
| 56 | M2a.2 tests | `maxExcess` streak test is a string match only | drop | a GPU-free shader test needs a harness; the goldens cover it | — |
| 57 | M2a.2 tests | Forced-preset e2e checks attributes only; no Medium assembly e2e | done | `quality.spec.ts:70`, `:80`, `:107` assemble the passes | — |
| 58 | M2a.2 tests | Layout e2e relies on a 500 ms wait | drop | no layout failure traced to it in H1's or M2b.5's full runs | — |
| 59 | M2a.2 tests | `useSunFx` leaves effect values stale if the Sun is missing | drop | the catalogue always has the Sun | — |
| 60 | M2a.2 tests | Per-frame allocations in `EffectsStack` and `useSunFx`; the CoC compare every frame | done | H1 Task 6 (note) | — |
| 61 | M2a.2 tests | Atmosphere intensity 0.45 also dims the effects-off view | M2c | look work | — |
| 62 | M2a.2 loader | `vite build` with the virtual tier module is not exercised by a test | drop | a deploy concern; M7 deploys and runs the build | — |
| 63 | M2a.2 loader | The tiers plugin has no watch (restart after `textures:hd`) | drop | a dev restart; documented in `docs/SETUP.md` | — |
| 64 | M2a.2 loader | `useTieredTexture` unmount cleanup depends on `releaseAll([cache])` | drop | works; the hook tests cover StrictMode | — |
| 65 | M2a.2 display | The Canvas pixel ratio goes stale when the window moves to another monitor | fix now | still open: `SceneRoot.tsx:83` reads `window.devicePixelRatio` only on render; a user who drags the window between screens gets a blurry or too costly canvas | T9 |
| 66 | M2a.2 dev | `THREE.Clock` deprecation warning from a dependency | drop | in a dependency | — |
| 67 | M2a.2 dev | Vite warns that the config imports `./pipeline/vite/localTiers` without an extension | drop | a dev-console line; the fix needs `allowImportingTsExtensions` for one import | — |
| 68 | M2a.3 Venus | Maxwell Montes box check may not catch a mirror | done | M2b.4a placement guards (note) | — |
| 69 | M2a.3 Venus | No-data (0) pixels lower the mean and render black | drop | the data as published; noted in the source note | — |
| 70 | M2a.3 Venus | No unit test for the atmosphere hiding or the `uRadar` gating | fix now | `radarShown` (`imagery.ts:39`) has no test | T11 |
| 71 | M2a.3 Auto | No test that the median step-down fires between 3 s and 5 s, nor for a long run straddling the end of the start-up cooldown | fix now | cheap tests on a live rule | T11 |
| 72 | M2a.3 Auto | `longWithinWindowMs` is a stale name (it is a run total) | fix now | still the name (`autoQuality.ts:21`) | T11 |
| 73 | M2a.3 Auto | A garbled sentence in `render.md` ("three loads … two loads") | fix now | still there (`render.md:150`) | T13 |
| 74 | M2a.3 Auto | The god-ray luminance assertion is glow-dominated | drop | it has held in every run since M2a.3 (76.2 against 77.5) | — |
| 75 | M2a.3 header | Rounding crosses boundaries ("60.0 s", "120 min") and "1 hours" | fix now | `formatLightTimeShort` (`format.ts:51-53`) and `formatDuration` (`format.ts:58`) still do it; shown values | T4 |
| 76 | M2a.3 header | "circles the Sun" for a body with no parent given | drop | correct for every body today; moons have parents (done in M2b.1 for satellites) | — |
| 77 | M2a.3 header | Tests miss chip `[n]`, Sun and Earth headers, the bodies-in-view projection | drop | the citation model and the goldens cover them | — |
| 78 | M2a.3 header | The Facts button's visible label lacks "(F)" | fix now | still open (`Header.tsx:140`); Explore shows `<kbd>(X)</kbd>` | T4 |
| 79 | M2a.3 controls | Realistic is a focusable pressed button with no handler | M2c | M2c.2 makes the Style toggle live | — |
| 80 | M2a.3 controls | The disabled Exhibit button hides its title from keyboard and touch (use `aria-disabled`) | fix now | still `disabled` (`ControlPanel.tsx:66`); program item 2 | T4 |
| 81 | M2a.3 drawer | Focus not moved into the drawer on open or restored on close | fix now | still open (`FactsDrawer.tsx`) | T4 |
| 82 | M2a.3 drawer | A highlight timeout is not cleaned up on unmount | fix now | still open (`FactsDrawer.tsx:39`) | T4 |
| 83 | M2a.3 bottom bar | The 0-1000 slider is about 91 days per step | drop | a slider is coarse by design; the date field sets exact dates | — |
| 84 | M2a.3 bottom bar | Tick labels do not line up with the thumb travel | drop | decoration; the date is read in the date field | — |
| 85 | M2a.3 bottom bar | "Outside 1800-2050" shows twice | drop | the two lines say different things (the slider's range, the accuracy) | — |
| 86 | M2a.3 bottom bar | Tests miss the outside-range note, the Stop-tour state and the published variable | drop | low-risk display branches | — |
| 87 | M2a.3 labels | The selected label can stay hidden up to 350 ms | M3 | M3.1's layers panel and the moons' many labels rework the declutter | — |
| 88 | M2a.3 labels | Declutter: no viewport clip, no hysteresis, panel-covered labels compete | M3 | as row 87 | — |
| 89 | M2a.3 labels | The label dot glow uses the text colour | M3 | as row 87 | — |
| 90 | M2a.3 labels | Earth is hidden in the overview by the Sun's label | M3 | as row 87; it shows in the default view, so it heads the M3 list in the carry-over note | — |
| 91 | M2a.3 tour | Exiting mid-flight pivots Orbit on the destination while the camera is still far | fix now | still open (`CameraSystem.tsx:156`); a user hits it with any key mid-flight | T5 |
| 92 | M2a.3 tour | A null stop pose ends the tour instead of skipping the stop | drop | a pose is null only with a missing position, never for catalogue bodies | — |
| 93 | M2a.3 tour | One frame of input is dropped on exit | drop | one frame | — |
| 94 | M2a.3 tour | Reduced motion keeps the 4° per second dwell rotation | fix now | still open (`CameraSystem.tsx:142`); a reduced-motion gap | T5 |
| 95 | M2a.3 tour | Per-frame allocation in the tour path | drop | the tour only; CPU is 1 to 1.6 ms a frame (H1 Task 2) | — |
| 96 | M2a.3 tour | Missing tests: mid-flight exit, start from Follow, reduced motion, a null pose | fix now | T5 adds the mid-flight exit and reduced-motion tests; the other two follow rows 92 and 95 | T5 |
| 97 | M2a.3 tour | Space or Enter on the Tour button | done | M2a.3 final review (note) | — |
| 98 | M2a.3 phone | Footer, sky credit and tick labels are 10 px; header actions 12 px | fix now | the footer and sky credit (`app.css:438`) go to 12 px on phones; ticks and header actions stay (rows 84, and 12 px reads) | T4 |
| 99 | M2a.3 phone | "Show more" always renders, with a touch target of about 22 px | fix now | the target is under 24 px (WCAG 2.2, 2.5.8); it stays always shown | T4 |
| 100 | M2a.3 phone | `controlsOpen` stays stale after resizing wider | drop | desktop shows the panel whatever the flag | — |
| 101 | M2a.3 phone | Layout specs use fixed waits; the "topmost" check uses `elementFromPoint` | drop | no failure traced to them | — |
| 102 | M2a.3 phone | No unit test for the `--header-bottom` publish or cleanup | drop | the layout e2e covers its effect | — |
| 103 | M2a.3 housekeeping | All goldens are recopied each section | drop | a process note; copy only the changed ones | — |
| 104 | M2a.3 housekeeping | The `hotkeys.test.ts` describe title has a mangled section sign | fix now | byte 947 is Latin-1 `0xA7` (`hotkeys.test.ts:18`); the file is ISO-8859 | T3 |
| 105 | M2a.3 housekeeping | `useHotkeys` reads the tour state before checking the action | drop | a harmless read | — |
| 106 | M2a.3 housekeeping | 400 ms waits in the label e2e | drop | no failure traced to them | — |
| 107 | M2b.1 T1 | Test fixtures cite a generic fact-sheet source for Mars' missions | drop | fixtures only | — |
| 108 | M2b.1 T1 | An unused `_drop` destructure in `schema.test.ts` | drop | the idiom for leaving a key out | — |
| 109 | M2b.1 T1 | `validDate` relies on `Date.parse` | drop | the schema's `z.iso.date()` is the guard | — |
| 110 | M2b.1 T2 | Reworded dipole tilt, longitude, offset, field or pole lines silently become `null` | fix now | still so (`nssdcPlanetSheet.ts:155-169`): a cited value can vanish without an error | T2 |
| 111 | M2b.1 T2 | A reworded gas line falls into the notes | drop | the notes show the sheet's own text; nothing is lost or invented | — |
| 112 | M2b.1 T2 | Dipole qualifiers are lost ("~0.1", "(IAU convention)") | M3 | needs the stated text in the schema; M3.2 extends it for moons (with rows 145 and 147) | — |
| 113 | M2b.1 T2 | Mercury's column-abundance ranges are dropped | drop | by design | — |
| 114 | M2b.1 T2 | Uranus' magnetosphere is only asserted as not null | fix now | cheap; T2 edits the parser and its tests | T2 |
| 115 | M2b.1 T2 | `planetSheetUrl(id: string)` is not typed to the planet ids | drop | a wrong id fails the fetch at once | — |
| 116 | M2b.1 T2 | Superscript conversion covers digits and ± only | drop | covers every sheet today | — |
| 117 | M2b.1 T3 | Commit `d4c023b` had one failing test | drop | history | — |
| 118 | M2b.1 T3 | dBASE reader untested for leading spaces, short buffers, the version byte | M3 | M3.2 reads the Gazetteer for moons | — |
| 119 | M2b.1 T3 | Two zip tests check only that some error is thrown | M3 | as row 118 | — |
| 120 | M2b.1 T3 | Gazetteer latitudes and diameters keep float noise | M3 | as row 118 | — |
| 121 | M2b.1 T3 | A NaN latitude or longitude is not checked before the schema | M3 | the schema rejects NaN; a better message comes with row 118 | — |
| 122 | M2b.1 T3 | An `approvedYear` of "0000" becomes 0 | M3 | as row 118 | — |
| 123 | M2b.1 T4 | A lower-case word before a day number passes the date check | M3 | M3.2 and M3.3 add many mission quotes; tighten the checks with them | — |
| 124 | M2b.1 T4 | "July of 1965", "July, 1965", "summer 1965" pass the year-only rule | M3 | as row 123 | — |
| 125 | M2b.1 T4 | Safe false fails (a launch phrase, a trailing-dot host, a range after a capital) | M3 | as row 123 | — |
| 126 | M2b.1 T4 | The 6-word minimum can be gamed | M3 | as row 123 | — |
| 127 | M2b.1 T4 | `verifyInteriors` does not check min ≤ max | fix now | still open (`quotedReference.ts:324`); a reversed range would pass | T2 |
| 128 | M2b.1 T4 | The zero exemption applies to every range key | M3 | as row 123 | — |
| 129 | M2b.1 T5 | Earth's crust "about 30 km on land" is not a range | drop | the quote as written | — |
| 130 | M2b.1 T5 | Venus' crust (40 km, 65 km max) is unused | drop | a crust-only stack cannot be drawn; by design | — |
| 131 | M2b.1 T5 | Any number after "(km)" counts as km; the Sun's boundary tolerance is lenient | M3 | more interior quotes come with moons | — |
| 132 | M2b.1 T6 | The README example error names a date that is in its quote | fix now | still there (`pipeline/reference/README.md:117`) | T2 |
| 133 | M2b.1 T6 | Neptune's wording, Venus Express' end date, Tianwen-1, one Earth flagship | drop | content choices, each matching its quote | — |
| 134 | M2b.1 T7 | `buildDetails` swallows a mean-radius parse failure silently | fix now | still so (`buildDetails.ts:213`) | T2 |
| 135 | M2b.1 T7 | Mercury's atmosphere has no gases | drop | the UI handles the empty list | — |
| 136 | M2b.1 T7 | `run.ts` never removes stale details files | fix now | still so (`run.ts:121`); a removed body would keep its file | T2 |
| 137 | M2b.1 T7 | A data run refreshes `retrievedAt` on existing sources | drop | that is what the field means | — |
| 138 | M2b.1 T8 | A non-JSON 200 or a network error gives a bare message without the body | fix now | still so (`detailsStore.ts:35`) | T4 |
| 139 | M2b.1 T8 | Store tests missing (retry while loading, retry from missing, HTTP 500, non-JSON, rerender, StrictMode) | fix now | T4 adds the first five | T4 |
| 140 | M2b.1 T8 | A fetch has no timeout, so a hung request stays in `loading` | fix now | still so (`detailsStore.ts:24`); a user sees "Loading" for ever | T4 |
| 141 | M2b.1 T9 | `detailsSourceOrder` differs from the display order | drop | every `[n]` links to its source; the order is a style choice | — |
| 142 | M2b.1 T9 | The narrative adds "%" without checking the gas unit; gas-name casing | done | the schema pins the major-gas unit to `%` (`schema.ts:63`); casing is a style choice | — |
| 143 | M2b.1 T9 | Shown precision, "tilted 0°", Mars range ends | done | M2b.1 fix wave (note) | — |
| 144 | M2b.1 review | Akatsuki's end of operations in 2024 is unverified | done | no end date is stored (`missions.json:583`, `endDate: null`) | — |
| 145 | M2b.1 review | Dropped fact-sheet qualifiers ("varies with pressure", "~") | M3 | with row 112 | — |
| 146 | M2b.1 review | A header citation's scroll target can move once the details load | drop | the target keeps its highlight; the shift is one section | — |
| 147 | M2b.1 review | Stated decimals ("4.3" for "4.30") | M3 | with row 112 | — |
| 148 | M2b.1 review | Apollo 8, the Moon narrative "0.00 AU", mission counts | done | M2b.2 (note) | — |
| 149 | M2b.1 review | Retake the 390x844 Mars screenshot in `Assets/m2b1/` | drop | later goldens supersede it; the folder is a record | — |
| 150 | M2b.2 T1-5 | Last-instant Chebyshev test checks finiteness only; a multi-satellite parent would shift twice | M3 | M3.2 brings multi-satellite parents | — |
| 151 | M2b.2 T1-5 | The Horizons cache name lacks the step and chunk length | fix now | still so (`fetchMoonEphemeris.ts:58`); the URL check in T1 closes it | T1 |
| 152 | M2b.2 T1-5 | `roundTo` is wrong for steps like 0.5 | drop | only 0.001 is used | — |
| 153 | M2b.2 T1-5 | `heldOutSummary.sampleCount` counts skipped samples; a silent 1 % tolerance | M3 | the moons' accuracy tests ([[0004-measured-accuracy]]) | — |
| 154 | M2b.2 T1-5 | Earth's `centreCheck` is radial | M3 | as row 153 | — |
| 155 | M2b.2 T1-5 | `jplSatElem.ts` turns an empty cell into 0; `nssdcMoonSheet` scales; hard-coded `moon.json` path | M3 | M3.2 reads JPL satellite elements for every moon | — |
| 156 | M2b.2 T1-5 | `states.get(id)!` can crash on empty tables; `systemState` allocates a Map every frame | M3 | the ephemeris grows with the moons | — |
| 157 | M2b.2 T6-7 | Declutter hidden flag, raycast on the main mesh only, `bodyHidden`, label datum lag | M3 | moons' labels and visibility | — |
| 158 | M2b.2 T6-7 | Phase chip and `liveStats` tests; Header Moon tests; the duplicated parent check | M3 | moons get headers; the parent check generalises there | — |
| 159 | M2b.2 T8 | Moon details gaps (Discovery, `upperLimit`, gas fallback, `magneticField`, caveat, date-only quotes) | M3 | the details schema for moons | — |
| 160 | M2b.2 T9 | `rasters.ts` probe assertion, duplicated 16-bit check, `unsigned16` band, big-endian, Moon flip | M3 | with rows 21 to 23 | — |
| 161 | M2b.2 T10 | `eclipseLight` floor brightens the penumbra; mu clamp; one-sample shell shade; Earth tint; no GLSL tests | M3 | moons' shadows on the giants and Mars' moons | — |
| 162 | M2b.2 T10 | A bright atmosphere and bloom haze over Earth's day side at close range (golden 6d) | M2c | a shell and bloom tuning pass | — |
| 163 | M2b.3 debt | Move "about" and "(global average)" from `WORDING` into the data | M3 | a details schema change; do it with the moons' data | — |
| 164 | M2b.3 data | `quoteUrl` host-checked only; `DOI_PATTERN`; `canonicalJournal` on a plain object | drop | the `url` equality guards them; not a bypass | — |
| 165 | M2b.3 data | Jupiter's metallic-hydrogen layer outside "perhaps halfway"; Venus crust bound 0 | drop | documented; README rule 8 | — |
| 166 | M2b.3 data | The Task 4 fix commit carries `generatedAt`-only changes | drop | history | — |
| 167 | M2b.3 geometry | The last layer is not forced to the centre; gaps; a tiny layer flagged; an infinite radius | M3 | moons' layered interiors (Europa, Ganymede) | — |
| 168 | M2b.3 chart | Uncertainty formatting differs from the drawer; zero gases dropped; keys; tests | M2c | Explore panel polish | — |
| 169 | M2b.3 chart | Tick thinning at 480 px; the 8.4 em column; tooltip closes on `[n]`; double quotes | M2c | as row 168 | — |
| 170 | M2b.3 scene | `frame.exploreCamera` stale; per-frame allocations; null orientation on the first frame; string-based test | drop | CPU is 1 to 1.6 ms a frame (H1); harmless | — |
| 171 | M2b.3 scene | Bloom stays full on the Sun when another body is explored | M2c | look work | — |
| 172 | M2b.3 overlay | `InteriorLabels` reads rects and writes opacity every frame; `bridge.narrow` during render | drop | CPU budget is fine (H1) | — |
| 173 | M2b.3 overlay | The chart dialog has no `aria-modal` or focus trap | drop | the chart is a non-modal dialog (the scene and tabs stay usable); `aria-modal` and a trap would be wrong | — |
| 174 | M2b.3 overlay | Labels below the card, long leaders, a leader across the cut face, a dot over a small core | M2c | Step 5 reuses the cutaways and relays their labels | — |
| 175 | M2b.3 tests | The leave-while-opening pixel threshold is tight under SwiftShader | fix now | the same slow-frame cause as the Fields flake (row 295) | T11 |
| 176 | M2b.3 tests | The `app.spec.ts` citation-highlight check was loosened | drop | timing only; the app is unchanged | — |
| 177 | M2b.3 tests | `golden.spec.ts` waits a fixed 1,500 ms for bloom and depth of field | drop | no failure traced to it | — |
| 178 | M2b.3 looks | Jupiter's violet stays light; the Sun's cap reads cream | M2c | look work | — |
| 179 | M2b.3 GPU | The interior colour push on a real GPU | done | H1 Task 8 (note) | — |
| 180 | M2b.3 review | Map no-data fills apply only in Explore | M2c | a look choice for the user; asked in M2c's look pass | — |
| 181 | M2b.3 ruler | Compact mode shows bare ticks with the card open | M2c | Step 5 reuses the ruler | — |
| 182 | M2b.3 ruler | A thickened crust's tick does not say "drawn thicker" | M2c | as row 181 | — |
| 183 | M2b.3 ruler | Saturn's tick spacing is about 3 % off linear | drop | accepted in finding 12 | — |
| 184 | M2b.3 ruler | About 50 DOM and SVG writes every frame | M2c | with row 181 | — |
| 185 | M2b.3 ruler | Its `[n]` are tooltips, not links | M2c | with row 181 | — |
| 186 | M2b.3 bands | The gradual edge blend is subtle on Jupiter and Saturn | M2c | look work | — |
| 187 | M2b.3 tests | The leave-while-opening e2e fails when one frame is over 0.6 s | fix now | with row 175 | T11 |
| 188 | M2b.3 tests | The map-fill and soft-band shader tests are string checks only | drop | needs a GPU harness; goldens cover them | — |
| 189 | M2b.3 looks | Mars Half-section not re-shot after the tiling fix | drop | re-shot in every golden run since (42 in H1) | — |
| 190 | M2b.3 looks | Mercury opens on its night side | done | M2b.4a (note) | — |
| 191 | M2b.4a T1 | `toItem` returns id `''`; id order by diameter; missing tests | M3 | the Gazetteer for moons | — |
| 192 | M2b.4a T2 | Placement guard hygiene; Mercury second prior; Venus planitiae unguarded | M3 | new maps bring new guards | — |
| 193 | M2b.4a T3 | `WITH_WORD` accepts an unsigned number; "10 km east" | M3 | it must be tightened before the first quoted position; M3 may add them | — |
| 194 | M2b.4a T3 | A blank line splits the Files list in `pipeline/reference/README.md`; one stale sentence | fix now | cheap docs | T2 |
| 195 | M2b.4a T4-5 | Weaker landmark sentences kept | drop | the user's Task 13 decision (2026-11-19) | — |
| 196 | M2b.4a T4-5 | Quote sizes differ from Gazetteer sizes on the same card | drop | each is cited as stated | — |
| 197 | M2b.4a T4-5 | Typos kept from the pages | drop | exact quotes | — |
| 198 | M2b.4a T4-5 | GNIS points at a delta or an end; "Mount Saint Helens" | drop | the database's own points and names | — |
| 199 | M2b.4a T4-5 | An import below a `describe` in `landmarks.test.ts` | fix now | still so (`landmarks.test.ts:10`) | T2 |
| 200 | M2b.4a T4-5 | The "would be caught" guard tests need only one guard to fail | drop | Task 12 requires two guards to catch a half-turn | — |
| 201 | M2b.4a T6 | The keys 1/2/3 test could not have failed | done | it now asserts each view from `whole` (`hotkeys.test.ts:320`) | — |
| 202 | M2b.4a T6 | `selectFeature` sets `whole` without `setView` | drop | the same result: both clear the layer (`exploreStore.ts:79`, `:90`) | — |
| 203 | M2b.4a T6 | `featureSeq` is not reset by enter or leave | drop | by design | — |
| 204 | M2b.4a T7 | The turn target has no tilt; tap jitter cancels a turn (phones); the pole azimuth | drop | small, also on phones (a second tap turns again); costs more than it is worth | — |
| 205 | M2b.4a T8 | The radar tag waits for details; focus tests call `setTab` | drop | small | — |
| 206 | M2b.4a T9 | Apollodorus' dot about 15 km off | drop | about 2 px of the 2k Mercury map | — |
| 207 | M2b.4a T9 | Earth can open over an ocean | drop | real lighting | — |
| 208 | M2b.4a T9 | Projector allocations; `fonts.ready` not cancelled; synthetic rects | drop | CPU budget is fine; harmless | — |
| 209 | M2b.4a T9 | A dot within 11 px of the edge disappears; a missing dot counts as shown | drop | by design (`PIN_DOT_INSET`) | — |
| 210 | M2b.4a T9 | On a phone two numbered dots overlap (Gale and Aeolis Mons) | M2c | the UI clutter the user left for later (2026-11-16) | — |
| 211 | M2b.4a T9 | With the card and list open at 1280x720 no pin name fits | M2c | as row 210 | — |
| 212 | M2b.4a T10 | `FeatureList` and `FeaturePins` import from `ExploreOverlay` (a cycle) | done | both import `narrowViewport.ts` (`src/ui/explore/FeatureList.tsx:7`, `src/scene/surface/FeaturePins.tsx:9`) | — |
| 213 | M2b.4a T10 | `cite()` returns null silently; accent-folding test; list open-focus on remount | drop | small | — |
| 214 | M2b.4a review | `schemaVersion` stays 1 although fields became required | drop | the files and the app ship together; a stale file shows the load error | — |
| 215 | M2b.4a review | No Magellan credit inside Explore | drop | the spec asks only for the radar tag | — |
| 216 | M2b.4a review | `WITH_WORD` and "10 km east" must be tightened | M3 | with row 193 | — |
| 217 | M2b.4a review | Keyboard reach of the pins (F11) | M3 | the user left it for later (2026-11-16); M3.1's search reaches every landmark by keyboard | — |
| 218 | M2b.4a review | A far-side feature can land on the night side | drop | real lighting | — |
| 219 | M2b.4a GPU | Pins and names on a real GPU | done | H1 Task 8 (note) | — |
| 220 | M2b.4a T12 | The feature list stays open beside the card on desktop | M2c | the user: "we will hande the UI clutter at a later point" | — |
| 221 | M2b.4a T12 | Tab does not reach the pins from the Surface tab | M3 | with row 217 | — |
| 222 | M2b.4a T12 | The feature light is not labelled illustrative | done | `ExploreOverlay.test.tsx:143` ("labels the feature light as illustrative") | — |
| 223 | M2b.4a T12 | `quoteSizeKm` reads only km | drop | a size in another unit is not shown; nothing wrong is shown | — |
| 224 | M2b.4a T12 | "record not found" without a reason; LINZ scope test; `parseCsv` tests | drop | the build fails on a bad record either way | — |
| 225 | M2b.4a T12 | GEOnet unreachable; no Great Barrier Reef record | drop | outside the project | — |
| 226 | M2b.4a T12 | The whole LINZ gazetteer is fetched for two records | drop | cached; parsed once | — |
| 227 | M2b.4a T12 | Record names are the databases' own; NOAA "Unknown" fails by design | drop | by design | — |
| 228 | M2b.4a T12 | The national-scope check reads the record's territory field | drop | by design | — |
| 229 | M2b.4a T12 | Whakaari measures as water; spare guards | drop | recorded; spares not needed | — |
| 230 | M2b.4a T13 | `npm run data` failed on the network | done | fixed 2026-11-19 (note) | — |
| 231 | M2b.4a T13 | The pipeline's fetches had no timeout | done | `FETCH_TIMEOUT_MS` (`fetchCached.ts:26`) | — |
| 232 | M2b.4a T13 | Australian precision varies; Western Australian names in capitals | drop | shown as the database states | — |
| 233 | M2b.4a T13 | Australian candidates with a record but no sentence | drop | no official sentence found | — |
| 234 | M2b.4b | The Fields framing | done | 2026-11-20 fix wave (note) | — |
| 235 | M2b.4b review | The Explore `ready` gate needs interior layers | M3 | a moon with a field and no layers (Ganymede) would hit it | — |
| 236 | M2b.4b review | Exact quotes that read oddly; Jupiter's tilt does not say west | M3 | needs new source research; M3's design step checks sources | — |
| 237 | M2b.4b T2 | `buildDetails.test.ts` "only when"; the 5-word case; the `fields.json` alias | drop | test gaps in a passing path; `DEGREE_UNIT` was fixed | — |
| 238 | M2b.4b data | No magnetopause distance for four planets; no auroral latitude for the giants | drop | no official sentence; stated on screen | — |
| 239 | M2b.4b T3 | `sectionVisible` repeats a literal view union | drop | `core` must not import the state's type; `featureTurnPlan` now uses `ExploreView` | — |
| 240 | M2b.4b T3 | `hotkeys.ts` and `hotkeys.test.ts` are not UTF-8 | fix now | `hotkeys.ts` is now UTF-8 with LF; `hotkeys.test.ts` is still ISO-8859 (row 104); program item 2 | T3 |
| 241 | M2b.4b T4 | Fields transition tests are regression guards; `rings.ts` imports across folders; import order | drop | small | — |
| 242 | M2b.4b T4 | `explore.test.ts` hardcodes Jupiter's 98.04 | done | final fix wave (note) | — |
| 243 | M2b.4b T5 | `matchMedia` every frame in `FieldsModel.tsx` | done | H1 Task 6 (note) | — |
| 244 | M2b.4b T5 | Particles built when empty; defaulted uniforms; `uNose`; dead `tailStretch`; GLSL by CPU replay | drop | no run-time cost; the compiler drops dead code | — |
| 245 | M2b.4b T6 | Radii noun from the body id; card reset store test; CSS placement | drop | small | — |
| 246 | M2b.4b T6 | Fields with details missing shows nothing | done | final fix wave (note) | — |
| 247 | M2b.4b T7 | The reversal fallback passes when the view never closes | done | final fix wave (note) | — |
| 248 | M2b.4b T7 | The error-listener boilerplate is copied in `golden.spec.ts`; `aurora` is always true there | fix now | cheap test hygiene | T11 |
| 249 | M2b.4b T7 | `fields.spec.ts:109` couples to Task 4's focus | drop | it tests the intended focus | — |
| 250 | M2b.4b T7 | The interior mid-transition test has the same slow-frame risk | fix now | with row 175 | T11 |
| 251 | M2b.4b re-review | Leaving Fields within 0.8 s lets the side-on turn finish on Surface | fix now | still so (`CameraSystem.tsx:234`: the turn is kept); program item 2 | T5 |
| 252 | M2b.4b GPU | The Fields view on a real GPU | done | H1 Task 8 (note) | — |
| 253 | M2b.5 | Cloud shadows | M2c | with row 47 | — |
| 254 | M2b.5 T1 | A name ending in "." would render ". ." | fix now | still possible (`chapterModel.ts:98`); fixed with M11 | T3 |
| 255 | M2b.5 T1 | Untested model branches; digit-free data rule; a `beatDurationS` assertion | M3 | M3.2 makes chapters work for each moon; the all-files test then reaches them | — |
| 256 | M2b.5 T2 | `start` and `open` outside Explore leave a session | drop | all three callers run inside Explore on that body | — |
| 257 | M2b.5 T2 | `goTo` and `finish` have no `bodyId` guard; no test of "Explore on another body" or that `enter` resets missions | fix now | still so (`chapterStore.ts:46-47`) | T3 |
| 258 | M2b.5 T3 | Timeline `endDate` clamps untested; the axis is `aria-hidden`; a test closes through the store | drop | the axis is decorative; small | — |
| 259 | M2b.5 T4 | The chapters list captured when armed; missing player tests; the interrupt test uses `Event` | drop | details load once; small | — |
| 260 | M2b.5 T5 | Bar import cycle; positive assertion | done | M2b.5 final wave (note) | — |
| 261 | M2b.5 T5 | A test uses a class selector; a redundant `!playing` | drop | small | — |
| 262 | M2b.5 T6 | Untested: Esc with missions open, C during a Tour, a typing target; import order and encoding | fix now | cheap; T3 edits these keys and tests (Esc with missions open is already covered, `hotkeys.test.ts:251`) | T3 |
| 263 | M2b.5 T6 | Ctrl, Meta and Alt chords pause | drop | the spec's "any key" | — |
| 264 | M2b.5 T7 | A NaN `deltaS` gives a NaN drift | fix now | still so (`explore.ts:236`: `Math.max(NaN, 0)` is NaN) | T5 |
| 265 | M2b.5 T7 | No integration test of the drift wiring | drop | the unit tests and the chapters e2e cover it | — |
| 266 | M2b.5 T7 | The framing leaves no room for the chapter bar | fix now | still so (`CameraSystem.tsx:269`: the inset is Fields only); program item 4 | T6 |
| 267 | M2b.5 T8 | Held-timer patch copied; the Earth Fields caption | done | M2b.5 final wave (note) | — |
| 268 | M2b.5 T8 | A `waitForTimeout(300)` in the Esc loop; fixed drag fractions | drop | no failure traced to them | — |
| 269 | M2b.5 review | M5: focus is lost when the bar or a card unmounts | fix now | still so (`ExploreOverlay.tsx:309` covers the card and Retry, not the bar swap); program item 2 | T3 |
| 270 | M2b.5 review | M6: Tab and Shift+Tab pause the chapters | fix now | still so (`hotkeys.ts:58`); program item 2 | T3 |
| 271 | M2b.5 review | M9: under reduced motion the progress line jumps to full | fix now | still so (`explore.css:536`); program item 2 | T3 |
| 272 | M2b.5 review | M11: overview captions end with a trailing space | fix now | still so (`narrative.ts:39` ends with `'. '`); program item 2 | T3 |
| 273 | M2b.5 GPU | The chapter look on a real GPU | done | H1 Task 8 (note); the open look is row 277 | — |
| 274 | H1 look | Jupiter Half-section: two deep blues | M2c | look work; Step 5 reuses the cutaways | — |
| 275 | H1 look | Depth ruler: "0 km" sits on the top tick | M2c | with row 181 | — |
| 276 | H1 look | Earth Fields: a thin aurora, faint frozen particles | M2c | look work | — |
| 277 | H1 look | Venus Missions beat: the bar over bright Venus is unchecked | M2c | needs a beat with Venus in full view | — |
| 278 | H1 re-review | A probe that fails right after a reset is not recorded as reversed | drop | one extra probe cycle after a body change; Auto backs off within 5 s | — |
| 279 | H1 re-review | No test of a timer restore after dispose | fix now | cheap; T7 edits the timer tests | T7 |
| 280 | H1 T1 | `removeEffects` silently ignores an unknown effect name | done | it throws (`perfViews.ts:94-95`) | — |
| 281 | H1 T1 | Chapters Auto test presses C after 500 ms; `VIEW` duplicates the earth URL; `perf.json` maps typed `Record<string>` | fix now | still so (`perf.spec.ts:7`, `:170`); cheap | T7 |
| 282 | H1 T1 | One unit-test failure in an early full run | drop | did not recur | — |
| 283 | H1 T2 | Pass wrappers keep `t` and the frame index; a throwing pass leaves a query open | done | the fix wave: wrappers read the live timer; `abandon()` each frame (`FrameCostProbe.tsx:74`) | — |
| 284 | H1 T2 | `entries.shift()` and `find` on 1,200 entries every frame | fix now | still so (`frameCost.ts:51`); program item 7 (ring buffer) | T7 |
| 285 | H1 T2 | The median logic is copied from `frameStats`; no tests for `dispose` with an open query or `nextFrame` across frames | fix now | cheap | T7 |
| 286 | H1 T2 | A disjoint event after the single flag read | drop | microseconds; the next collect catches it | — |
| 287 | H1 T3 | No RED run; the `WeakSet` placement; the ghosts uniform at Medium | done | moved in Task 6; covered by the Medium e2e (note) | — |
| 288 | H1 T4 | Streaks are still built by `useMemo` when unmounted | fix now | still so (`EffectsStack.tsx:107`): Medium and Low build a streak effect they never mount | T9 |
| 289 | H1 moved | The timer-off backlog at High | fix now | cause shown in §3.2; program item 5 | T8 |
| 290 | H1 moved | The Sun-in-view cost at Medium | fix now | §3.1: the flare is 24 ms; program item 6 | T10 |
| 291 | H1 review (M2) | The frame query covers more than the composer; reset the log before each window | fix now | still so (`FrameCostProbe.tsx:104`, `perf.spec.ts:47`); program item 7 | T7 |
| 292 | H1 review (M10) | Decide the Medium flare ghosts with item 6 | fix now | §5.10 decides; program item 7 | T10 |
| 293 | H1 T4 | The leak loop never visits Medium with effects on | fix now | still so (`quality.spec.ts:155`: Medium only with effects off); program item 7 | T7 |
| 294 | H1 T5 | Spec §12 wording fixes | done | H1 Task 9 (note) | — |
| 295 | H1 T8 | The Fields leave-while-opening e2e flake (`fields.spec.ts:175`) | fix now | failed twice under 3 workers in H1; program item 8 | T11 |
| 296 | H1 T6 | `reducedMotion` has no `addListener` fallback; the fake ignores the event type; reset keeps the old listener | fix now | still so (`reducedMotion.ts`) | T4 |
| 297 | H1 T6 | The shared median scratch array deserves a comment | fix now | cheap; T7 is in that file's area | T7 |
| 298 | H1 T6 | `FactsDrawer` and `MissionTimeline` still call `matchMedia` directly | fix now | cheap; one helper | T4 |
| 299 | H1 T7 | Boundary tests and the `downAboveMs` comment | done | the fix wave; `autoQuality.ts:7` | — |
| 300 | H1 T7 | The jitter test at odd counts; stale GPU after a step; the permanent block; the gate's `runStart`; progress stuck at 0.5 | drop | Auto is pinned by more than 40 traces, the boundary tests and the perf Auto tests; `reset()` answers the permanent block | — |
| 301 | H1 T7-8 | One 45 s `explore-fields` run stayed at High | drop | did not recur in three later runs; the perf test logs Auto's reading if it does | — |

## 5. The fixes, by area
One plan task per area, plus the named program items, then a verification task and the docs. Exact files, names and tests are in the plan. (Revised 2026-11-28 after the plan check: Task 1, the camera task and the render task were split; the state items joined the chapters and interface tasks; the final runs became their own task.)

### 5.1 The fetch layer (Task 1)
- **A cache copy is used only if it came from the same URL.** `fetchCached` and `fetchBinaryCached` compare `meta.url` with the URL asked for. Online, a different URL fetches again. Offline, and as the fallback after a failed fetch, a different URL is an error that names both URLs. This also closes the Horizons cache-name risk (row 151), because the step size is in the URL.
- `fetchBinaryCached` also: makes the cache file's own folder; checks Content-Length only when there is no Content-Encoding (or it is `identity`); cancels the body on a non-OK status. It gets HTTP-error tests.
- `verifySources` gets a pure `checkHead` (status, and size within 25 % of `approxBytes`) and a 30 s timeout per request.
- `npm run data:offline` must stay clean: if the URL check finds a cached file from another URL, that is a stale cache and the task reports it.

### 5.2 Parser and build checks (Task 2)
- `calibrateMask` throws on an empty list. Tests for `rollColumns` with a 0 shift, for `committedBytes` and the budget gate, and that `bodies.json` has no `sky`.
- `parseMagnetosphere` throws when a labelled line (tilt, longitude, offset, surface field, pole) is on the sheet but does not parse. A label that is not on the sheet stays null, as today. Uranus' values are asserted.
- `verifyInteriors` rejects a range with min over max. `buildDetails` warns when the mean radius does not parse. `run.ts` removes details files for bodies it no longer builds.
- Docs: the README's example error, its blank line and stale sentence; the import order in `landmarks.test.ts`.

### 5.3 Chapters: keys, focus, progress, captions and the store (Task 3)
- `hotkeys.test.ts` becomes UTF-8 (the one `0xA7` byte), with its imports at the top. `hotkeys.ts` is already UTF-8.
- **M6:** Tab and Shift+Tab on a chapter control (`[data-chapter-control]`) do not pause. Tab elsewhere still pauses (the spec's "any key").
- **M9:** under reduced motion the progress line moves in four steps over the beat (`steps(4, end)`), not at once.
- **M11:** a caption never ends with a space, and never shows ". ." (a `closeSentence` helper in the chapter model).
- **M5:** on a phone, when a pause hides the bar and shows a card, focus goes to the card; when play hides the card and shows the bar, focus goes to the bar's Play button. Only when focus was lost (on `body`).
- `goTo` and `finish` do nothing without a chapter session.
- Tests for C during a Tour and for a typing target.

### 5.4 Interface accessibility, text and the details store (Task 4)
- **Exhibit** uses `aria-disabled="true"`: it stays focusable, its title reaches keyboard and touch users through `aria-describedby`, and a click does nothing. M2c.2 makes it live.
- **Facts & sources** shows `<kbd>(F)</kbd>` and has `aria-keyshortcuts="F"`, like Explore.
- **The drawer** moves focus to its heading when it opens and back to the control that opened it when it closes. Its highlight timer is cleared on unmount.
- **"Show more"** has a 24 px minimum target. On phones the footer and sky credit are 12 px.
- **Rounding:** the light time and the day length round to their shown precision before they choose a unit (59.96 s reads "1.0 min", 9.96 min "10 min", 119.6 min "2.0 h", 47.96 h "2 days"); `formatDuration` says "1 hour".
- **The night lights** get the note "Night-light tint is illustrative." on Earth.
- **The details store** names the body in every error, says when the file is not JSON, and gives up after 20 s with "Loading details for <id> timed out." (its own `AbortController` and timer, so the timeout is testable).
- The reduced-motion helper falls back to `addListener` and removes its listener on reset. `FactsDrawer` and `MissionTimeline` use it.

### 5.5 Camera fixes (Task 5)
- **The Fields turn stops when the view is no longer Fields** (row 251).
- **A NaN delta gives no drift.**
- **Tour:** under reduced motion the dwell does not rotate. Leaving mid-flight pivots on the stop the camera is nearer to: the one it left in the first half of the flight, the one it flies to in the second.

### 5.6 The chapter bar's room (Task 6, program item 4)
- While chapters play, the bar publishes the share of the screen height it covers (`chapterInsetBottom` in the Explore store, at most 0.45). In every Explore view the camera then fits the drawn model in the free area above the bar and centres it there, with the same inset mechanism Fields uses for the phone sheet. Fields keeps the larger of the two insets. Reduced motion cuts to the new framing.
- `exploreFitScale` takes the inset the way `fieldsFitScale` does: the needed half-height is divided by `1 - inset` inside its `max(1, …)`.
- Checked at 1280x720 and at 390x844: the body's lit bottom edge sits above the bar.

### 5.7 Measurement refinements (Task 7, program item 7)
- **The frame's GPU query covers the composer only:** it begins in a `useFrame` at priority 0.9 and ends at 1.1, around the composer's priority 1. The CPU span stays as it is. T2 (H1) is then read on this time.
- **The log is reset before each perf window,** so page-load frames do not enter the medians.
- **A preallocated ring buffer** for the frame-cost log (fixed arrays indexed by frame modulo capacity), with the same interface.
- One median helper (`medianOf` in `frameStats.ts`) for the log's per-pass medians.
- **The leak loop visits Medium with effects on** (E is pressed only when the wanted state differs from the one `data-fx` shows).
- Perf hygiene: the chapters Auto test waits 1,500 ms before C, as `openView` does; `VIEW` is the `earth` entry of `PERF_VIEWS`; the JSON maps are typed by `PerfViewId`.
- Timer tests: `dispose` with an open query, `nextFrame` across several frames, a restore after dispose.
- Auto reads the new, slightly lower GPU time, so Task 7 also runs the Auto perf tests. Its Medium `sun` and `overview` numbers are the "before" of Task 10.

### 5.8 Frames in flight without the GPU timer (Task 8, program item 5)
- **Who knows the timer is missing.** A tiny store, `timerAvailability` (`'unknown' | 'present' | 'missing'`), starts at `'unknown'`. `FrameCostProbe` sets it once it has tried to make the timer, sets it again on a context restore, and resets it to `'unknown'` on unmount. `EffectsStack` subscribes to it (`useSyncExternalStore`), so the order of the two components' effects does not matter: the pacer is installed when the value becomes `'missing'`, and removed when it leaves `'missing'` or the composer is rebuilt. While it is `'unknown'` nothing is paced (at most the first frames). *(revised after the plan check, B1)*
- **A fence cap:** after each composer render a `gl.fenceSync` is pushed. Before the next render, if more than `maxInFlight` fences are unsignalled (read with `getSyncParameter`, never blocking), that frame's composer render is skipped, and the canvas keeps the last image.
- **The timer-off case is made in the test, not in the app:** a Playwright init script makes `getExtension('EXT_disjoint_timer_query_webgl2')` return null on every WebGL2 context, as in a browser without it (the §3.2 method). No dev flag goes into `src/`. *(revised after the plan check, B1)*
- Task 8 measures `maxInFlight` 1 and 2, `gl.finish` and the 1x1 `readPixels` with the timer off. It keeps the fence with the most frames and no frame over 250 ms; `gl.finish` or `readPixels` only if no fence setting meets that. *(my call)*
- A new perf test, `frame time <view> at <quality>, timer off`, makes this case part of `npm run perf`. **S1:** no frame over 250 ms in the Explore and chapters windows at High and Medium with the timer off.

### 5.9 Render hygiene (Task 9)
- `sunVisibleFraction` clamps its `acos` arguments and returns a value in [0, 1].
- The streak effect is built only for a level that mounts it.
- The Canvas pixel ratio follows the device pixel ratio when it changes (a window moved to another screen), through a `matchMedia('(resolution: <dpr>dppx)')` listener.

### 5.10 The Sun in view at Medium (Task 10, program items 6 and 7)
- **Medium draws the lens flare into a small buffer** and adds it in the merged pass: `LowResFlareEffect` renders the library flare's shader into a render target at `flareResolutionScale` of the screen, with the same uniforms (so `useSunFx` drives it unchanged), and skips that render while the flare is hidden (opacity 1). Its blend function and fragment never change with the opacity, so the Sun coming into view recompiles nothing. High keeps today's full-resolution flare (its look and the goldens do not change). Low has no flare, as today.
- Task 10 measures `flareResolutionScale` 0.5 and 0.25 at Medium in `sun` and `overview`, against Task 7's reading as the "before". It keeps the larger scale that meets S2 and S3, and the look is checked with the screenshot loop against the full-resolution flare at Medium.
- **S2:** Medium GPU median at most 16 ms in `sun` and `overview` (frame query, composer only), frame median 16.7 ms. **S3:** Auto settles at Medium in `overview` and `sun` (no probe, or the one designed probe). If S2 cannot be met at 0.25, §10 records the numbers and H1's T3 (30 ms) becomes the bar.
- **The ghosts (program item 7, row 292):** Medium keeps them. At a quarter of the pixels they cost a quarter of the 2 ms. The `flareGhosts` preset field and its per-frame setter go, because no level turns them off. *(my call)*

### 5.11 Tests: the Fields leave flake and test hygiene (Task 11, program item 8)
- **Diagnosis first:** the test records each animation frame's time and the Explore progress. If a frame before the close holds a stall longer than the close (the first Fields frame's shader compiles), the cause is the transition's frame delta, as H1 suspected.
- **The fix, if that is the cause:** `stepTransition` caps its delta at 0.1 s a frame (`MAX_STEP_SECONDS`). A stall then slows a transition instead of ending it in one frame. A user on a slow machine sees the same thing the test sees, so the fix is in the code, not the test. *(my call)* The Explore leave-while-opening tests (rows 175, 187, 250) share the cause.
- If the cause is something else, Task 11 fixes that and says so in §10.
- Hygiene: the `golden.spec.ts` console-error helper is shared and its dead `aurora` branch goes; tests for `radarShown`, the cloud-drift note's absence, the Auto median step-down between 3 s and 5 s and a long run across the end of the cooldown; `longWithinWindowMs` is renamed `longRunTotalMs`.

### 5.12 Verification (Task 12)
- **The focused set passes in one run:** `quality`, `golden`, `layout`, `explore`, `fields`, `chapters`, `interface` and `features` with `--workers=3`.
- **The full `npm run perf`** gives the final numbers for S1 to S4 (and records `explore-fields`' Auto reading, row 301).

## 6. Targets
| # | Target | Today |
|---|---|---|
| S1 | Timer off, at High and Medium: no frame over 250 ms in the 6 s window of each Explore view and chapters | 4 frames over 250 ms, up to 3.6 s (§3.2) |
| S2 | Medium, Sun in view (`sun`, `overview`): GPU median at most 16 ms, frame median 16.7 ms | 38.3 and 36.9 ms GPU (§3.1) |
| S3 | Auto settles at Medium in `overview` and `sun` | Low in both |
| S4 | No view settles lower than after H1 (program Review Focus 1); High within 1 ms GPU | H1 final numbers |
| S5 | The Fields leave test passes 20 of 20 under `--workers=3 --repeat-each=20` | failed 2 times in H1 under load |
| S6 | Every golden guard passes at its threshold | passing |

## 7. Testing
- **Unit:** every "fix now" row gets a test that fails before its fix (the plan names each).
- **End-to-end:** `quality.spec.ts` (the leak loop with Medium), `chapters.spec.ts` (Tab, the stepped line), `layout.spec.ts` (the phone footer, Show more), `explore.spec.ts` and `fields.spec.ts` (the transitions, the Fields turn), `interface.spec.ts` (Exhibit, the drawer focus), and the goldens.
- **Perf (local, real GPU):** `npm run perf` once at the end, plus the targeted runs Tasks 6 to 8 name.

## 8. Out of scope
Everything labelled M2c, M3 or drop in §4. Any new data or source. The deploy (M7).

## 9. My calls, for the user to check
1. **The labels in §4.** 69 fix now, 48 done, 29 to M2c, 49 to M3, 106 dropped. The startup texture cost (row 12) goes to Step 8 (M3.2), where the maps multiply. The drops are mostly small test gaps, content choices and items by design.
2. **Look items go to M2c,** even when they are Realistic, because M2c is the look work and Step 5 reuses the cutaways, labels and ruler.
3. **Data-check and parser hardening goes to M3** (dates, ranges, Gazetteer, TIFF, satellite elements), because M3 adds the data that needs it. Only the checks that guard today's values are fixed now (rows 110, 127, 134, 136, 151).
4. **The timer-off pacing is a non-blocking fence cap,** chosen over `gl.finish` or `readPixels` unless the numbers say otherwise.
5. **Medium's flare is drawn at a lower resolution,** not removed or simplified. High keeps the full flare.
6. **Medium keeps the flare ghosts,** and the `flareGhosts` field goes.
7. **The Fields flake is fixed in the transition code** (a 0.1 s cap per frame), if the diagnosis confirms the stall.
8. **The chapter bar's room applies in every Explore view while chapters play,** not only on phones.
9. **The frame GPU time is read over the composer only,** not redefined as the pass sum.
10. **Timer availability is a three-state store** that the composer subscribes to, and the timer-off case is made by a test init script, not an app flag (after the plan check).

## 10. Amended while building

- The chapter bar reserves space while a chapter session is visible, including a paused desktop session. A hidden phone bar releases its space. The Fields sheet and chapter bar ease separately so opening Fields keeps the space for the chapter controls. The four chapter views in `Assets/h2/` show the new framing.
- On the Intel UHD the composer query and the sum of individual pass medians still differ by about 0.9 to 1.9 ms at Medium. They are separate measurements. The table in [[2026-11-28-session-h2-carry-over]] keeps both readings.

- The first stall need only exceed the **remaining** duration of an interrupted transition. Saturn closed in one 717 ms frame in the diagnostic. The 100 ms cap passed 20 Fields and 30 Explore repeat cases.
- The quarter-resolution flare met S2 in the targeted run. At Medium the overview measured 13.65 ms GPU and the Sun measured 15.53 ms GPU, both with a 16.7 ms frame median. Only the overview met S3 in that run. The before and after images are in `Assets/h2/`.
- All 301 triage rows keep their original IDs. The implementation counts are 117 done, 29 M2c, 49 M3 and 106 dropped. The hardware acceptance results are recorded separately in [[2026-11-28-session-h2-carry-over]].
- A failed cache refresh could leave content paired with a previous source URL when the byte count matched. Text and binary refreshes stage the new content and metadata before publishing. The interrupted-refresh regression and offline comparison are recorded in [[2026-11-28-session-h2-carry-over]].
- The first Intel UHD run still had the Sun at Low. Keeping the stationary Medium flare texture for up to 0.1 s brought both Sun-in-view medians below 16 ms GPU. All eight Auto views then settled at Medium. S1, S2, S3, S5 and S6 passed. S4’s quality ranking passed. Seven High GPU medians exceeded the H1 tolerance of 1 ms, with the largest difference at 3.99 ms in Explore Exploded. See [[2026-11-28-session-h2-carry-over]].

- The timer-off test times actual scene submissions and includes both six-second window boundaries. The largest gap was 85.5 ms. The pacer carries skipped animation time to the next submitted frame. Text and binary downloads publish immutable generations through one atomic metadata pointer. Readers can keep using an earlier body after a concurrent publication.
