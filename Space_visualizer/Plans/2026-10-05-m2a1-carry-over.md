---
title: M2a.1 carry-over items for M2a.2
date: 2026-10-05
status: open (M2a.2 and M2a.3 items marked done; M2b and M2c items remain)
milestone: M2a.2
tags: [plan, m2a, backlog]
---

# M2a.1 carry-over items for M2a.2

Back to [[Home]] · From [[2026-10-04-m2a1-imagery-and-shading]] · Spec: [[2026-10-04-m2-cinematic-and-rich-bodies-design]]

These items came out of the M2a.1 reviews (per-task reviews and the final whole-branch review). None blocked the M2a.1 merge. The M2a.2 plan should pick up the first two groups explicitly.

## Must do at the start of M2a.2 (before runtime quality switching)

- **Done in M2a.2.** **Tier changes flicker or blank.** `useTieredTexture` sets the texture to null when `maxTier` changes, so every body (Earth goes black) and the sky blank until the new tier loads. Keep the old texture until its replacement is committed. (Final review: a tier change also skipped straight to 1k first, evicting the top tier; it now loads the wanted tier directly.)
- **Done in M2a.2.** **Texture cache reference leak on tier change.** The hook's `owned` set can hold one entry for two cache references when a tier change resolves straight from the cache. The result is a bounded GPU leak. Count references per texture, or release the duplicate immediately. Add hook-level tests: superseding, StrictMode, and a cache hit on a tier change. (The StrictMode test was missing until the M2a.2 final review added it.)
- **Done in M2a.2 (build-time virtual module).** **HD tiers on static hosts.** Committed `imagery.json` lists git-ignored 4k/8k tiers for Earth, Mars, Mercury and the sky. On a static host they return 404 and Chrome logs a console error. The quality controller must only request HD tiers that a local manifest confirms exist.

## Effects, quality and interface (spec §4–§5, deliberately left to M2a.2)

- **Done in M2a.2 (AgX, [[0007-tone-mapping-and-exposure]]).** **Tone mapping.** EffectComposer forces `NoToneMapping`, so HDR clips (the Earth limb saturates to white). Add a ToneMapping effect.
- **Done in M2a.3 (Task 8: pill labels, `labelLayout`, `useLabelDeclutter`).** **Label occlusion and clutter.** Labels of far bodies draw over nearer discs, and inner-planet labels overlap in the overview.
- **Done in M2a.3 (Tasks 6, 11: drawer as a bottom sheet, compact header and bottom bar, collapsible Controls).** **Phone layout.** The info panel covers most of the body (for example Jupiter in the phone golden view). The drawer becomes a sheet in M2a.3.
- **Done in M2a.2** (stars dim with exposure; flare and rays checked on golden `3c-sun-far`; Saturn golden near equinox). **Golden views.** Stars should dim near the Sun, the Sun view needs lens flare and god rays, and the Saturn view should use a date near equinox.
- **Look tuning (mostly done in M2a.2 Task 9, see [[0007-tone-mapping-and-exposure]]).** Addressed: the cinematic fill, the unlit ring face (`RING_UNLIT_SCALE`), the dark ring at the Sun's limb (`CORONA_GAIN`), the ocean glint, and the cloud-shadow darkness and offset (with the 1/cos(lat) term; shadows still do not read over ocean, see "From M2a.2"). Still open: the ring slant correction, the atmosphere grazing-height brightening (pale day-limb line on Mars) and the "illustrative" label on Black Marble lights. Original list:
  - the cinematic fill (Venus and Mercury night sides read as blue-grey);
  - the unlit ring face is only about 0.65× as bright as the lit face;
  - the ring opacity has no slant correction (1 − e^(−τ/μ));
  - a dark ring shows at the Sun's limb, where the limb is darker than the corona just outside it;
  - the ocean glint is a hard hotspot;
  - cloud shadows are barely visible (and lack a 1/cos(lat) correction);
  - the atmosphere sky branch over-brightens at grazing heights (pale day-limb line on Mars);
  - Black Marble lights get a warm tint with no "illustrative" label.
- **Partly done in M2a.2** (Low and Medium request 1k and 2k only; High requests only tiers present). **Startup cost.** All 2k textures load at startup, even for bodies a few pixels wide, and total GPU memory is about 200 MB at the 2k default. Address both with adaptive quality; KTX2 stays deferred per [[0006-webp-tiers-ktx2-deferred]].

## Spec items not yet covered

- **Sun:** illustrative sunspot patches (spec §6).
- **Pipeline:** download checksums (spec §6). Only size checks exist today.

## Pipeline hardening (small)

- **`fetchBinary`:**
  - `meta.url` is not compared on a cache hit;
  - a Content-Length check with content-encoding can give a false failure;
  - cache names with subfolders are not created;
  - the response body is not cancelled on a non-OK status;
  - there are no HTTP-error tests;
  - `verifySources` has no HEAD timeout and does not compare against `approxBytes`.
- **Signed TIFF reader:**
  - the IFD read results are unchecked;
  - only the first SampleFormat value is read;
  - the edge-case tests are thin (big-endian, multi-row strips).
- **No per-product checks** for orientation or aspect on Black Marble, Viking, OPAL and clouds. Sources are resized with `fit: 'fill'`.
- **Tests:**
  - `derive` edge cases: `calibrateMask` with empty lists, `rollColumns` with a 0 shift;
  - a synthetic EXR test for the star-map decoder;
  - schema rejection tests;
  - a test that `sky` is absent from `bodies.json`;
  - unit tests for `committedBytes` and the budget gate.

## Runtime polish (small)

- **Uniforms and shader inputs:**
  - uniforms are mutated in the render body (Rocky, Sky);
  - `pickOccluders` allocates per frame and ranks by distance rather than angular size (revisit when moons arrive in M2b);
  - the `FRAG_HEADER` contract (the varyings a custom vertex shader must write) is undocumented.
- **Correctness edge cases:**
  - Earth has no fallback colour before its 1k tier loads, and `uReady` is dead code;
  - in the camera override, `azSun` silently falls back to `[0,0,0]` if a body position is missing;
  - `TextureReadiness` can report ready before loads start;
  - golden specs swallow the readiness timeout;
  - the TS `sunVisibleFraction` is not clamped near contact (the GLSL is).
- **Missing tests:**
  - no permanent e2e sky-orientation guard (a reviewer's render check matched Vega, Arcturus, Sirius and Capella within 2 px);
  - no GLSL/TS ring-shadow parity test;
  - no test for Saturn rings in the Imagery section;
  - no negative test for the cloud-drift note.
- **Giants and rings:** the gas-giant limb haze ignores eclipses and ring shadows, and Uranus's sub-texel rings alias into dots.
- **Docs:** `Architecture/pipeline.md` says 13.1 MB committed; it is now 12.9 MB.

## Must do at the start of M2a.3 (both done in M2a.3 Tasks 1 and 2)

Residuals left open by the M2a.2 final review (no second fix wave was allowed). Both need doing before anything else.
- **Done in M2a.3 Task 1** (consecutive long frames only, cooldown from the first sample; render.md corrected). **Auto drops to Low on start-up hitches.** The re-review reproduced this on the dev machine in 4 of 4 page loads with `quality=auto`. Two shader-compile and upload hitches (about 900 ms and 450 ms, roughly 1 s apart) trip the long-frame rule within about 2 s. That rule ignores warm-up, and its ">1 s within the window" clause does not need the long frames to be consecutive. Auto also drops after Low → Q → Auto. Because a 60 Hz display can never step back up, a strong desktop can stay at Low for the whole session. **Fix:** count only *consecutive* long frames (≥3 in a row, or ≥2 in a row totalling >1 s), and start the cooldown at the first sample. Add unit tests for the measured hitch traces. Correct render.md, which wrongly says "the long-frame rule did not fire".
- **God rays are not masked by bodies. Done in M2a.3 Task 2** (composer `autoClear={false}`, proxy at 1.02 R, golden `3d-sun-partial` with a luminance assertion; see [[0007-tone-mapping-and-exposure]]). The candidate fix, found by the implementer and checked by the re-reviewer with route patches, is `EffectComposer autoClear={false}` plus a god-ray proxy at 1.02× the Sun's radius. It showed no square artifact; golden differences were at most 7 grey levels; the GodRays warning went away; and rays over the occluding planet dropped from 2.3–3.8 to 0–0.3 grey levels. It still needs: its own commit; the full e2e run (leak test, Earth guard, goldens); a partial-occlusion golden with a luminance assertion; and updates to Decision 0007, render.md and the composer comment.

## From M2a.2

Created or deferred during [[2026-10-05-m2a2-cinematic-effects-and-quality]]. Details in [[render]] and [[0007-tone-mapping-and-exposure]].

- **Cloud shadows (M2b Earth chapters).** The checklist item "offset cloud shadows visible" was waived for golden 1: its day side is ocean dominated by atmospheric in-scatter, so shadows cannot read unless in-scatter is dimmed under cloud shadow. That is a model change.
- **Grazing-limb hatched patch.** A hatched bright patch where the limb glow meets the night side. Unexplained, independent of autoClear; the dashed highlight on Earth's upper limb is probably the atmosphere shell silhouette.
- **GodRays autoClear warning. Done in M2a.3 Task 2:** the composer now runs with `autoClear={false}` and the warning is gone. The console used to warn that GodRays needs it; adopting it had hidden the proxy behind the Sun mesh, which the 1.02 R proxy fixes.
- **Composer remount workaround.** `EffectComposer` is keyed on the pass list and remounts on every quality or fx change, to avoid a stale depth-of-field frame. It causes a rebuild hitch and could leak GPU resources (the Task 8 toggle test showed none). Find the root cause in `@react-three/postprocessing`. **Selection no longer remounts it (final review):** depth of field stays mounted, neutral without a selection, after the probe measured a 367 ms hitch against 117 ms steady state.
- **Performance on integrated GPUs.** On an Intel UHD, High is about 100-117 ms and Medium about 100 ms median; Auto settles at Low. God rays plus flare cost about 33 ms and depth of field about 17 ms; even with effects off the scene needs about 33 ms. Candidates: lower-resolution god rays, half-resolution DoF, cheaper base shaders. Not measured on a discrete GPU. **Closed in H1 (2026-11-27):** MSAA, resolution scales and Medium's detail effects are preset values; the flare returns early when hidden. On the Intel UHD, Medium is now about 14 ms GPU with the Sun off screen and Auto settles at Medium in six of eight views. Two parts moved to H2 (see "From H1"). Spec [[2026-11-27-h1-performance-design]] §12, [[render]].
- **Auto quality.** **Done in the final review:** sustained long frames drop straight to Low (Auto used to stay at High at 1 fps); back-off after a reversed step-up; `fastSince` resets on gaps and hidden frames; entering Auto resets the level to `initialLevel`; the controller is created lazily and resynced when `setLevel` is called elsewhere in Auto. Still open: per-frame allocation and sort in the median; rAF deltas cannot show headroom below vsync, so at 60 Hz Auto never steps up (GPU timer queries could); (**fixed in M2a.3 Task 1:** the long-frame rule now needs consecutive frames and a 5 s cooldown) the long-frame rule ignored the warm-up, so a strong GPU whose start-up (shader compiles, HD texture uploads) gives three frames over 250 ms in a row would drop to Low and, at 60 Hz, stay there. Not seen on the Intel UHD probe, which loads no HD tiers. **Closed in H1 (Task 7):** the rAF headroom item. Auto reads the GPU time from the GPU timer, so it steps up on real headroom at 60 Hz, and the median uses a reused array. The step-down threshold is now 20 ms (spec §12).
- **Done in the final review.** **Q and E keys.** Not filtered for Ctrl, Cmd or Alt, nor for key auto-repeat (rapid composer remounts).
- **Streaks and rays.** Streaks read as a soft glow rather than crisp lines. **God rays are not masked by bodies (fixed in M2a.3 Task 2):** the cause is the composer's default `autoClear`, which clears the depth `GodRaysEffect` copies into its light target. It is not the log-depth formula: `DepthMaskMaterial` belongs to `SelectiveBloomEffect`, which the app does not use. Partial occlusion therefore draws rays from the hidden part of the Sun across the planet; only the float64 opacity dims them. `autoClear={false}` with the proxy at 1.02 of the Sun's radius fixed it in a temporary test, but it reverses [[0007-tone-mapping-and-exposure]]; still to check: golden 3-sun, the earlier square artifact, the leak test. (The Saturn far-side softness was fixed by `DOF_RADIUS_RANGE`.)
- **Tests and cleanup.** The flare opacity inversion now has a regression test (`flareOpacity`, final review). The `maxExcess` streak test is string-match only; forced-preset e2e checks attributes only; no Medium assembly e2e (done in H1 Task 4: "Medium assembles exactly the passes data-fx reports"); layout e2e relies on a 500 ms wait; `useSunFx` leaves effect values stale if the Sun is missing; per-frame allocations in `EffectsStack` and `useSunFx`; the CoC patch string compare runs every frame; atmosphere intensity 0.45 also dims the effects-off view. **Closed in H1 (Task 6):** the per-frame allocations in `EffectsStack` and `useSunFx` and the CoC patch string compare every frame are gone.
- **Loader.** `vite build` with the virtual tier module is not exercised by a test; the plugin has no watch (restart dev after `textures:hd`); `useTieredTexture` unmount cleanup depends on `releaseAll([cache])`.
- **Display changes.** The Canvas pixel ratio goes stale when the window moves to a monitor with a different `devicePixelRatio` (deferred by the final review).
- **Dev warnings.** `THREE.Clock` deprecation warning from a dependency; Vite warns that the config imports `./pipeline/vite/localTiers` without an extension.

## From M2a.3

Deferred minor items from [[2026-10-07-m2a3-interface-and-tour]] (summarised from the execution ledger). The Venus radar view, the interface, the Tour and the phone layout are done; none of the items below blocked them.

- **Venus radar.** **Done in M2b.4a:** the Maxwell Montes box check (1k, 1.3×) may not catch a longitude mirror; the placement guard in `npm test` (`pipeline/textures/placement.test.ts`) now fails a mirrored or half-turned radar map (Ovda, Atla, Beta Regio and Maxwell Montes). No-data (0) pixels lower the global mean and render pure black (noted in the data source). No unit test for the atmosphere hiding or the `uRadar` gating.
- **Auto quality.** No regression test that the median step-down still fires between 3 s and 5 s, and none for a long run straddling the end of the start-up cooldown. `longWithinWindowMs` is now a run total (stale name). A garbled sentence in render.md ("three loads ... two loads"). The god-ray luminance assertion is glow-dominated (margin about 2.6 grey levels); a differential patch would discriminate better.
- **Header and narrative.** Rounding crosses boundaries (59.96 s shows "60.0 s", 119.6 min shows "120 min") and "1 hours" is possible. **Done in M2b.1 Task 9:** the narrative says "orbits <parent>" for a body whose parent is not a star (`buildNarrative` takes the parent); it still says "circles the Sun" for a body with no parent given. Tests miss chip `[n]` equal to the `citationModel` numbers, Sun and Earth headers, and the bodies-in-view projection. The Facts button's visible label lacks "(F)".
- **Control panel.** Realistic is a focusable pressed button with no handler, and the disabled Exhibit button hides its "arrives in M2c" title from keyboard and touch users (use `aria-disabled`).
- **Drawer.** Focus is not moved into the drawer on open or restored on close. A highlight timeout is not cleaned up on unmount.
- **Bottom bar.** The 0-1000 slider is about 91 days per step, so a click without a drag quantises the date. Tick labels do not line up with the native thumb travel. "Outside 1800-2050" shows twice (note and status). Tests miss the outside-range note, the Stop-tour state and the published variable.
- **Labels.** The selected label can stay hidden up to about 350 ms (priority recomputed at 4 Hz). Declutter does not clip to the viewport, has no hysteresis, and panel-covered labels still compete. The label dot glow uses the text colour, not the body colour. Earth is hidden in the overview by the Sun's larger label (the priority rule); a bonus for Earth may be wanted.
- **Tour.** Exiting mid-flight pivots Orbit on the destination stop while the camera is still far. A null stop pose ends the tour instead of skipping the stop. One frame of input is dropped on exit. Reduced motion keeps the 4 degrees per second dwell rotation. Per-frame allocation in the tour path. Missing tests: mid-flight exit, start from Follow, reduced motion, a null pose. Space or Enter on the Tour button now stops the tour (fixed in the M2a.3 final review); on other focused buttons they act and also stop the tour, which is intended as user input.
- **Phone.** Footer, sky credit and tick labels are 10 px and header actions 12 px. "Show more" always renders, with a touch target of about 22 px. `controlsOpen` stays stale after resizing wider. The layout matrix now covers 800x1000, 1024x768 and 1100x800 as well as 390x844 and 1280x720. The layout specs use fixed waits (`waitForTimeout`), and the "topmost" check uses `elementFromPoint`, which is weak. No unit test for the `--header-bottom` publish or cleanup.
- **Housekeeping.** All goldens are recopied each section (grain-only churn). The `hotkeys.test.ts` describe title has a mangled section sign. `useHotkeys` reads tour state before checking the action. The 400 ms waits in the label e2e leave a small flake margin.

## From M2b.1 (Tasks 1–4, 2026-10-10)

These are minor findings from the per-task reviews, deferred for the whole-branch review after Task 10 to triage. They were copied here from the git-ignored execution ledger. Plan: [[2026-10-10-m2b1-body-details]].
- **Details schema and checks (Task 1):**
  - the test fixtures cite a generic fact-sheet source for Mars' missions and features;
  - an unused `_drop` destructure in `schema.test.ts`;
  - `validDate` relies on `Date.parse` for impossible dates; the schema's `z.iso.date()` is the real guard.
- **Fact-sheet parser (Task 2):**
  - reworded dipole tilt, longitude, offset, surface-field or pole lines silently become `null`; only strength and radius throw;
  - a reworded gas line without a "(Formula)" or "Symbol - n" shape falls into the notes instead of throwing;
  - dipole qualifiers are lost ("~0.1", "(IAU convention)", Saturn's quadrupole/octupole caveat);
  - Mercury's column-abundance ranges are dropped by design;
  - Uranus' magnetosphere is only asserted as not null;
  - `planetSheetUrl(id: string)` is not typed to the planet ids;
  - superscript conversion covers digits and ± only.
- **Zip, dBASE and Gazetteer (Task 3):**
  - commit `d4c023b` was made with one failing test, which `8df7755` fixed;
  - the dBASE reader is untested for numerics with leading spaces, short buffers and the version byte;
  - two zip tests (the ZIP64 per-entry sentinel and the cut-short stored entry) only check that some zip error is thrown, not which one;
  - Gazetteer latitudes and diameters keep the source's float noise;
  - a NaN latitude or longitude is not checked before the schema;
  - an `approvedYear` of "0000" becomes 0.
- **Quote checks (Task 4):**
  - a lower-case word before a day number still passes ("the probe 2 August 1977" counts as 1977-08-02);
  - "July of 1965", "July, 1965" and "summer 1965" pass the planned-launch year-only rule;
  - safe false fails: "Launched 20 August 1977", hostnames with a trailing dot, and a range after a capitalised word ("Earth 1,650-1,675 km" gives only 1675);
  - the 6-word minimum can be gamed;
  - `verifyInteriors` does not check min ≤ max;
  - the zero exemption applies to every range key.

## From M2b.1 (Tasks 5–9, 2026-10-15/16)

Minor findings from the per-task reviews of Tasks 5 to 9, summarised from the execution ledger. Plan: [[2026-10-10-m2b1-body-details]]. The two marked "flag" were raised for the whole-branch review. The ones about code I re-read on 2026-10-16 (the missing mean-radius warning, no fetch timeout, the source order) are still open.
- **Curated interiors (Task 5):**
  - Earth's crust is "about 30 km on land"; the oceanic crust (about 5 km) is in a separate sentence and is not a range;
  - Mars' core state "liquid" had no stored quote (**done in the M2b.1 fix wave:** it now cites the InSight page); Venus' crust (40 km mean, 65 km maximum) is unused, because a crust-only stack cannot be represented;
  - any number right after a "(km)" label counts as km (a year in a table cell would); the Sun's boundary tolerance of 3,478 km is lenient.
- **Missions (Task 6):**
  - the README example error "arrival 1965-07-14 not in any quote" names a date that is in its quote (it only shows the format);
  - Neptune's `by` wording is longer than planned; Venus Express ends on the ESA announcement date (2014-12-16; contact was lost 2014-11-28); Tianwen-1 is omitted; Earth has one current flagship (Landsat 9).
- **Build (Task 7):**
  - `buildDetails` swallows a mean-radius parse failure silently before falling back (add a warning);
  - Mercury's atmosphere has no gases (an exosphere note only), and the UI handles the empty list;
  - the earthfact page was two sources (**done in the M2b.1 fix wave:** a curated source for an already registered page is aliased, so each page is listed once); `run.ts` never removes stale details files; a data run refreshes `retrievedAt` on existing sources.
- **Store (Task 8):**
  - a non-JSON 200 or a network error gives a bare message ("Failed to fetch") that does not name the body;
  - missing tests: retry while loading, retry from missing, HTTP 500, a non-JSON 200, a hook rerender across bodies, an undefined id, StrictMode; the "keyed by id" test is weak (two keys in one map);
  - a fetch has no timeout, so a hung request stays in `loading`.
- **Drawer and header (Task 9):**
  - **done in the M2b.1 fix wave:** flag, shown precision: Mercury's dipole 0.002 renders as "0.00200 G·R³", and uncertainties render as "± 1000.0" beside "3,000 ppm";
  - **done in the M2b.1 fix wave:** flag, wording: the header says "tilted 0°" for Mercury and Saturn, where "aligned with its spin axis" reads better;
  - `detailsSourceOrder` differs from the display order for the magnetic field (reference radius before surface field), missions (stored order, not launch order) and features (total before rows), which only affects the order of the Sources list;
  - **done in the M2b.1 fix wave:** Mars' interior showed one end of each stored range, so the crust "0–50 km deep" and the mantle "10–1,560 km deep" overlap without explanation;
  - the narrative adds "%" without checking the gas unit, and gas-name casing differs between the list and the narrative.
- **Deferred from the M2b.1 whole-branch review (for M2b.2 and later):**
  - **Apollo 8** orbited the Moon, not Earth; it was removed from Earth's missions and belongs with the Moon in M2b.2 (source `nasa-mission-apollo-8`, page https://www.nasa.gov/mission/apollo-8/, quote "crew Frank Borman, James Lovell Jr., William Anders Launch Dec. 21, 1968 SPLASHDOWN Dec. 27, 1968"). **Done in M2b.2:** it is the Moon's orbiter entry (launch 1968-12-21, end 1968-12-27), with that quote.
  - **Moon narrative:** `narrative.ts` writes the average distance as `sma.toFixed(2)} AU`, so the Moon (about 0.0026 AU) would read "0.00 AU"; use a unit that fits (for example km) in M2b.2. **Done in M2b.2:** for a satellite the narrative uses the mean distance from the parent through `formatKm` ("The Moon orbits Earth every 27.3 days at an average 384,400 km").
  - **Akatsuki:** its end of operations in 2024 is unverified against an official page.
  - **Dropped fact-sheet qualifiers:** "varies with pressure", "~" and "(IAU convention)" are lost in the parsed values.
  - **Header citation scroll:** a header citation's scroll target can move once the details load (the details sections are inserted above the Sources list).
  - **Mission counts:** after removing Apollo 8 the data holds 43 mission entries covering 39 distinct missions (the Voyagers and a few others repeat across bodies); earlier notes said "44 missions".
  - **Stated decimals:** the parser keeps numbers, not their written decimals, so Jupiter's dipole strength reads "4.3" where the sheet writes "4.30" (nothing is invented); recording the raw text would print it exactly.
- **End-to-end (Task 10):** done. "cites the official imagery for Earth" was a timing race in the test, not a combined-run flake: it pressed **F** right after `goto`, but F does nothing until the URL target is selected, which lands with the canvas (about 1 failure in 5 under `--repeat-each=5 --workers=4`). The test and the new details tests now wait for the canvas first.
- **Whole-branch review leftovers (M2b.1):** the 390×844 Mars screenshot in `Assets/m2b1/` shows the Interior wording from before the fix wave and should be retaken. Stated decimals are not recorded, so Jupiter's dipole shows "4.3" where the sheet says "4.30".

## From M2b.2 (Tasks 1–10, 2026-10-29/30)

Minor findings from the per-task reviews, summarised from the execution ledger. Plan: [[2026-10-29-m2b2-moon]] (the full list by task is in its Execution record). Closed in this section: the Apollo 8 and "0.00 AU" items above.
- **Ephemeris and fit (Tasks 1–5):**
  - the last-instant Chebyshev test checks finiteness only; a multi-satellite parent would apply the barycentre shift twice and a satellite of a satellite is order-dependent (none exist);
  - the Horizons cache name lacks the step and chunk length, so a changed constant can reuse stale offline data; `roundTo` is wrong for steps like 0.5 (only 0.001 is used);
  - `heldOutSummary.sampleCount` (366,832) includes about 120 samples past the table end that were skipped; held-out samples outside the table get a silent 1 % tolerance;
  - Earth's `centreCheck` is radial and understates the tangential error (11.8 arcsec is about 8,500 km);
  - `jplSatElem.ts` turns an empty cell into 0 and reads columns by position; `nssdcMoonSheet` does not check the x1e24 and x1e6 scales; the path `solar-system/ephemeris/moon.json` is hard-coded in several places;
  - `states.get(id)!` in `updateBodies` and `liveStats` can crash with empty tables; `systemState` allocates a new Map every frame.
- **Scene and UI (Tasks 6–7):**
  - the `useLabelDeclutter` hidden flag is redundant and the hook wiring is untested; raycast is off on the main mesh only; a missing parent leaves `bodyHidden` at its last value; the label datum can be stale by 0.25 s when the hidden state flips;
  - the Phase chip and `liveStats` have no fixed-date value check; Header tests do not assert the Moon narrative or the light-time chip; the "parent is Earth" check is duplicated in `Header.tsx` and `narrative.ts`.
- **Details (Task 8):**
  - the Moon has no Discovery section (no official "known since antiquity" sentence found); the exosphere `upperLimit` is hard-coded; an unknown gas formula falls back to the gas name; `magneticField` in `interiors.json` is honoured only for the Moon; a missing caveat paragraph gives an empty note; date-only second quotes are safe only by convention.
- **Textures (Task 9):**
  - `rasters.ts` has a non-null assertion on the TIFF probe; the 16-bit check is duplicated with a misleading "signed" message; `unsigned16` is ignored when band is not 0 and is keyed on the product id; no big-endian unsigned test; no north-south flip check for the Moon colour map.
- **Shading (Task 10):**
  - `eclipseLight` floor is additive and brightens the penumbra (use `max()`); the mu clamp of 1e-3 can speckle limb pixels on relief-mapped bodies; the atmosphere eclipse shade is one midpoint sample and applies to every shell (Venus, Mars too); the eclipse tint colour is Earth's for any shadowing atmosphere (revisit for Mars's moons in M3); no GLSL unit tests for `eclipseLight`;
  - a bright atmosphere and bloom haze covers Earth's full day side at close range (golden 6d). It is not from this section; a shell and bloom tuning pass is suggested.

## From M2b.3 (Tasks 1–9, 2026-10-30 to 2026-11-06)

Minor findings from the per-task reviews, summarised from the execution ledger. Plan: [[2026-10-30-m2b3-explore-interior]] (the full list by task is in its Execution record).
- **Debt (decided, not done):** move the "about" and "(global average)" qualifiers out of the UI wording table (`WORDING` in `src/ui/interiorText.ts`) into the data. The details schema would gain a field (for example `stated.approx` or a `note`) that the pipeline fills from the quoted sentence and checks. Today the table drifts if a layer id changes. It covers Saturn's diffuse core ("about 60 %") and the Venus crust and mantle top ("about 20 km deep (global average)"), and it also shows in the facts drawer.
- **Data and pipeline:**
  - a `quoteUrl` open copy is host-checked only and cannot prove it is the published version; `DOI_PATTERN` accepts any non-space tail (the `url` equality guards it); `canonicalJournal` looks aliases up on a plain object (prototype keys; not a bypass);
  - Jupiter's illustrative metallic-hydrogen layer (63 to 81.5 %) sits outside NASA's "perhaps halfway" onset because the dilute core already reaches 63 %; the Venus crust's outer bound 0 carries the crust quote (README rule 8 allows it);
  - the Task 4 fix commit carries `generatedAt`-only changes in the Jupiter, Neptune and Uranus details files;
- **Geometry (`core/interior`):** the last layer is not forced to the centre and gaps are kept in the geometry (`checkDetails` rejects them in data); a tiny innermost layer is flagged thickened though unchanged; an infinite radius collapses to the floor.
- **Composition chart:**
  - uncertainty formatting differs from the drawer (`formatNumber` against `toFixed(1)`); zero or negative gases are dropped silently and that is untested; React keys built from the formula name could collide; no tests for ties, a bar on a decade boundary, hover and the uncertainty column;
  - tick thinning starts at 480 px, so 481 to 530 px may touch (raise to about 560 px); the fixed 8.4 em value column is tight for "≤ 40,000 per cm³"; the tooltip closes when focus moves from a row to its `[n]` link; `CompositionChart.tsx` was reformatted to double quotes (the repo uses single);
- **Scene (Explore):** `frame.exploreCamera` is cleared only at camera restore (stale, harmless); per-frame allocations in `useExploreTransition`, `exploreShellUniforms(null)` and the `InteriorModel` `useFrame`, and `matchMedia` is read every frame; the frozen orientation can be null on the first frame; the `createBodyMaterial` wrapper test is string-based; bloom stays full on the Sun when another body is explored (the flare and rays now fade). **Closed in H1 (Task 6):** `matchMedia` is read once and follows its `change` event. The other per-frame allocations named here stay open.
- **Overlay and labels:** `InteriorLabels` reads the reserved rects and writes opacity every frame (cache on resize); `bridge.narrow` is set during render, `bridge.items` can be stale and the `[]` fallback re-runs the measure; the chart dialog has no `aria-modal` or focus trap; with the card open on desktop the right-side labels move below it and their leaders get long; a leader can cross the cut face; on a phone a dot can cover a small core (Earth's inner core in Half-section; the list and the card are the way in).
- **Tests:** the leave-while-opening pixel threshold (noise + 0.05) is tight under SwiftShader; the `app.spec.ts` citation-highlight check was loosened for timing (outside the section's task files; the app is unchanged; call it out in the PR); `golden.spec.ts` waits a fixed 1,500 ms for bloom and depth of field.
- **Looks:** Jupiter's violet stays light (AgX caps violet saturation); the Sun's cap reads cream (the existing photosphere material under the exposure floor).
- **Needs a real GPU:** the bounded negative in the interior colour push (see [[scene]] and the session note). **Closed in H1 (Task 8):** shot on the Intel UHD at High (`Assets/h1/`); Earth's interior is not clipped (inner core mean 229/227/224, max 245).

### From the M2b.3 whole-branch review, fix wave and re-review (2026-11-14/15)
Fixed in the wave and removed above: the drawer's "illustrative size" placeholder, chart `[n]` links with no target, the camera fit on a turned phone, Saturn's black map band in Explore, the Saturn and Uranus goldens. What is left:
- **Map no-data areas outside Explore:** the fills (Saturn's band, the Uranus and Neptune coverage) apply only while the body is open in Explore; normal views still show them where visible. The user decides whether the fill should apply everywhere.
- **Depth ruler:**
  - with the card open on a 1280 px screen it shows bare ticks (compact mode); the card carries the selected layer's numbers;
  - a thickened crust's tick (Earth, Venus, Mars) sits at the drawn, thicker radius but shows the cited depth; the ruler does not say "drawn thicker" (the card does);
  - Saturn's tick spacing is about 3 % off linear (fractions drawn against the equatorial radius and flattening, values from the mean radius; accepted in finding 12);
  - it writes about 50 DOM and SVG attributes every frame even when nothing moves (not profiled);
  - its `[n]` and the labels' `[n]` are tooltips, not links.
- **Soft bands:** the gradual edge blend is subtle on Jupiter and Saturn in Exploded (the colours either side are close); the face shows it clearly. `GRADUAL_BAND` 0.12 R is an illustrative choice.
- **Tests:** the leave-while-opening end-to-end test fails when one SwiftShader frame takes longer than about 0.6 s (machine load); it passed alone and in reruns. Full runs on a loaded machine also had first pages still loading after the 5 s canvas wait. The shader tests for the map fill and the soft band are string checks only.
- **Looks:** Mars Half-section was not re-shot after the tiling fix (unit-tested; the face code is shared). Mercury opens on its night side from the default direction (real lighting). **Done in M2b.4a:** Explore now opens on the sunlit side.

## From M2b.4a (Tasks 1–11, 2026-11-15)

Minor findings from the per-task reviews, summarised from the execution ledger. Plan: [[2026-11-15-m2b4a-feature-pins]] (the full list by task, and every ruling, is in its Execution record). The whole-branch review is done (verdict: with fixes) and its fix wave closed the items it names below as fixed; a scoped re-review is still to do. Closed in this section: the Venus radar mirror item ("From M2a.3") and the interior phone dots drawn while hidden (fixed in Task 11).
- **Gazetteer and ids (Task 1):** `toItem` returns id `''` and `allFeatures` then mutates it; the shared-name id assignment depends on diameter order; no test for link-less rows never merged, nor for a name that folds to an empty id; the duplicate-id check test never showed RED.
- **Placement guards (Task 2):** `bodies.json` is parsed once per body in `beforeAll`; `!` on `find` gives a poor error; module-level mutable maps in `placement.test.ts`; Mercury has no second clean-prior feature (Hokusai replaced the weak Caloris prior in Task 4); the Venus planitiae have no consistent radar sign and are not guarded; ~~Earth's half-turn is caught by one guard only (Lake Superior)~~ (closed in Task 12: Hudson Bay and Fujisan added, at least two guards must catch); no `surfacePoint` RED run.
- **Landmark pipeline (Task 3):** `WITH_WORD` accepts an unsigned number after "latitude" or "longitude"; the hemisphere-word path could match "10 km east"; a blank line in `pipeline/reference/README.md` splits the Files list, and one sentence there is stale; no RED run recorded.
- **Landmark sentences (Tasks 4 and 5):**
  - weaker sentences still kept for lack of better (Task 13 replaced or dropped the rest): Venus Gula Mons and Sapas Mons (mostly coordinates); Mare Imbrium (the quote also names Orientale); Meridiani Planum (mission-led); Elysium Planitia's sentence starts "Just north of the divide"; Syrtis Major Planum is quoted as "Syrtis Major" (the least certain name match);
  - dropped in Task 13 for want of a good official sentence: Nathair Facula, Fonteyn (Mercury), Sif Mons (Venus);
  - sizes in some quotes differ from the Gazetteer size on the same card: Mare Humorum 825 km against 420 km (the basin against the mare), Artemis 2,100 against 2,600, Mead 280 against 270;
  - typos kept from the pages (Tycho "is an one of");
  - GNIS points: the Mississippi at its delta, the Grand Canyon at its west end, Antarctic points coarse; Mount St. Helens shows as "Mount Saint Helens" (the GNIS name);
  - an import sits below a `describe` in `landmarks.test.ts`; the "would be caught" guard tests need only one guard to fail.
- **Store, URL and keys (Task 6):** the keys 1/2/3 test could not have failed; `selectFeature` sets view `whole` without going through `setView`; `featureSeq` is not reset by enter or leave (by design); no RED run.
- **Camera (Task 7):** the turn target has no `EXPLORE_CAMERA.tiltRad` (the entry has); a tap-jitter rotate delta in the same frame as a pin click would cancel the turn; the azimuth near a pole is arbitrary; no RED run. (Fixed in the fix wave: an unknown id stops the per-frame lookup, and `featureTurnPlan` has a test for the tab change.)
- **Overlay (Task 8):** the Venus radar tag waits for ready details while the radar map shows during load; the focus tests call `setTab` rather than a real key event.
- **Pins (Task 9):**
  - Mercury's Apollodorus dot sits about 15 km off the crater centre (likely the Mercury map's alignment; the Moon, Mars and Earth are centred by the same code);
  - Explore opens on the sunlit side, so Earth can open over an ocean (the Pacific at the usual test date), with the US pins bunched at the limb;
  - per-frame allocations in the projector (objects, a Map, a filter array; at most 22 pins; the forced layout was fixed in the fix wave); the `fonts.ready` callback is not cancelled on unmount; the 25-pin layout test uses synthetic reserved rects;
  - a dot within 11 px of the viewport edge disappears (`PIN_DOT_INSET`); a missing dot counts as shown for naming (no effect);
  - on a phone two numbered dots overlap where two landmarks share a spot (Gale and Aeolis Mons; Hawaii's two volcanoes).
  - with both the card and the list open at 1280x720 no pin name fits, not even the selected pin's (the list covers the left name column, the card the right one, and a name may move only 7 % of the height); the card carries the selected name. A design call for the user or the whole-branch review.
- **Card and list (Task 10):** `cite()` returns null silently when a source has no number; `FeatureList` and `FeaturePins` import `useNarrowViewport` from `ExploreOverlay`, which imports them back (a circular import, existing pattern); no render-level accent-folding test; the `FeatureList` open-focus effect on remount.
- **Whole-branch review, not fixed (fix wave):**
  - `schemaVersion` stays 1 although three details fields became required (a stale cached file fails to parse and shows the load error, now visible on Surface);
  - no Magellan credit inside Explore (the spec asks only for the radar tag);
  - `WITH_WORD` and the "10 km east" parsing must be tightened before the first quoted position is added;
  - keyboard reach of the pins (F11): the label layer sits before the overlay in the page, so Tab from the Surface tab never reaches the pins (Shift+Tab does). The fix needs the pins to move out of the scene's isolated label layer (they would then sit above the panels), more than a small reorder, so it was left; the All features list gives a full keyboard path;
  - a feature picked from the far side can land on the night side after the turn (real lighting; the pins stay bright): look at one before calling the section done.
- **Needs a real GPU:** the pins and names over the full effects stack (checked on SwiftShader only). **Closed in H1 (Task 8):** Mars Surface on the Intel UHD; pins and names read clearly over the full stack.
- **From Task 12 (Earth landmarks from other official sources, 2026-11-16):**
  - left for later by the user (2026-11-16): the feature list stays open beside the card on desktop ("we will hande the UI clutter at a later point"); Tab does not reach the pins from the Surface tab ("will be handled later").
  - the feature light is not labelled illustrative on screen; `quoteSizeKm` reads only widths in km ("miles" alone, or "in size", is not read).
  - a bad record id or GNIS area in `pipeline/run.ts` is reported only as "record not found", without the reason; the LINZ scope test is "has a land district", not a list; `parseCsv` has one test (CRLF inside quotes, no final newline and a trailing empty field are untested).
  - the GEOnet Names Server is still unreachable and would cover wide places (the Himalaya, the Sahara, the Amazon); the Great Barrier Reef has no record in the Australian gazetteer;
  - the whole LINZ gazetteer (about 21 MB) is fetched for two records, since its record pages are a browser app; it is parsed once per run;
  - record names are the databases' own (Fujisan, Popocatepetl, Eyjafjallajokull, Tenerife for Teide, "Réservoir Manicouagan"); NOAA morphology "Unknown" fails the build by design;
  - the national-scope check reads the record's own territory field (NRCan province code, LINZ land district), not its coordinates;
  - Whakaari / White Island measures as water on the 1k map (the island is smaller than the 0.4° disc), so it cannot be a land guard; Kilimanjaro and the Mid-Atlantic Ridge would also discriminate and are spare guards.
- **From Task 13 (Australia and the weak sentences, 2026-11-19):**
  - ~~`npm run data` fails on the network~~ fixed 2026-11-19: Venera 7 and 13 now cite the NSSDCA Venus Exploration Timeline.
  - ~~the pipeline's fetches have no timeout~~ fixed 2026-11-19: a two-minute limit, and an empty page counts as a failed fetch.
  - Australian records' precision varies by authority (Gosses Bluff `-23.8, 132.3167`); Western Australian names are in capitals, so those cards show the common name with "(CGA name: SHARK BAY)";
  - Australian candidates with a record but no sentence searched far enough: the Bungle Bungle Range, Mount Kosciuszko, the Nullarbor Plain, the Great Sandy Desert; the Great Dividing Range has one record per state.

## From M2b.4b (Tasks 1–8, 2026-11-19 to 2026-11-20)

Minor findings from the per-task reviews, summarised from the execution ledger. Plan: [[2026-11-19-m2b4b-fields-and-aurora]] (every ruling and the full list by task are in its Execution record). The whole-branch review is done (verdict: with fixes); its fix wave is in the plan's Execution record, and the scoped re-review is done (2026-11-20; one Minor parked, below).
- ~~**The Fields framing**~~ fixed 2026-11-20 in the final review's fix wave: a 12-radii framing cap, a fit on both axes, a zoom-in to 1.2 radii, a side-on entry and the phone sheet inset (see [[camera]] and the plan's "Final review fix wave").
- **From the final review (left for later):** the Explore `ready` gate in `useExploreTransition.ts` needs interior layers, so a dipole body with no interior would never open Fields (no effect today: all six dipole bodies have layers); Mars's "as indicated in this map" and Earth's "These air molecules…" are exact quotes that read oddly alone (replacing them needs new source research); Jupiter's tilt row "toward 200.1°" does not say west (System III) (saying so needs the SPDF page cited on the card).
- **Data and pipeline (Task 2):** `buildDetails.test.ts` does not test the "only when" half of a rule; the 5-word case in `fields.test.ts` accepts either error; the `fields.json` id `nasa-science-earth-facts` aliases `nasa-science-earth` (resolved by URL; reuse the id); ~~`DEGREE_UNIT` also matches "degrees Celsius"~~ fixed in the final fix wave; no failing run was captured for the dipole, `fields.ts`, schema and checks tests.
- **Gaps in the data:** no NASA or ESA web page states a magnetopause distance for Mercury, Saturn, Uranus or Neptune (they draw three inner shells only); no auroral latitude for the giants ("position illustrative"); Uranus's tilt convention rests on model coefficients, not a sentence; Uranus's and Neptune's tilt directions are as at the Voyager 2 flybys.
- **Store and keys (Task 3):** `sectionVisible` and `featureTurnPlan` repeat a literal view union instead of a shared type; `hotkeys.ts` and `hotkeys.test.ts` are not UTF-8 (ISO-8859, CRLF).
- **Transition and camera (Task 4):** the Fields transition tests are regression guards only, with no test of the hook wiring; `rings.ts` imports `interiorOpen` from `scene/interior/exploreFrame` (cross-folder); the import order in `exploreFrame.test.ts`; ~~`explore.test.ts` hardcodes Jupiter's 98.04~~ fixed in the final fix wave (computed from the data); `featureTurnPlan`'s literal view union is now `ExploreView`.
- **Drawing (Task 5):** `matchMedia` called every frame in `FieldsModel.tsx`; ~~the `AuroraOvals.tsx` shimmer comment~~ fixed in the final fix wave; `FieldParticles` builds resources when empty; uniforms defaulted, then set in effects; `uNose` is 0 until the first frame (the group is hidden then); the `tailStretch` code in `FIELDS_SUN_GLSL` is dead in the `FieldLines` fragment shader; the GLSL rules are covered only by the CPU replay, a constant test and a screenshot. **Closed in H1 (Task 6):** `matchMedia` in `FieldsModel.tsx` (one cached helper now).
- **Card (Task 6):** the radii noun comes from the body id; no store test for the card's reset on leave and enter; ~~Fields with details `missing` shows nothing~~ fixed in the final fix wave ("No field data yet"); the placement of `.explore-card__lead` in the CSS.
- **End-to-end (Task 7):** ~~the reversal fallback in `fields.spec.ts` passes when the view never closes~~ fixed in the final fix wave (it asserts the view closed); the error-listener boilerplate in `golden.spec.ts:277-281` is copied; `aurora` is always true in `golden.spec.ts:266-298` (a dead branch); `fields.spec.ts:109` `toBeFocused` couples to Task 4's focus; the interior mid-transition test in `explore.spec.ts` has the same slow-frame risk.
- **Camera (final fix wave re-review):** leaving Fields for Surface within 0.8 s of entering lets the side-on turn finish on Surface; cancel the Fields turn when the view is no longer `'fields'`.
- **Needs a real GPU:** the Fields view (lines, particles, shell and aurora under bloom) was checked on SwiftShader only. **Closed in H1 (Task 8):** Earth and Jupiter Fields on the Intel UHD; lines, particles and aurora read, with look notes in "From H1".

## From M2b.5 (Tasks 1–9, 2026-11-26 to 2026-11-27)

Minor findings from the per-task reviews, summarised from the execution ledger. Plan: [[2026-11-26-m2b5-chapters]] (the rulings and the full list by task are in its Execution record). The whole-branch review is done (2026-11-27); the items its fix wave fixed are struck through.
- **Cloud shadows (M2b Earth chapters): still open.** Chapters do not need them. The item above stays as it is.
- **Chapter model (Task 1):** text parts built from data strings rely on the data having no digits (the all-files test guards it); untested branches (dipole Fields rows, the Dipole strength fallback, the `other` quote, the innermost branches, the 3-landmark cap); a name ending in "." would render ". ."; one `beatDurationS` assertion restates the formula.
- **Store (Task 2):** `start` and `open` outside Explore leave a session with Explore off; `goTo` and `finish` have no `bodyId` guard; no test of the "Explore on another body" branch, nor that `enter` resets the missions state.
- **Timeline (Task 3):** the `endDate` clamps are untested; the axis is `aria-hidden`; a test closes the panel through the store, not the key.
- **Player (Task 4):** the chapters list is captured when the timer is armed; missing tests (resume re-applies the scene, replay after finish, an unknown chapter appearing late, a user action in the lead window, StrictMode); the interrupt test uses a plain `Event`.
- **Bar (Task 5):** ~~the `ChapterBar` and `ExploreOverlay` import cycle~~ fixed in the final wave (`narrowViewport.ts`); ~~the positive assertion~~ fixed; a test uses a class selector; a redundant `!playing` in `cardShown`.
- **Keys (Task 6):** untested: Esc while playing with the missions panel open, C during a Tour, a typing target; Ctrl, Meta and Alt chords pause; `hotkeys.test.ts` import order (and it is still Windows-1252).
- **Camera (Task 7):** a NaN `deltaS` would give a NaN drift; no integration test of the wiring. The framing does not leave room for the chapter bar: it covers the lower body at 1280x720, and a pin dot sits under the glass on golden 10 (a camera inset, later).
- **End-to-end (Task 8):** ~~the held-timer patch is copied in two specs~~ fixed (`e2e/holdTimers.ts`); ~~the Earth Fields caption reads "Tilt: Dipole pole ..."~~ fixed (M1); a `waitForTimeout(300)` in the Esc loop; the drag uses fixed canvas fractions.
- **Final review, open:** M5 (focus is lost when the bar or a card unmounts under it), M6 (Tab and Shift+Tab pause the chapters; consider exempting Tab inside `[data-chapter-control]`), M9 (under reduced motion the progress line jumps to full), M11 (overview captions end with a trailing space).
- **Needs a real GPU:** the chapter look (bar over bright Venus, caption type) was checked on SwiftShader only. **Closed in H1 (Task 8):** the Venus chapter bar and caption read clearly on the Intel UHD; one look is still open (see "From H1": the bar over bright Venus).

## From H1 (2026-11-27)

Plan: [[2026-11-27-h1-performance]] (Execution record: rulings and the deferred minors per task). Session: [[2026-11-27-session-h1-performance]].
- **The real-GPU look (Task 8): look choices, not bugs.** The six views shot on the Intel UHD at High (`Assets/h1/`) match the SwiftShader goldens in colour and layout; no render bug was found.
  - Jupiter Half-section: the envelope and the metallic hydrogen are both deep blue; only the thin ring line tells them apart. Two clearly different tones would read better.
  - Depth ruler (Earth and Jupiter): the "0 km" label sits on the ruler's top tick, so the tick reads like a line through the text.
  - Earth Fields: at this framing the aurora is a thin red and green line at each pole, and the particles (frozen under reduced motion) are faint dots. The field lines read well under bloom.
  - Venus Missions beat: the missions panel covers Venus at 1600x900, so the chapter bar sits over the dark lower limb, not over bright Venus. The bar and caption read clearly. A beat with Venus in full view is needed to check the bar over bright Venus.

- **Final fix wave re-review (minors):** a probe that fails right after a reset is not recorded as reversed (one extra probe cycle); no test of a restore after dispose.

### Moved to H2
Both are in the program plan [[2026-11-27-next-ten-steps]], Step 2, items 5 and 6.
- **The timer-off backlog at High** (item 5). Without `EXT_disjoint_timer_query_webgl2`, the CPU runs ahead of the GPU at High, and Explore shows 1.7 to 4.3 s frames in the T4 window. Cap the frames in flight and check T4 with the timer forced off. The cause is "consistent with" the data, not established; H2 confirms it with a fence or `gl.finish` test.
- **The Sun-in-view cost at Medium** (item 6). In `overview` and `sun`, Medium costs 36 to 38 ms GPU (T3 asks 30), mostly the rays and the flare, so Auto settles at Low there (T1 missed in `overview`).

### Deferred minors (from the per-task reviews)
- **Task 1 (probe):** `removeEffects` silently ignores an unknown effect name (Task 2 added a test that every name in the breakdown exists); the chapters Auto test presses C after 500 ms while `openView` waits 1,500 ms; `VIEW` duplicates the `PERF_VIEWS` earth URL; `perf.json` maps are typed `Record<string>`, not `PerfViewId`. One unit-test failure in an early full run did not come back (possible flake).
- **Task 2 (frame-cost probe):** pass wrappers keep `t` and the frame index when the `gl` changes (dev only); a throwing pass render leaves a query open (use `try/finally`; dev only); `entries.shift()` and `find` on 1,200 entries every frame (a ring buffer would do); the median logic is copied from `frameStats`; no tests for `dispose` with an open query or `nextFrame` across several frames; a disjoint event that lands after the single flag read can slip into a later query of the same collect (microseconds; the next collect catches it).
- **Task 3 (Sun effects):** the `lensFlarePatch` test had no RED run; the `wrapped` `WeakSet` glued mid-file in `sunFx.ts` was moved above `skipWhenInvisible` in Task 6; the `secondaryGhosts` uniform following the preset at Medium is covered by the Medium test in `e2e/quality.spec.ts`.
- **Task 4 (presets):** the `EffectsStack` comment "18 at Medium" (fixed in H1); streaks are still built by `useMemo` when unmounted; the leak loop never visits Medium with effects on. The `activePasses` comment was tidied in Task 6.
- **Task 5 (Explore freezes):** wording fixes are in spec §12 (stalls 1.7 to 4.3 s; programs and textures on frames 0 to 5; "consistent with"; the 20-program figure rests on timer-on runs). Review Focus 4 has no code to pin, because no warm-up was written.
- **Task 6 (small costs):** `reducedMotion` has no `addListener` fallback for old Safari; the test fake ignores the event type, and reset does not remove the old listener (tests only); the shared median scratch array deserves a comment; `FactsDrawer` and `MissionTimeline` still call `matchMedia` directly (one-shot handlers).
- **Task 7 (Auto):** no 19 ms and 21 ms boundary tests for `downAboveMs`, which also needs a comment citing spec §12; the jitter test only fails at 18 for odd sample counts; no stale-GPU-after-step test; whether the failed-step-up block is permanent, and a second probe after 45 s, are untested; the transition gate's `runStart` can be stale after Auto is turned off mid-transition (it fails safe); no test for progress stuck at 0.5 or for re-arming after the 4 s cap.
- **Tasks 7 and 8 (watch):** one 45 s run of `explore-fields` stayed at High with no probe and did not come back in later runs. Keep the trace if it does.
- **Task 8 (final measurement):** the Fields leave-while-opening test (`fields.spec.ts`) failed once in a 142-test run under load and passed 4 of 4 alone; a likely cause is the first Fields frame compiling its programs. Keep the trace if it recurs.
