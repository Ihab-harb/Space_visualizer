---
title: Carry-over decisions from M2a.1 through H1
date: 2026-10-05
updated: 2026-12-15
tags: [plan, backlog, hardening]
---

# Carry-over decisions from M2a.1 through H1

[[Home]] · [[2026-11-28-h2-carry-over-design]] · [[2026-11-28-session-h2-carry-over]]

Each row keeps its original number from the H2 design. The evidence column records the local commit for work completed in H2. The original review notes are [preserved in Git history](https://github.com/Ihab-harb/Space_visualizer/blob/062147de352780df6d50d6f2c28b3c432bd3eb19/Space_visualizer/Plans/2026-10-05-m2a1-carry-over.md).

## Open for later

- **M2c** covers Exhibit appearance, labels and staging. Rows 10, 13, 47, 48, 54, 61, 162, 168, 169, 171, 174, 178, 180, 181, 182, 184, 185, 186, 210, 211, 220, 253, 274, 275, 276, 277.
- **M3** starts with Earth’s hidden overview label (90) and startup texture cost in Step 8 (12). Rows 90, 12, 9, 21, 22, 23, 24, 31, 38, 42, 43, 87, 88, 89, 112, 118, 119, 120, 121, 122, 123, 124, 125, 126, 128, 131, 145, 147, 150, 153, 154, 155, 156, 157, 158, 159, 160, 161, 163, 167, 191, 192, 193, 216, 217, 221, 235, 236, 255.
- **M3.1 closed** rows 38, 87, 88, 89, 90, 217 and 221 on 2026-12-11. Row 157 stays open for M3.2 Task 10. [[2026-12-11-session-m3-1]]
- **M3.2 Task 6 closed** row 159 on 2026-12-11. Row 236 stays open: no official sentence was found.
- **M3.2 Task 3 closed** row 154: Earth's centre check is a 3-D distance. [[2026-12-11-session-m3-2]]

| Label | Items |
|---|---:|
| fix now | 0 |
| done | 120 |
| M2c | 26 |
| M3 | 49 |
| drop | 106 |
| **Total** | **301** |

## M2a.1

| # | Source | Item | Label | Evidence or reason |
|---:|---|---|---|---|
| 1 | M2a.1 must-do | Tier changes flicker or blank | done | M2a.2 (note) |
| 2 | M2a.1 must-do | Texture cache reference leak on tier change | done | M2a.2 (note) |
| 3 | M2a.1 must-do | HD tiers on static hosts | done | M2a.2, build-time virtual module (note) |
| 4 | M2a.1 effects | Tone mapping | done | M2a.2, AgX, [[0007-tone-mapping-and-exposure]] |
| 5 | M2a.1 effects | Label occlusion and clutter | done | M2a.3 Task 8 (note) |
| 6 | M2a.1 effects | Phone layout (drawer covers the body) | done | M2a.3 Tasks 6 and 11 (note) |
| 7 | M2a.1 effects | Golden views (stars, Sun effects, Saturn date) | done | M2a.2 (note) |
| 8 | M2a.1 look | Cinematic fill, unlit ring face, Sun-limb ring, ocean glint, cloud-shadow offset | done | M2a.2 Task 9 (note) |
| 9 | M2a.1 look | Ring opacity has no slant correction (1 − e^(−τ/μ)) | M3.2 closed | View slant corrects opacity per texel with a 0.05 lower limit on μ. `a71e7cd` |
| 10 | M2a.1 look | Atmosphere over-brightens at grazing heights (pale day-limb line on Mars) | M2c | a look-tuning pass with the screenshot loop |
| 11 | M2a.1 look | Black Marble lights get a warm tint with no "illustrative" label | done | H2 Task 4, `1bc0f5b`, `0901c5b`. |
| 12 | M2a.1 effects | Startup cost (2k textures at start, about 200 MB) | M3.2 closed | Maps load on selection, Explore or a drawn radius of 4 px. Startup median rose 75.4 ms for eleven moons. KTX2 stays deferred ([[0006-webp-tiers-ktx2-deferred]]). `b5431c5` |
| 13 | M2a.1 spec | Sun: illustrative sunspot patches | M2c | illustrative look work; M2c.1 builds the Sun's palette |
| 14 | M2a.1 spec | Pipeline: download checksums | drop | the sources publish no checksums to compare with; size checks and the placement guards catch a bad file |
| 15 | M2a.1 pipeline | `fetchBinary`: `meta.url` not compared on a cache hit | done | H2 Task 1, `9534dc9`, `720377b`. |
| 16 | M2a.1 pipeline | `fetchBinary`: Content-Length check with content-encoding can fail falsely | done | H2 Task 1, `9534dc9`. |
| 17 | M2a.1 pipeline | `fetchBinary`: cache names with subfolders are not created | done | H2 Task 1, `9534dc9`. |
| 18 | M2a.1 pipeline | `fetchBinary`: response body not cancelled on a non-OK status | done | H2 Task 1, `9534dc9`. |
| 19 | M2a.1 pipeline | `fetchBinary`: no HTTP-error tests | done | H2 Task 1, `9534dc9`. |
| 20 | M2a.1 pipeline | `verifySources`: no HEAD timeout, no `approxBytes` compare | done | H2 Task 1, `9534dc9`. |
| 21 | M2a.1 pipeline | TIFF reader: IFD read results unchecked | M3.2 closed | Check TIFF directory reads, including truncation. `efb8f23` |
| 22 | M2a.1 pipeline | TIFF reader: only the first SampleFormat value is read | M3.2 closed | Read every sample format, including out-of-line entries. `efb8f23` |
| 23 | M2a.1 pipeline | TIFF reader: thin edge-case tests (big-endian, multi-row strips) | M3.2 closed | Added big-endian and multi-row strip tests. `efb8f23` |
| 24 | M2a.1 pipeline | No per-product orientation or aspect checks (Black Marble, Viking, OPAL, clouds); `fit: 'fill'` | M3.2 partial | M3.2 checks the ten moon maps and their coordinates. Keep the separate legacy product audit open. `efb8f23` |
| 25 | M2a.1 pipeline tests | `derive` edge cases: `calibrateMask` with empty lists, `rollColumns` with a 0 shift | done | H2 Task 2, `0096dfd`, `432442c`. |
| 26 | M2a.1 pipeline tests | A synthetic EXR test for the star-map decoder | drop | the star map is a committed one-off; the sky guard (row 38) checks the result |
| 27 | M2a.1 pipeline tests | Schema rejection tests | drop | `schema.test.ts` (catalogue and details) covers rejections; the all-files tests parse every output |
| 28 | M2a.1 pipeline tests | A test that `sky` is absent from `bodies.json` | done | H2 Task 2, `0096dfd`, `432442c`. |
| 29 | M2a.1 pipeline tests | Unit tests for `committedBytes` and the budget gate | done | H2 Task 2, `0096dfd`, `432442c`. |
| 30 | M2a.1 runtime | Uniforms mutated in the render body (Rocky, Sky) | drop | an idempotent write of the current texture; safe under StrictMode; no bug in eight sections |
| 31 | M2a.1 runtime | `pickOccluders` allocates per frame and ranks by distance | M3.2 closed | A reusable buffer ranks known sunward bodies by angular size. `a71e7cd` |
| 32 | M2a.1 runtime | The `FRAG_HEADER` contract is undocumented | done | M2c.2 documents all three vertex varyings and log-depth chunks in `chunks.ts`. `fd7fcc4`. |
| 33 | M2a.1 runtime | Earth has no fallback colour before its 1k tier loads; `uReady` is dead code | done | M2c.2 uses the catalogue colour while the Earth day map loads, removes `uReady`, and uses the ellipsoid normal until the relief texture is ready. `f86f71f`, `bd75db4`. |
| 34 | M2a.1 runtime | Camera override: `azSun` falls back to `[0,0,0]` if a body position is missing | drop | only with a missing position; every catalogue body has one |
| 35 | M2a.1 runtime | `TextureReadiness` can report ready before loads start | drop | the 300 ms debounce covers it; no failure traced to it |
| 36 | M2a.1 runtime | Golden specs swallow the readiness timeout | done | `golden.spec.ts:63` waits with no catch ("a golden fails if textures never load") |
| 37 | M2a.1 runtime | The TS `sunVisibleFraction` is not clamped near contact | done | H2 Task 9, `a48ebb5`. |
| 38 | M2a.1 runtime tests | No permanent e2e sky-orientation guard | M3.1 closed | `e2e/m3-views.spec.ts` From-body sky check (64c09f5). See [[2026-12-11-session-m3-1]]. |
| 39 | M2a.1 runtime tests | No GLSL/TS ring-shadow parity test | drop | needs a GPU read-back harness the project lacks; the ring goldens cover it |
| 40 | M2a.1 runtime tests | No test for Saturn rings in the Imagery section | done | `imagery.test.ts:53` |
| 41 | M2a.1 runtime tests | No negative test for the cloud-drift note | done | H2 Task 11, `5ee5440`. |
| 42 | M2a.1 runtime | Gas-giant limb haze ignores eclipses and ring shadows | M3.2 closed | Both shadows attenuate giant haze and diffuse light. `a71e7cd` |
| 43 | M2a.1 runtime | Uranus's sub-texel rings alias into dots | M3.2 closed | Pixel coverage and linear profile sampling preserve a faint continuous arc. `a71e7cd` |
| 44 | M2a.1 runtime docs | `pipeline.md` says 13.1 MB committed | done | `pipeline.md:34` now says 14.1 MB |

## M2a.3

| # | Source | Item | Label | Evidence or reason |
|---:|---|---|---|---|
| 45 | M2a.3 must-do | Auto drops to Low on start-up hitches | done | M2a.3 Task 1 (note) |
| 46 | M2a.3 must-do | God rays are not masked by bodies | done | M2a.3 Task 2 (note) |

## M2a.2

| # | Source | Item | Label | Evidence or reason |
|---:|---|---|---|---|
| 47 | M2a.2 | Cloud shadows do not read over the ocean | M2c | a model change to the in-scatter; look work (also row 253) |
| 48 | M2a.2 | Grazing-limb hatched patch | M2c | look work with the screenshot loop |
| 49 | M2a.2 | GodRays `autoClear` warning | done | M2a.3 Task 2 (note) |
| 50 | M2a.2 | Composer remount workaround (root cause in the library) | drop | the leak test passes and H1's presets rebuild cleanly; a library hunt costs more than a rare hitch on a quality change |
| 51 | M2a.2 | Performance on integrated GPUs | done | H1 (note); its two parts are rows 289 and 290 |
| 52 | M2a.2 | Auto quality (rAF headroom, median allocation) | done | H1 Task 7 (note) |
| 53 | M2a.2 | Q and E keys not filtered for modifiers or repeat | done | M2a.2 final review (note) |
| 54 | M2a.2 | Streaks read as a soft glow, not crisp lines | M2c | look work |
| 55 | M2a.2 | God rays not masked by bodies (streaks-and-rays item) | done | M2a.3 Task 2 (note) |
| 56 | M2a.2 tests | `maxExcess` streak test is a string match only | drop | a GPU-free shader test needs a harness; the goldens cover it |
| 57 | M2a.2 tests | Forced-preset e2e checks attributes only; no Medium assembly e2e | done | `quality.spec.ts:70`, `:80`, `:107` assemble the passes |
| 58 | M2a.2 tests | Layout e2e relies on a 500 ms wait | drop | no layout failure traced to it in H1's or M2b.5's full runs |
| 59 | M2a.2 tests | `useSunFx` leaves effect values stale if the Sun is missing | drop | the catalogue always has the Sun |
| 60 | M2a.2 tests | Per-frame allocations in `EffectsStack` and `useSunFx`; the CoC compare every frame | done | H1 Task 6 (note) |
| 61 | M2a.2 tests | Atmosphere intensity 0.45 also dims the effects-off view | M2c | look work |
| 62 | M2a.2 loader | `vite build` with the virtual tier module is not exercised by a test | drop | a deploy concern; M7 deploys and runs the build |
| 63 | M2a.2 loader | The tiers plugin has no watch (restart after `textures:hd`) | drop | a dev restart; documented in `docs/SETUP.md` |
| 64 | M2a.2 loader | `useTieredTexture` unmount cleanup depends on `releaseAll([cache])` | drop | works; the hook tests cover StrictMode |
| 65 | M2a.2 display | The Canvas pixel ratio goes stale when the window moves to another monitor | done | H2 Task 9, `a48ebb5`. |
| 66 | M2a.2 dev | `THREE.Clock` deprecation warning from a dependency | drop | in a dependency |
| 67 | M2a.2 dev | Vite warns that the config imports `./pipeline/vite/localTiers` without an extension | drop | a dev-console line; the fix needs `allowImportingTsExtensions` for one import |

## M2a.3

| # | Source | Item | Label | Evidence or reason |
|---:|---|---|---|---|
| 68 | M2a.3 Venus | Maxwell Montes box check may not catch a mirror | done | M2b.4a placement guards (note) |
| 69 | M2a.3 Venus | No-data (0) pixels lower the mean and render black | drop | the data as published; noted in the source note |
| 70 | M2a.3 Venus | No unit test for the atmosphere hiding or the `uRadar` gating | done | H2 Task 11, `5ee5440`. |
| 71 | M2a.3 Auto | No test that the median step-down fires between 3 s and 5 s, nor for a long run straddling the end of the start-up cooldown | done | H2 Task 11, `5ee5440`. |
| 72 | M2a.3 Auto | `longWithinWindowMs` is a stale name (it is a run total) | done | H2 Task 11, `5ee5440`. |
| 73 | M2a.3 Auto | A garbled sentence in `render.md` ("three loads … two loads") | done | H2 Task 13, `dea828b`. |
| 74 | M2a.3 Auto | The god-ray luminance assertion is glow-dominated | drop | it has held in every run since M2a.3 (76.2 against 77.5) |
| 75 | M2a.3 header | Rounding crosses boundaries ("60.0 s", "120 min") and "1 hours" | done | H2 Task 4, `1bc0f5b`, `0901c5b`. |
| 76 | M2a.3 header | "circles the Sun" for a body with no parent given | drop | correct for every body today; moons have parents (done in M2b.1 for satellites) |
| 77 | M2a.3 header | Tests miss chip `[n]`, Sun and Earth headers, the bodies-in-view projection | drop | the citation model and the goldens cover them |
| 78 | M2a.3 header | The Facts button's visible label lacks "(F)" | done | H2 Task 4, `1bc0f5b`, `0901c5b`. |
| 79 | M2a.3 controls | Realistic is a focusable pressed button with no handler | done | Both Style buttons switch the active style and expose their pressed state. `1cac84a`. |
| 80 | M2a.3 controls | The disabled Exhibit button hides its title from keyboard and touch (use `aria-disabled`) | done | H2 Task 4, `1bc0f5b`, `0901c5b`. |
| 81 | M2a.3 drawer | Focus not moved into the drawer on open or restored on close | done | H2 Task 4, `1bc0f5b`, `0901c5b`. |
| 82 | M2a.3 drawer | A highlight timeout is not cleaned up on unmount | done | H2 Task 4, `1bc0f5b`, `0901c5b`. |
| 83 | M2a.3 bottom bar | The 0-1000 slider is about 91 days per step | drop | a slider is coarse by design; the date field sets exact dates |
| 84 | M2a.3 bottom bar | Tick labels do not line up with the thumb travel | drop | decoration; the date is read in the date field |
| 85 | M2a.3 bottom bar | "Outside 1800-2050" shows twice | drop | the two lines say different things (the slider's range, the accuracy) |
| 86 | M2a.3 bottom bar | Tests miss the outside-range note, the Stop-tour state and the published variable | drop | low-risk display branches |
| 87 | M2a.3 labels | The selected label can stay hidden up to 350 ms | M3.1 closed | selected label pinned and shown at once (3593050). See [[2026-12-11-session-m3-1]]. |
| 88 | M2a.3 labels | Declutter: no viewport clip, no hysteresis, panel-covered labels compete | M3.1 closed | viewport clip, hysteresis and panel cover in `labelLayout.ts` (64c09f5, 3593050). See [[2026-12-11-session-m3-1]]. |
| 89 | M2a.3 labels | The label dot glow uses the text colour | M3.1 closed | dot glow uses the body colour (3593050). See [[2026-12-11-session-m3-1]]. |
| 90 | M2a.3 labels | Earth is hidden in the overview by the Sun's label | M3.1 closed | planets outrank the Sun; Earth shows in the overview (3593050). See [[2026-12-11-session-m3-1]]. |
| 91 | M2a.3 tour | Exiting mid-flight pivots Orbit on the destination while the camera is still far | done | H2 Task 5, `ee860e1`. |
| 92 | M2a.3 tour | A null stop pose ends the tour instead of skipping the stop | drop | a pose is null only with a missing position, never for catalogue bodies |
| 93 | M2a.3 tour | One frame of input is dropped on exit | drop | one frame |
| 94 | M2a.3 tour | Reduced motion keeps the 4° per second dwell rotation | done | H2 Task 5, `ee860e1`. |
| 95 | M2a.3 tour | Per-frame allocation in the tour path | drop | the tour only; CPU is 1 to 1.6 ms a frame (H1 Task 2) |
| 96 | M2a.3 tour | Missing tests: mid-flight exit, start from Follow, reduced motion, a null pose | done | H2 Task 5, `ee860e1`. |
| 97 | M2a.3 tour | Space or Enter on the Tour button | done | M2a.3 final review (note) |
| 98 | M2a.3 phone | Footer, sky credit and tick labels are 10 px; header actions 12 px | done | H2 Task 4, `1bc0f5b`, `0901c5b`. |
| 99 | M2a.3 phone | "Show more" always renders, with a touch target of about 22 px | done | H2 Task 4, `1bc0f5b`, `0901c5b`. |
| 100 | M2a.3 phone | `controlsOpen` stays stale after resizing wider | drop | desktop shows the panel whatever the flag |
| 101 | M2a.3 phone | Layout specs use fixed waits; the "topmost" check uses `elementFromPoint` | drop | no failure traced to them |
| 102 | M2a.3 phone | No unit test for the `--header-bottom` publish or cleanup | drop | the layout e2e covers its effect |
| 103 | M2a.3 housekeeping | All goldens are recopied each section | drop | a process note; copy only the changed ones |
| 104 | M2a.3 housekeeping | The `hotkeys.test.ts` describe title has a mangled section sign | done | H2 Task 3, `b1ee369`. |
| 105 | M2a.3 housekeeping | `useHotkeys` reads the tour state before checking the action | drop | a harmless read |
| 106 | M2a.3 housekeeping | 400 ms waits in the label e2e | drop | no failure traced to them |

## M2b.1

| # | Source | Item | Label | Evidence or reason |
|---:|---|---|---|---|
| 107 | M2b.1 T1 | Test fixtures cite a generic fact-sheet source for Mars' missions | drop | fixtures only |
| 108 | M2b.1 T1 | An unused `_drop` destructure in `schema.test.ts` | drop | the idiom for leaving a key out |
| 109 | M2b.1 T1 | `validDate` relies on `Date.parse` | drop | the schema's `z.iso.date()` is the guard |
| 110 | M2b.1 T2 | Reworded dipole tilt, longitude, offset, field or pole lines silently become `null` | done | H2 Task 2, `0096dfd`, `432442c`. |
| 111 | M2b.1 T2 | A reworded gas line falls into the notes | drop | the notes show the sheet's own text; nothing is lost or invented |
| 112 | M2b.1 T2 | Dipole qualifiers are lost ("~0.1", "(IAU convention)") | M3.2 closed | Preserve the stated text on a dipole value. `35a0226` |
| 113 | M2b.1 T2 | Mercury's column-abundance ranges are dropped | drop | by design |
| 114 | M2b.1 T2 | Uranus' magnetosphere is only asserted as not null | done | H2 Task 2, `0096dfd`, `432442c`. |
| 115 | M2b.1 T2 | `planetSheetUrl(id: string)` is not typed to the planet ids | drop | a wrong id fails the fetch at once |
| 116 | M2b.1 T2 | Superscript conversion covers digits and ± only | drop | covers every sheet today |
| 117 | M2b.1 T3 | Commit `d4c023b` had one failing test | drop | history |
| 118 | M2b.1 T3 | dBASE reader untested for leading spaces, short buffers, the version byte | M3.2 closed | Added dBASE input checks and fixtures. `32a4bb1` |
| 119 | M2b.1 T3 | Two zip tests check only that some error is thrown | M3.2 closed | Assert the specific archive errors. `32a4bb1` |
| 120 | M2b.1 T3 | Gazetteer latitudes and diameters keep float noise | M3.2 closed | Round coordinates and diameters to source precision. `32a4bb1` |
| 121 | M2b.1 T3 | A NaN latitude or longitude is not checked before the schema | M3.2 closed | Reject non-finite feature coordinates. `32a4bb1` |
| 122 | M2b.1 T3 | An `approvedYear` of "0000" becomes 0 | M3.2 closed | Treat year 0000 as missing. `32a4bb1` |
| 123 | M2b.1 T4 | A lower-case word before a day number passes the date check | M3.2 closed | Tightened words allowed before the day. `35a0226` |
| 124 | M2b.1 T4 | "July of 1965", "July, 1965", "summer 1965" pass the year-only rule | M3.2 closed | Month and season phrases fail year-only validation. `35a0226` |
| 125 | M2b.1 T4 | Safe false fails (a launch phrase, a trailing-dot host, a range after a capital) | M3.2 closed | Added launch, hostname and range cases. `35a0226` |
| 126 | M2b.1 T4 | The 6-word minimum can be gamed | M3.2 closed | Only quote words count. `35a0226` |
| 127 | M2b.1 T4 | `verifyInteriors` does not check min ≤ max | done | H2 Task 2, `0096dfd`, `432442c`. |
| 128 | M2b.1 T4 | The zero exemption applies to every range key | M3.2 closed | Limit zero to centre and surface bounds. `35a0226` |
| 129 | M2b.1 T5 | Earth's crust "about 30 km on land" is not a range | drop | the quote as written |
| 130 | M2b.1 T5 | Venus' crust (40 km, 65 km max) is unused | drop | a crust-only stack cannot be drawn; by design |
| 131 | M2b.1 T5 | Any number after "(km)" counts as km; the Sun's boundary tolerance is lenient | M3.2 closed | Tightened table-value and percent tolerances. See the remaining table ambiguity below. `35a0226` |
| 132 | M2b.1 T6 | The README example error names a date that is in its quote | done | H2 Task 2, `0096dfd`, `432442c`. |
| 133 | M2b.1 T6 | Neptune's wording, Venus Express' end date, Tianwen-1, one Earth flagship | drop | content choices, each matching its quote |
| 134 | M2b.1 T7 | `buildDetails` swallows a mean-radius parse failure silently | done | H2 Task 2, `0096dfd`, `432442c`. |
| 135 | M2b.1 T7 | Mercury's atmosphere has no gases | drop | the UI handles the empty list |
| 136 | M2b.1 T7 | `run.ts` never removes stale details files | done | H2 Task 2, `0096dfd`, `432442c`. |
| 137 | M2b.1 T7 | A data run refreshes `retrievedAt` on existing sources | drop | that is what the field means |
| 138 | M2b.1 T8 | A non-JSON 200 or a network error gives a bare message without the body | done | H2 Task 4, `1bc0f5b`, `0901c5b`. |
| 139 | M2b.1 T8 | Store tests missing (retry while loading, retry from missing, HTTP 500, non-JSON, rerender, StrictMode) | done | H2 Task 4, `1bc0f5b`, `0901c5b`. |
| 140 | M2b.1 T8 | A fetch has no timeout, so a hung request stays in `loading` | done | H2 Task 4, `1bc0f5b`, `0901c5b`. |
| 141 | M2b.1 T9 | `detailsSourceOrder` differs from the display order | drop | every `[n]` links to its source; the order is a style choice |
| 142 | M2b.1 T9 | The narrative adds "%" without checking the gas unit; gas-name casing | done | the schema pins the major-gas unit to `%` (`schema.ts:63`); casing is a style choice |
| 143 | M2b.1 T9 | Shown precision, "tilted 0°", Mars range ends | done | M2b.1 fix wave (note) |
| 144 | M2b.1 review | Akatsuki's end of operations in 2024 is unverified | done | no end date is stored (`missions.json:583`, `endDate: null`) |
| 145 | M2b.1 review | Dropped fact-sheet qualifiers ("varies with pressure", "~") | M3.2 closed | Keep gas and range qualifiers. `35a0226` |
| 146 | M2b.1 review | A header citation's scroll target can move once the details load | drop | the target keeps its highlight; the shift is one section |
| 147 | M2b.1 review | Stated decimals ("4.3" for "4.30") | M3.2 closed | Preserve significant trailing zeroes in the stated text. `35a0226` |
| 148 | M2b.1 review | Apollo 8, the Moon narrative "0.00 AU", mission counts | done | M2b.2 (note) |
| 149 | M2b.1 review | Retake the 390x844 Mars screenshot in `Assets/m2b1/` | drop | later goldens supersede it; the folder is a record |

## M2b.2

| # | Source | Item | Label | Evidence or reason |
|---:|---|---|---|---|
| 150 | M2b.2 T1-5 | Last-instant Chebyshev test checks finiteness only; a multi-satellite parent would shift twice | M3.0 closed | M3.2 brings multi-satellite parents  See [[2026-12-10-session-m3-0-foundations]]. |
| 151 | M2b.2 T1-5 | The Horizons cache name lacks the step and chunk length | done | H2 Task 1, `9534dc9`, `720377b`. |
| 152 | M2b.2 T1-5 | `roundTo` is wrong for steps like 0.5 | drop | only 0.001 is used |
| 153 | M2b.2 T1-5 | `heldOutSummary.sampleCount` counts skipped samples; a silent 1 % tolerance | M3.0 closed | the moons' accuracy tests ([[0004-measured-accuracy]])  See [[2026-12-10-session-m3-0-foundations]]. |
| 154 | M2b.2 T1-5 | Earth's `centreCheck` is radial | M3.2 closed | M3.2 Task 3 (aba536a): a full 3-D distance, now 8,541 km (was 2,190 km radial). See [[2026-12-11-session-m3-2]]. |
| 155 | M2b.2 T1-5 | `jplSatElem.ts` turns an empty cell into 0; `nssdcMoonSheet` scales; hard-coded `moon.json` path | M3.2 closed | M3.0 handled empty cells and file paths. Satellite headers supply units in `e27324d` and `1fb5495`. Earth’s Moon reads the mass and distance multipliers in `eb3b0be`. |
| 156 | M2b.2 T1-5 | `states.get(id)!` can crash on empty tables; `systemState` allocates a Map every frame | M3.0 closed | the ephemeris grows with the moons  See [[2026-12-10-session-m3-0-foundations]]. |
| 157 | M2b.2 T6-7 | Declutter hidden flag, raycast on the main mesh only, `bodyHidden`, label datum lag | M3.2 closed | Task 10, `307f52c`. Hidden bodies have no main-mesh picking, orbit line or overview count. Extra shells already disable raycasts. Label data refresh on selection, hover and return to visibility. Top-down retains the §18 exception. |
| 158 | M2b.2 T6-7 | Phase chip and `liveStats` tests; Header Moon tests; the duplicated parent check | M3.2 closed | Parent distance, phase and header regressions. `8e22ff2` |
| 159 | M2b.2 T8 | Moon details gaps (Discovery, `upperLimit`, gas fallback, `magneticField`, caveat, date-only quotes) | M3.2 closed | M3.2 Task 6: the Moon's discovery is `antiquity` (NASA Space Place); the exosphere parser fails if the caveat is missing, no longer says "upper limits", or a gas has no formula; `magneticField` and the new `atmosphere` fail on a planet or the Sun; a quote that starts with a date must end or carry on another quote of the mission. |
| 160 | M2b.2 T9 | `rasters.ts` probe assertion, duplicated 16-bit check, `unsigned16` band, big-endian, Moon flip | M3.2 closed | The TIFF tests cover band selection, signed samples, short reads and byte order. The Moon build checks near-side orientation. `efb8f23` |
| 161 | M2b.2 T10 | `eclipseLight` floor brightens the penumbra; mu clamp; one-sample shell shade; Earth tint; no GLSL tests | M3.2 closed | CPU reference and Chromium checks cover the light floor, tint, μ clamp and per-sample atmospheric shade. `a71e7cd` |
| 162 | M2b.2 T10 | A bright atmosphere and bloom haze over Earth's day side at close range (golden 6d) | M2c | a shell and bloom tuning pass |

## M2b.3

| # | Source | Item | Label | Evidence or reason |
|---:|---|---|---|---|
| 163 | M2b.3 debt | Move "about" and "(global average)" from `WORDING` into the data | M3.2 closed | Store bound wording with the data. `35a0226` |
| 164 | M2b.3 data | `quoteUrl` host-checked only; `DOI_PATTERN`; `canonicalJournal` on a plain object | drop | the `url` equality guards them; not a bypass |
| 165 | M2b.3 data | Jupiter's metallic-hydrogen layer outside "perhaps halfway"; Venus crust bound 0 | drop | documented; README rule 8 |
| 166 | M2b.3 data | The Task 4 fix commit carries `generatedAt`-only changes | drop | history |
| 167 | M2b.3 geometry | The last layer is not forced to the centre; gaps; a tiny layer flagged; an infinite radius | M3.2 closed | Close the centre and layer gaps, flag thin layers and reject non-finite radii. `35a0226` |
| 168 | M2b.3 chart | Uncertainty formatting differs from the drawer; zero gases dropped; keys; tests | M2c | Explore panel polish |
| 169 | M2b.3 chart | Tick thinning at 480 px; the 8.4 em column; tooltip closes on `[n]`; double quotes | M2c | as row 168 |
| 170 | M2b.3 scene | `frame.exploreCamera` stale; per-frame allocations; null orientation on the first frame; string-based test | drop | CPU is 1 to 1.6 ms a frame (H1); harmless |
| 171 | M2b.3 scene | Bloom stays full on the Sun when another body is explored | M2c | look work |
| 172 | M2b.3 overlay | `InteriorLabels` reads rects and writes opacity every frame; `bridge.narrow` during render | drop | CPU budget is fine (H1) |
| 173 | M2b.3 overlay | The chart dialog has no `aria-modal` or focus trap | drop | the chart is a non-modal dialog (the scene and tabs stay usable); `aria-modal` and a trap would be wrong |
| 174 | M2b.3 overlay | Labels below the card, long leaders, a leader across the cut face, a dot over a small core | M2c | Step 5 reuses the cutaways and relays their labels |
| 175 | M2b.3 tests | The leave-while-opening pixel threshold is tight under SwiftShader | done | H2 Task 11, `5ee5440`. |
| 176 | M2b.3 tests | The `app.spec.ts` citation-highlight check was loosened | drop | timing only; the app is unchanged |
| 177 | M2b.3 tests | `golden.spec.ts` waits a fixed 1,500 ms for bloom and depth of field | drop | no failure traced to it |
| 178 | M2b.3 looks | Jupiter's violet stays light; the Sun's cap reads cream | M2c | look work |
| 179 | M2b.3 GPU | The interior colour push on a real GPU | done | H1 Task 8 (note) |
| 180 | M2b.3 review | Map no-data fills apply only in Explore | M2c | a look choice for the user; asked in M2c's look pass |
| 181 | M2b.3 ruler | Compact mode shows bare ticks with the card open | M2c | Step 5 reuses the ruler |
| 182 | M2b.3 ruler | A thickened crust's tick does not say "drawn thicker" | M2c | as row 181 |
| 183 | M2b.3 ruler | Saturn's tick spacing is about 3 % off linear | drop | accepted in finding 12 |
| 184 | M2b.3 ruler | About 50 DOM and SVG writes every frame | M2c | with row 181 |
| 185 | M2b.3 ruler | Its `[n]` are tooltips, not links | M2c | with row 181 |
| 186 | M2b.3 bands | The gradual edge blend is subtle on Jupiter and Saturn | M2c | look work |
| 187 | M2b.3 tests | The leave-while-opening e2e fails when one frame is over 0.6 s | done | H2 Task 11, `5ee5440`. |
| 188 | M2b.3 tests | The map-fill and soft-band shader tests are string checks only | drop | needs a GPU harness; goldens cover them |
| 189 | M2b.3 looks | Mars Half-section not re-shot after the tiling fix | drop | re-shot in every golden run since (42 in H1) |
| 190 | M2b.3 looks | Mercury opens on its night side | done | M2b.4a (note) |

## M2b.4a

| # | Source | Item | Label | Evidence or reason |
|---:|---|---|---|---|
| 191 | M2b.4a T1 | `toItem` returns id `''`; id order by diameter; missing tests | M3.2 closed | Gazetteer IDs and field checks run across the expanded catalogue. `32a4bb1`, `daa5561` |
| 192 | M2b.4a T2 | Placement guard hygiene; Mercury second prior; Venus planitiae unguarded | M3.2 closed | Mercury has a second landmark and the two Venus plains have brightness checks. `efb8f23` |
| 193 | M2b.4a T3 | `WITH_WORD` accepts an unsigned number; "10 km east" | M3.2 closed | Require signed coordinates and reject distances as positions. `35a0226` |
| 194 | M2b.4a T3 | A blank line splits the Files list in `pipeline/reference/README.md`; one stale sentence | done | H2 Task 2, `0096dfd`, `432442c`. |
| 195 | M2b.4a T4-5 | Weaker landmark sentences kept | drop | the user's Task 13 decision (2026-11-19) |
| 196 | M2b.4a T4-5 | Quote sizes differ from Gazetteer sizes on the same card | drop | each is cited as stated |
| 197 | M2b.4a T4-5 | Typos kept from the pages | drop | exact quotes |
| 198 | M2b.4a T4-5 | GNIS points at a delta or an end; "Mount Saint Helens" | drop | the database's own points and names |
| 199 | M2b.4a T4-5 | An import below a `describe` in `landmarks.test.ts` | done | H2 Task 2, `0096dfd`, `432442c`. |
| 200 | M2b.4a T4-5 | The "would be caught" guard tests need only one guard to fail | drop | Task 12 requires two guards to catch a half-turn |
| 201 | M2b.4a T6 | The keys 1/2/3 test could not have failed | done | it now asserts each view from `whole` (`hotkeys.test.ts:320`) |
| 202 | M2b.4a T6 | `selectFeature` sets `whole` without `setView` | drop | the same result: both clear the layer (`exploreStore.ts:79`, `:90`) |
| 203 | M2b.4a T6 | `featureSeq` is not reset by enter or leave | drop | by design |
| 204 | M2b.4a T7 | The turn target has no tilt; tap jitter cancels a turn (phones); the pole azimuth | drop | small, also on phones (a second tap turns again); costs more than it is worth |
| 205 | M2b.4a T8 | The radar tag waits for details; focus tests call `setTab` | drop | small |
| 206 | M2b.4a T9 | Apollodorus' dot about 15 km off | drop | about 2 px of the 2k Mercury map |
| 207 | M2b.4a T9 | Earth can open over an ocean | drop | real lighting |
| 208 | M2b.4a T9 | Projector allocations; `fonts.ready` not cancelled; synthetic rects | drop | CPU budget is fine; harmless |
| 209 | M2b.4a T9 | A dot within 11 px of the edge disappears; a missing dot counts as shown | drop | by design (`PIN_DOT_INSET`) |
| 210 | M2b.4a T9 | On a phone two numbered dots overlap (Gale and Aeolis Mons) | M2c | the UI clutter the user left for later (2026-11-16) |
| 211 | M2b.4a T9 | With the card and list open at 1280x720 no pin name fits | M2c | as row 210 |
| 212 | M2b.4a T10 | `FeatureList` and `FeaturePins` import from `ExploreOverlay` (a cycle) | done | both import `narrowViewport.ts` (`src/ui/explore/FeatureList.tsx:7`, `src/scene/surface/FeaturePins.tsx:9`) |
| 213 | M2b.4a T10 | `cite()` returns null silently; accent-folding test; list open-focus on remount | drop | small |
| 214 | M2b.4a review | `schemaVersion` stays 1 although fields became required | drop | the files and the app ship together; a stale file shows the load error |
| 215 | M2b.4a review | No Magellan credit inside Explore | drop | the spec asks only for the radar tag |
| 216 | M2b.4a review | `WITH_WORD` and "10 km east" must be tightened | M3.2 closed | See row 193. `35a0226` |
| 217 | M2b.4a review | Keyboard reach of the pins (F11) | M3.1 closed | header search reaches every landmark by keyboard (64c09f5). See [[2026-12-11-session-m3-1]]. |
| 218 | M2b.4a review | A far-side feature can land on the night side | drop | real lighting |
| 219 | M2b.4a GPU | Pins and names on a real GPU | done | H1 Task 8 (note) |
| 220 | M2b.4a T12 | The feature list stays open beside the card on desktop | M2c | the user: "we will hande the UI clutter at a later point" |
| 221 | M2b.4a T12 | Tab does not reach the pins from the Surface tab | M3.1 closed | with row 217: search opens the Surface card (64c09f5). See [[2026-12-11-session-m3-1]]. |
| 222 | M2b.4a T12 | The feature light is not labelled illustrative | done | `ExploreOverlay.test.tsx:143` ("labels the feature light as illustrative") |
| 223 | M2b.4a T12 | `quoteSizeKm` reads only km | drop | a size in another unit is not shown; nothing wrong is shown |
| 224 | M2b.4a T12 | "record not found" without a reason; LINZ scope test; `parseCsv` tests | drop | the build fails on a bad record either way |
| 225 | M2b.4a T12 | GEOnet unreachable; no Great Barrier Reef record | drop | outside the project |
| 226 | M2b.4a T12 | The whole LINZ gazetteer is fetched for two records | drop | cached; parsed once |
| 227 | M2b.4a T12 | Record names are the databases' own; NOAA "Unknown" fails by design | drop | by design |
| 228 | M2b.4a T12 | The national-scope check reads the record's territory field | drop | by design |
| 229 | M2b.4a T12 | Whakaari measures as water; spare guards | drop | recorded; spares not needed |
| 230 | M2b.4a T13 | `npm run data` failed on the network | done | fixed 2026-11-19 (note) |
| 231 | M2b.4a T13 | The pipeline's fetches had no timeout | done | `FETCH_TIMEOUT_MS` (`fetchCached.ts:26`) |
| 232 | M2b.4a T13 | Australian precision varies; Western Australian names in capitals | drop | shown as the database states |
| 233 | M2b.4a T13 | Australian candidates with a record but no sentence | drop | no official sentence found |

## M2b.4b

| # | Source | Item | Label | Evidence or reason |
|---:|---|---|---|---|
| 234 | M2b.4b | The Fields framing | done | 2026-11-20 fix wave (note) |
| 235 | M2b.4b review | The Explore `ready` gate needs interior layers | M3.2 closed | A missing interior leaves Surface available. `8e22ff2` |
| 236 | M2b.4b review | Exact quotes that read oddly; Jupiter's tilt does not say west | M3 | needs new source research; M3's design step checks sources. M3.2 Task 6 found no official sentence that gives the direction of Jupiter's tilt: still open. |
| 237 | M2b.4b T2 | `buildDetails.test.ts` "only when"; the 5-word case; the `fields.json` alias | drop | test gaps in a passing path; `DEGREE_UNIT` was fixed |
| 238 | M2b.4b data | No magnetopause distance for four planets; no auroral latitude for the giants | drop | no official sentence; stated on screen |
| 239 | M2b.4b T3 | `sectionVisible` repeats a literal view union | drop | `core` must not import the state's type; `featureTurnPlan` now uses `ExploreView` |
| 240 | M2b.4b T3 | `hotkeys.ts` and `hotkeys.test.ts` are not UTF-8 | done | H2 Task 3, `b1ee369`. |
| 241 | M2b.4b T4 | Fields transition tests are regression guards; `rings.ts` imports across folders; import order | drop | small |
| 242 | M2b.4b T4 | `explore.test.ts` hardcodes Jupiter's 98.04 | done | final fix wave (note) |
| 243 | M2b.4b T5 | `matchMedia` every frame in `FieldsModel.tsx` | done | H1 Task 6 (note) |
| 244 | M2b.4b T5 | Particles built when empty; defaulted uniforms; `uNose`; dead `tailStretch`; GLSL by CPU replay | drop | no run-time cost; the compiler drops dead code |
| 245 | M2b.4b T6 | Radii noun from the body id; card reset store test; CSS placement | drop | small |
| 246 | M2b.4b T6 | Fields with details missing shows nothing | done | final fix wave (note) |
| 247 | M2b.4b T7 | The reversal fallback passes when the view never closes | done | final fix wave (note) |
| 248 | M2b.4b T7 | The error-listener boilerplate is copied in `golden.spec.ts`; `aurora` is always true there | done | H2 Task 11, `5ee5440`. |
| 249 | M2b.4b T7 | `fields.spec.ts:109` couples to Task 4's focus | drop | it tests the intended focus |
| 250 | M2b.4b T7 | The interior mid-transition test has the same slow-frame risk | done | H2 Task 11, `5ee5440`. |
| 251 | M2b.4b re-review | Leaving Fields within 0.8 s lets the side-on turn finish on Surface | done | H2 Task 5, `ee860e1`. |
| 252 | M2b.4b GPU | The Fields view on a real GPU | done | H1 Task 8 (note) |

## M2b.5

| # | Source | Item | Label | Evidence or reason |
|---:|---|---|---|---|
| 253 | M2b.5 | Cloud shadows | M2c | with row 47 |
| 254 | M2b.5 T1 | A name ending in "." would render ". ." | done | H2 Task 3, `b1ee369`. |
| 255 | M2b.5 T1 | Untested model branches; digit-free data rule; a `beatDurationS` assertion | M3.2 closed | Caption coverage follows all bodies, tests fallback branches and checks uncited text for digits. The duration test checks the minimum, maximum and intermediate result. `32a4bb1` |
| 256 | M2b.5 T2 | `start` and `open` outside Explore leave a session | drop | all three callers run inside Explore on that body |
| 257 | M2b.5 T2 | `goTo` and `finish` have no `bodyId` guard; no test of "Explore on another body" or that `enter` resets missions | done | H2 Task 3, `b1ee369`. |
| 258 | M2b.5 T3 | Timeline `endDate` clamps untested; the axis is `aria-hidden`; a test closes through the store | drop | the axis is decorative; small |
| 259 | M2b.5 T4 | The chapters list captured when armed; missing player tests; the interrupt test uses `Event` | drop | details load once; small |
| 260 | M2b.5 T5 | Bar import cycle; positive assertion | done | M2b.5 final wave (note) |
| 261 | M2b.5 T5 | A test uses a class selector; a redundant `!playing` | drop | small |
| 262 | M2b.5 T6 | Untested: Esc with missions open, C during a Tour, a typing target; import order and encoding | done | H2 Task 3, `b1ee369`. |
| 263 | M2b.5 T6 | Ctrl, Meta and Alt chords pause | drop | the spec's "any key" |
| 264 | M2b.5 T7 | A NaN `deltaS` gives a NaN drift | done | H2 Task 5, `ee860e1`. |
| 265 | M2b.5 T7 | No integration test of the drift wiring | drop | the unit tests and the chapters e2e cover it |
| 266 | M2b.5 T7 | The framing leaves no room for the chapter bar | done | H2 Task 6, `ce3f8b8`. |
| 267 | M2b.5 T8 | Held-timer patch copied; the Earth Fields caption | done | M2b.5 final wave (note) |
| 268 | M2b.5 T8 | A `waitForTimeout(300)` in the Esc loop; fixed drag fractions | drop | no failure traced to them |
| 269 | M2b.5 review | M5: focus is lost when the bar or a card unmounts | done | H2 Task 3, `b1ee369`. |
| 270 | M2b.5 review | M6: Tab and Shift+Tab pause the chapters | done | H2 Task 3, `b1ee369`. |
| 271 | M2b.5 review | M9: under reduced motion the progress line jumps to full | done | H2 Task 3, `b1ee369`. |
| 272 | M2b.5 review | M11: overview captions end with a trailing space | done | H2 Task 3, `b1ee369`. |
| 273 | M2b.5 GPU | The chapter look on a real GPU | done | H1 Task 8 (note); the open look is row 277 |

## H1

| # | Source | Item | Label | Evidence or reason |
|---:|---|---|---|---|
| 274 | H1 look | Jupiter Half-section: two deep blues | M2c | look work; Step 5 reuses the cutaways |
| 275 | H1 look | Depth ruler: "0 km" sits on the top tick | M2c | with row 181 |
| 276 | H1 look | Earth Fields: a thin aurora, faint frozen particles | M2c | look work |
| 277 | H1 look | Venus Missions beat: the bar over bright Venus is unchecked | M2c | needs a beat with Venus in full view |
| 278 | H1 re-review | A probe that fails right after a reset is not recorded as reversed | drop | one extra probe cycle after a body change; Auto backs off within 5 s |
| 279 | H1 re-review | No test of a timer restore after dispose | done | H2 Task 7, `41b666a`. |
| 280 | H1 T1 | `removeEffects` silently ignores an unknown effect name | done | it throws (`perfViews.ts:94-95`) |
| 281 | H1 T1 | Chapters Auto test presses C after 500 ms; `VIEW` duplicates the earth URL; `perf.json` maps typed `Record<string>` | done | H2 Task 7, `41b666a`. |
| 282 | H1 T1 | One unit-test failure in an early full run | drop | did not recur |
| 283 | H1 T2 | Pass wrappers keep `t` and the frame index; a throwing pass leaves a query open | done | the fix wave: wrappers read the live timer; `abandon()` each frame (`FrameCostProbe.tsx:74`) |
| 284 | H1 T2 | `entries.shift()` and `find` on 1,200 entries every frame | done | H2 Task 7, `41b666a`. |
| 285 | H1 T2 | The median logic is copied from `frameStats`; no tests for `dispose` with an open query or `nextFrame` across frames | done | H2 Task 7, `41b666a`. |
| 286 | H1 T2 | A disjoint event after the single flag read | drop | microseconds; the next collect catches it |
| 287 | H1 T3 | No RED run; the `WeakSet` placement; the ghosts uniform at Medium | done | moved in Task 6; covered by the Medium e2e (note) |
| 288 | H1 T4 | Streaks are still built by `useMemo` when unmounted | done | H2 Task 9, `a48ebb5`. |
| 289 | H1 moved | The timer-off backlog at High | done | H2 Task 8, `c72c8fb`. |
| 290 | H1 moved | The Sun-in-view cost at Medium | done | H2 Task 10, `7e06d5b`. |
| 291 | H1 review (M2) | The frame query covers more than the composer; reset the log before each window | done | H2 Task 7, `41b666a`. |
| 292 | H1 review (M10) | Decide the Medium flare ghosts with item 6 | done | H2 Task 10, `7e06d5b`. |
| 293 | H1 T4 | The leak loop never visits Medium with effects on | done | H2 Task 7, `41b666a`. |
| 294 | H1 T5 | Spec §12 wording fixes | done | H1 Task 9 (note) |
| 295 | H1 T8 | The Fields leave-while-opening e2e flake (`fields.spec.ts:175`) | done | H2 Task 11, `5ee5440`. |
| 296 | H1 T6 | `reducedMotion` has no `addListener` fallback; the fake ignores the event type; reset keeps the old listener | done | H2 Task 4, `1bc0f5b`, `0901c5b`. |
| 297 | H1 T6 | The shared median scratch array deserves a comment | done | H2 Task 7, `41b666a`. |
| 298 | H1 T6 | `FactsDrawer` and `MissionTimeline` still call `matchMedia` directly | done | H2 Task 4, `1bc0f5b`, `0901c5b`. |
| 299 | H1 T7 | Boundary tests and the `downAboveMs` comment | done | the fix wave; `autoQuality.ts:7` |
| 300 | H1 T7 | The jitter test at odd counts; stale GPU after a step; the permanent block; the gate's `runStart`; progress stuck at 0.5 | drop | Auto is pinned by more than 40 traces, the boundary tests and the perf Auto tests; `reset()` answers the permanent block |
| 301 | H1 T7-8 | One 45 s `explore-fields` run stayed at High | drop | did not recur in three later runs; the perf test logs Auto's reading if it does |

## From M2c.1

Ledger item 14 concerned publisher checksums. The Exhibit index records a locally computed SHA-256 for every model, and each model records the hashes of its raw inputs. These hashes detect changed files across builds. The sources still supply no independent checksums for item 14. [[2026-11-28-m2c1-stylized-data]]

## From M2c.2

Rows 32, 33 and 79 are complete. The ledger has 26 items left for M2c. [[2026-12-03-session-m2c2]]

## From M2c.3

Chapters now support Exhibit staging. Overview plays in Studio, with the same cited captions and the same beat timing on a style change. The phone camera frames the rings above the chapter bar. [[2026-11-28-m2c3-exhibit-staging]]

## From M3.2

The remaining review items are grouped by the code that would change. See [[2026-12-11-session-m3-2]].

- **Satellite parsing.** Some columns still depend on their order or HTML classes. Add malformed cell, unexpected unit and mismatched row-name fixtures. Check the mass rounding tests and the provenance comment for the GM fixture.
- **Accuracy and feature errors.** The published Mars drawer text includes Phobos, Deimos and the 71,563 km centre check. The general explanation lists catalogue moons even outside a table’s date range. Improve the default target name in Gazetteer errors.
- **Quoted facts.** The kilometre table pattern still accepts ambiguous text after a number and misses hyphenated distances such as Ganymede’s. Those layers remain illustrative. Review the date-verb heuristic, the link from qualifiers to their quotations, and the mission name match for Titan versus Titan IVB. Keep the Callisto field wording, lunar discovery evidence, Europa discovery dates and Voyager 2 Saturn encounter date with the source notes. Row 236 remains open.
- **Tests and display.** The renderer does not yet use the thin-layer flag. Add direct tests for Interior shortcuts on moons without layers. Keep the interrupted texture fetch test under observation. Row 24 retains the legacy map audit.

## From M3.3

- **Coverage.** Unobserved terrain stays grey. Eris, Makemake and Haumea have illustrative colours. Accurate rotation for these three, Haumea’s figure and ring, and a Charon cutaway need more evidence or a later modelling decision. [[2026-11-28-m3-moons-and-dwarf-planets-design#M3.3 dwarf planets (December 15, 2026)]]
- **Small bodies.** Addressed in [[2026-12-15-m4-1-small-bodies]]. The six new entries preserve alphanumeric solutions and propagate elements with measured corrections.
- **Medium GPU time.** The Intel UHD Earth test passed. Surface, Exploded, Section and Chapters still exceed the wider 14 ms goal, as in M3.2. In the separate pass timings the main render pass took 9.38, 9.16, 7.50 and 7.41 ms respectively, compared with 5.84 ms on Earth. Profile that pass first. Keep visual comparisons and the Auto checks. [[2026-12-15-m3-3-dwarf-planets#GPU medians on December 15]]

## From M4.1

- **M4.2** now has [[2026-12-16-m4-2-filters|property ranges, missing values and saved presets]]. Additional objects and verified products still need separate review. All six additions currently have illustrative spheres. No verified shapes, surfaces, tails, poles, interior layers or mission chapters were added for them.
- **Orbit limits.** Review Bennu again only with a matched JPL solution. Objects on parabolic or hyperbolic orbits need separate propagation and open orbit lines. Keep bulk populations for M5. [[0014-small-body-orbit-corrections]]

- **Medium GPU time.** Surface, Exploded, Section and Chapters remain over 14 ms at 15.68, 15.46, 14.17 and 14.07 ms. The main render pass still accounts for most of the difference from Earth. [[2026-12-15-m4-1-small-bodies#GPU medians on December 15]]

## From M4.2 filters

- **Timing.** Profile the main render pass for Surface, Exploded, Section and Chapters. All four remain over 14 ms at Medium. Watch the two intermittent High submission gaps and the Fly texture timeout. Compare active distance filters separately if the catalogue grows. [[2026-12-16-m4-2-filters#Hardware measurements]]
- **Products.** The 34-body catalogue and 323 sources are unchanged. Review further M4 objects and mapping evidence separately. [[2026-12-16-session-m4-2-filters#Handoff]]

## From M4.2 products

- Review Hayabusa2 products for Ryugu next. Eros and Itokawa have [[NAIF asteroid shapes|measured models]] in their own viewer. Check registration and valid pixels before any projected imagery. No verified dated attitude was added. Bennu still lacks a matching solution in the tested request. [[2026-12-16-session-m4-2-small-body-products#Handoff]]
- Profile the four outstanding Medium views from the filter section. Recheck the whole browser and hardware suites before release. [[2026-12-16-m4-2-small-body-products#Verification]]

## From the Ryugu review

- **Eros next.** Check the 2020 control shape and pixel masks against the earlier 64Q model. [[NAIF asteroid shapes#Map decisions]]
- **Ryugu.** The measured shape is available. The JAXA maps remain external. Confirm the frame relationship, check visibility in concavities and resolve 135,231 zero albedo pixels before using them. [[2026-12-16-m4-2-ryugu-products#Map review]]
- **Performance.** The cold-start test passed. The full frame-time suite and the four existing Medium cases still need review. [[2026-12-16-m4-2-filters#Hardware measurements]]

## From Eros registration

- The [[NAIF asteroid shapes#Eros near-infrared layer|Eros review]] supports one approximate layer in the independent viewer. Keep other bands, a visible composite and dated lighting on hold. The earlier Ryugu and Itokawa map questions remain open.
- The four Medium cases from [[2026-12-16-m4-2-filters#Hardware measurements]] reproduced in the [[2026-12-16-m4-2-eros-registration#Medium GPU check|targeted rerun]]. Next isolate the extra main render cost in Surface and Exploded. Recheck Section and Chapters as well. Keep full browser and hardware runs on the release checklist.

## From Medium rendering

The four Realistic views now meet the GPU median target in the [[2026-12-16-m4-2-medium-render#Hardware verification|targeted comparison]]. Keep the complete browser and hardware runs on the release checklist. Check Auto, the timer-off submission gaps, and other styles and bodies. In particular, recheck Exploded because it had the smallest margin. Earlier holds on unverified small-body maps and attitude remain in place.

## From the M4.2 regression

- **Exploded at Medium. Done** in [[2026-12-18-m4-2-exploded-margin]]: 13.12 ms. Before: 14.24 to 14.34 ms against the 14 ms limit on December 18. Section measured 13.92 to 14.37 ms. The December 16 source gives the same times, so the earlier margin was too small for this machine. [[2026-12-16-m4-2-regression#GPU medians on December 18]]
- **Fields at High.** One 249.70 ms submission gap with the timer on, just under the 250 ms limit.
- **Saturn in Studio. Done** in [[2026-12-18-m4-2-exploded-margin#Rings in Studio]]. The rings were overexposed since M3.2. [[2026-12-16-session-m4-2-regression#Screenshots]]
- **Review. Done** in [[2026-12-18-m4-2-exploded-margin#Review of the older sections]] for M3.2 tasks 8 to 14, M3.3 and M4.1.

## From the Exploded margin

- **Star map in screenshots. Done** in [[2026-12-19-m5-1-populations#Also done]]. `data-textures-ready` did not wait for the sky map. A slow run can capture a view without stars, as in golden 6d on December 18. Include the sky in that signal or wait for it in `golden.spec.ts`.
- **Hardware suite.** Repeat all 162 checks before a release. Only the affected views were measured after the last changes.

## Open for the user: the Moon outside 1800 to 2051

**Closed on 2026-12-19.** The Moon is hidden outside its table. [[0008-moon-chebyshev-table#Amended 2026-12-19: no fallback]]

Open since M2b.2 ([[2026-10-29-session-m2b2-moon]]). Outside its table Earth's Moon uses JPL mean elements, up to 784,535 km off at the far dates, with a warning. Every other moon is hidden outside its table. The choices: hide the Moon too (recommended on December 19), extend the Horizons table, or leave it.

## From M5.1

- **Comets.** Their SBDB records use many epochs. Ask Horizons for elements at one shared epoch before drawing them.
- **Single dots.** Names, search and picking for the 99,527 objects. The file holds no names yet.
- **Refresh.** JPL moves the shared epoch about twice a year. `npm run populations` moves the shown dates with it.
