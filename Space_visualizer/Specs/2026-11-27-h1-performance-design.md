---
title: H1 Performance — Design Spec
date: 2026-11-27
status: written on the builder's judgement (the user, 2026-11-27: "start implementing each step after the other"); for the user to read; H1 implemented, the whole-branch review is still to do; not pushed
tags: [spec, hardening, performance, render]
---

# H1 Performance — Design Spec

Back to [[Home]] · Program: [[2026-11-27-next-ten-steps]] (Step 1) · Plan: [[2026-11-27-h1-performance]] · Architecture: [[render]] · Open items: [[2026-10-05-m2a1-carry-over]] · Handbook: [[Rules]], [[Code quality and requirements]]

## 1. Intent
On the dev machine (Intel UHD, an integrated GPU), Auto quality settles at Low in the normal view. High and Medium take about 100 ms a frame. This step makes Auto settle at Medium there, without changing the look at High, or it records why it cannot.

**How this spec was made:** the user asked for each step to be built in turn, on the builder's judgement. Every choice here is the builder's call, and §11 lists them. The numbers in §3 and §4 were measured for this spec on 2026-11-27.

**What the measurements say** (§4):
- The GPU spends about 81 to 87 ms a frame at High and Medium. About a third of that is the **lens flare**. Its shader does all its work for every pixel even when the Sun is off screen.
- **MSAA** and the **detail effects** (depth of field, streaks) take most of the rest. The scene itself takes 7 to 11 ms.
- **God rays and depth of field already run at half resolution** (the library default). The program plan's item 3 is already true.
- **Explore and chapters cost the same as the normal view**, but `requestAnimationFrame` times there read 16.7 ms, so Auto keeps High. Explore also **freezes for 1 to 6 s** at a time.
- The page's glass blur is **not** a cost worth fixing (under 5 ms).

## 2. Goals, non-goals, anti-goals
**Goals**
- Auto settles at **Medium** in the normal views and in Explore and chapters on the dev machine (§6).
- Explore and chapters lose their multi-second freezes.
- One way to measure, used before and after every change: the extended `npm run perf` (every view the step names) with a frame-cost probe in dev builds (GPU time per frame and per pass from the GPU timer, CPU time otherwise).
- Auto reads the GPU time when the timer exists, so its view of the frame is right in Explore and it can step up on a 60 Hz display.
- The small per-frame costs named in the carry-over are gone: `matchMedia` read every frame, per-frame allocations, the copy and sort in the Auto median.
- A real-GPU look at the four views checked on SwiftShader only, with screenshots in `Assets/h1/`.

**Non-goals**
- A change to the look at High. The goldens are taken at High.
- A new preset, new effects, new data or new sources. No value shown in the app changes.
- A discrete-GPU check. It stays optional and unmeasured (program plan, Step 1).
- Cheaper base shaders, or a cheaper interface. The scene takes 7 to 11 ms on the GPU and the glass under 5 ms (§4), so there is little to win. *(my call)*

**Anti-goals (a failure even if it works)**
- A change with no before-and-after numbers.
- A look change at High that the goldens or their guards do not catch.
- An Auto rule that makes a strong GPU step down, or oscillate.
- A Medium that shows no flare or rays when the Sun is in view. A cheaper version is fine; none at all is not.

## 3. Baseline (measured 2026-11-27)
**Machine:** the dev machine. Renderer `ANGLE (Intel, Intel(R) UHD Graphics (0x0000A78B) Direct3D11 vs_5_0 ps_5_0, D3D11)`. Chromium from Playwright, headless, `--use-angle=d3d11`, 1600x900, device pixel ratio 1. `EXT_disjoint_timer_query_webgl2` is available, and no disjoint event was seen. Branch `h1-performance` at `312ea3c`. Frame times are `requestAnimationFrame` deltas, so they come in 16.7 ms vsync steps.

### 3.1 `npm run perf` as it is
Command: `npm run perf` from PowerShell. It measures one view only: the Earth golden view (`target=earth&dist=36000&azSun=90&el=12&fx=1`), 5 s after a 3 s settle.

| Preset | Median | p95 | Frames in 5 s |
|---|---|---|---|
| High | 100.0 ms | 100.1 ms | 52 |
| Medium | 83.4 ms | 100.1 ms | 56 |
| Low | 16.7 ms | 16.7 ms | 301 |

Auto, starting at High, `data-quality` every 500 ms for 20 s: `high` for 1.5 s, `medium` for 5 s, then `low`. It settles at **Low**, with no reversal. The select and deselect hitch at High: 116.7 ms after, against 100.1 ms before (medians of six).

### 3.2 The views the step names
`npm run perf` cannot measure the overview, the Explore views or chapters playing, and it has no GPU time. Temporary probes (same browser settings; in the git-ignored `.superpowers/sdd/h1-probe/`, not committed) measured them the same day. Plan Task 1 and Task 2 make this part of `npm run perf`.

**Frame times** (`requestAnimationFrame`, medians in ms, 5 s after a 4 s settle) and Auto:

| View | URL (all with `jd=2461317.5&pause=1&fx=1`) | High | Medium | Low | Auto settles at |
|---|---|---|---|---|---|
| Earth view | `target=earth&dist=36000&azSun=90&el=12` | 100.0 | 99.9 | 16.7 | Low (h 2 s, m 4.5 s) |
| Overview | (no target) | 100.0 | 83.4 | 16.7 | Low (h 2.5 s, m 4.5 s) |
| Explore Surface | `target=earth&explore=1&view=surface` | 16.7 * | 16.7 * | 16.7 | High |
| Explore Exploded | `…&view=exploded` | 16.7 * | 16.7 * | 16.7 | High |
| Explore Half-section | `…&view=section` | 16.7 * | 16.7 * | 16.7 | High |
| Explore Fields | `…&view=fields` | 16.7 * | 16.7 * | 16.7 | High |
| Chapters playing | `target=earth&chapter=overview`, then key C | 16.7 * | 16.7 * | 16.7 | High |

\* Not a true frame time; see the GPU times below. The Explore spread (6 s window after a 6 s settle) shows the freezes:

| View | Preset | Frames in 6 s | Median | Mean | Longest frames |
|---|---|---|---|---|---|
| Explore Surface | High | 57 | 16.7 | 118.8 | 1,453 and 4,400 ms |
| Explore Surface | Medium | 157 | 16.7 | 43.4 | 4,217 ms |
| Explore Exploded | High | 187 | 16.7 | 36.0 | 1,128 and 2,517 ms |
| Explore Exploded | Medium | 150 | 16.7 | 40.0 | 3,519 ms |
| Explore Fields | High | 266 | 16.7 | 22.6 | 150 and 1,451 ms |
| Explore Fields | Medium | 169 | 16.7 | 49.9 | 5,633 ms |
| Chapters playing | High | 104 | 16.7 | 65.2 | 5,067 ms |
| Chapters playing | Medium | 104 | 16.7 | 61.8 | 4,717 ms |
| Earth view (for comparison) | High | 62 | 100.0 | 97.3 | 100 ms |

In one run Explore Fields at Medium gave a single 10.4 s frame. Auto ignores single frames over 250 ms, so it keeps High.

**GPU time per frame** (timer queries around each composer pass, 3 to 8 s after a 6 s settle; medians in ms):

| View, preset | Scene (`RenderPass`) | Bloom | Rays + flare | Streaks | Depth of field + exposure + tone map | Display (aberration, vignette, grain) | Copy | **Total** |
|---|---|---|---|---|---|---|---|---|
| Earth view, High | 10.7 | 7.0 | 31.5 | 13.7 | 17.5 | 5.9 | 0.8 | **87.3** |
| Earth view, Medium | 9.2 | 7.0 | 30.8 | 10.5 | 16.8 | 5.8 | 0.8 | **81.3** |
| Overview, High | 7.0 | 7.1 | 31.8 | 13.7 | 17.3 | 5.8 | 0.8 | **83.6** |
| Sun view (`target=sun&dist=4500000&az=0&el=8`), High | 11.0 | 7.0 | 31.7 | 13.6 | 17.3 | 5.8 | 0.8 | **87.7** |
| Sun view, Medium | 9.3 | 7.1 | 31.2 | 10.5 | 16.9 | 5.7 | 0.8 | **81.6** |
| Explore Exploded, High | 21.6 | 7.1 | 31.3 | 13.6 | 17.4 | 5.9 | 0.8 | **97.6** |

Explore Exploded drew 51 frames in 8 s (about 157 ms each). Explore Surface drew **4 frames in 8 s** at High and at Medium: it was frozen for most of the window. So Explore is not cheap: its `requestAnimationFrame` deltas do not show the GPU's work. Why they read 16.7 ms is not known yet (plan Task 2 checks it); Auto must not rely on them there.

## 4. Where the time goes
### 4.1 The effects
Each effect was removed at run time in a dev build (its `update` stubbed and its blend set to skip, through `window.__svComposer`), one at a time, in the Earth view. Frame-time medians in ms; each is good to about one vsync step.

| Configuration | High | Medium |
|---|---|---|
| Everything | 100.0 | 99.9 |
| No MSAA (composer `multisampling` 0) | 66.7 | 66.6 |
| No lens flare | 66.7 | 66.7 |
| No god rays | 99.9 | 83.4 |
| No god rays and no flare | 66.7 | 66.6 |
| No depth of field | 83.3 | 83.3 |
| No streaks | 83.3 | 83.3 |
| No bloom | 83.4 | 83.3 |
| No rays, flare or depth of field, and no MSAA | 33.2 | **16.7** (p95 33.4) |
| Scene only (every effect pass off) | 16.7 (p95 33.3) | 16.7 |
| Scene only, no MSAA | 16.7 | 16.7 |
| Camera effects off (`fx=0`) | 33.3 | 16.7 (p95 33.4) |

- **The lens flare is most of the 31 ms "rays + flare" pass.** Removing the flare saves about two vsync steps; removing the rays saves under one. The flare's shader (`@react-three/postprocessing` 3.1.3) computes the glare and six ghosts for every pixel, then mixes them away by its opacity (`mix(finalColor, vec3(0), opacity)`). In the Earth view, the overview and Explore, the Sun is off screen or faded, so that work is thrown away.
- **MSAA costs about two vsync steps.** The composer multisamples its half-float buffers 4 times at High and Medium. The timer does not show it as one pass, because every pass that writes the multisampled buffer pays part of it.
- **Depth of field (about 17 ms with exposure and tone map) and streaks (10 to 14 ms)** are the next largest.
- **God rays and depth of field already run at half resolution.** `GodRaysEffect` and `DepthOfFieldEffect` (postprocessing 6.39.5) default to `resolutionScale` 0.5, and `EffectsStack.tsx` passes none. What still runs at full resolution: the god-ray light target (a depth copy and the proxy), and the depth-of-field circle of confusion, mask and far fill.
- **Medium can reach one vsync.** With the flare, rays and depth of field removed and no MSAA, Medium's median is 16.7 ms.

### 4.2 The page over the canvas (not a cost worth fixing)
The Earth view with the page's blur turned off in steps (CSS added at run time). Medians and means in ms:

| Variant | High median / mean | Medium median / mean |
|---|---|---|
| As is | 100.0 / 97.2 | 83.4 / 89.9 |
| Labels without backdrop blur | 100.0 / 96.5 | 83.4 / 90.4 |
| Labels hidden | 100.0 / 95.4 | 83.4 / 90.7 |
| Panels without backdrop blur | 100.0 / 93.0 | 83.4 / 88.1 |
| No backdrop blur anywhere | 100.0 / 93.2 | 83.4 / 88.3 |
| Interface hidden, labels shown | 100.0 / 94.1 | 83.4 / 87.0 |

The glass and the labels cost under 5 ms. They stay as they are.

### 4.3 The Explore freezes
One or two frames of 1 to 6 s, seconds after a view has opened, in every Explore view and while chapters play; Explore Surface froze for most of an 8 s window. The likely cause is shader compiles: Explore's materials (`src/scene/interior/interiorMaterial.ts` and the four Fields materials in `src/scene/fields/`) are built when the view first shows them, and ANGLE on Direct3D 11 compiles slowly. This is not confirmed. Plan Task 5 confirms it with the frame-cost probe (programs compiled and textures added in each long frame) before it changes anything.

## 5. Approaches
- **A. Fix what the measurements name, one change at a time, each measured before and after (chosen).** The flare, MSAA, Medium's detail effects, the Explore freezes and Auto's reading of the frame. High keeps its look; Medium gets cheaper where it shows least.
- B. Lower every preset by one notch (for example, Medium becomes today's Low). Simple, but it throws away look that costs nothing, and it fixes neither the freezes nor Auto in Explore.
- C. Relax Auto to 30 fps (step down above 34 ms). Medium would still miss (about 83 ms), and it breaks the 60 fps rule in [[Code quality and requirements]].

## 6. Targets
All on the dev machine, at 1600x900, device pixel ratio 1, measured with the extended `npm run perf` (plan Tasks 1 and 2). "GPU time" is the frame-cost probe's median canvas GPU time.

| # | Target | Today |
|---|---|---|
| T1 | **Auto settles at Medium** in the Earth view, the overview, the four Explore views and chapters playing: the level does not change in the last 5 s of the 20 s trace, never reverses, and ends at `medium` (or `high`). | Low (normal views); High in Explore, on a false reading |
| T2 | **Medium budget, Sun off screen:** frame-time median 16.7 ms (one vsync at 60 Hz), p95 at most 33.4 ms, and **GPU time at most 14 ms**, in the views of T1. | 81 to 98 ms GPU |
| T3 | **Medium with the Sun in view** (the Sun view): GPU time at most 30 ms and frame-time median at most 33.4 ms. Auto may settle at Low there; this is recorded, not hidden. | 81.6 ms GPU |
| T4 | **No freezes:** no frame over 250 ms in a 6 s window that starts 6 s after an Explore view or chapters opened, at High and at Medium. | frames of 1.1 to 10.4 s |
| T5 | **High and Low do not get slower** in any view (GPU time within 1 ms or lower). High has no budget on this GPU. | High 84 to 98 ms GPU; Low 16.7 ms frames |
| T6 | **Goldens:** every guard in `e2e/golden.spec.ts` passes with its current threshold, and each golden image matches its reviewed copy in `Assets/` by eye (§8). | passing |

If T1 or T2 cannot be met after plan Tasks 3 and 4, §12 records why, with the per-pass GPU times, and the step closes with that record (the program plan's "or the spec's §12 says why not").

## 7. The changes
Each change is measured with the probe before and after, in the views it affects. The numbers go in the plan's Execution record.

### 7.1 Measure first: the perf probe and the frame-cost probe
- `npm run perf` measures every view in §3.2 plus the Sun view, at each preset: the frame spread (median, mean, p95, longest, frames over 50 ms and over 250 ms), the GPU time per frame and per pass, Auto per view, and the effect breakdown of §4.1. One test per view and preset, so `-g` picks one.
- A **frame-cost probe** in dev builds (`import.meta.env.DEV`, like the other `__sv` hooks): GPU time per frame and per composer pass from `EXT_disjoint_timer_query_webgl2`, CPU time per frame (from the first `useFrame` to the end of the composer's render), and the programs compiled and textures added per frame. It reads out through `window.__svFrameCost()`.

### 7.2 The Sun effects
- **The lens flare returns early when it is fully hidden.** When its opacity is 1 (as `useSunFx` sets it when the Sun is off screen, behind a body or faded by Explore), the shader keeps the input colour and skips the glare and the ghosts. When the Sun shows, the shader runs as today, so the look does not change. It is a checked string patch through the effect's `getFragmentShader` and `setFragmentShader`, like `patchCocForLogDepth`, applied once when the effect is made. It changes no blend function, so it never recompiles the pass.
- **God rays skip their sub-passes when their opacity is 0.** The result is the same, because the rays are blended at 0.
- **At Medium the flare drops its secondary ghosts** (`secondaryGhosts: false`: the six hexagons and the ring) if the Sun view misses T3 with the early return alone (reversed in §12, Task 8: Medium keeps its ghosts). *(my call; measured first)*

### 7.3 The presets
- **MSAA becomes a preset value:** High 4 samples (as today), Medium 0, Low 0. *(my call: High keeps the goldens' edges. At Medium, bloom and grain soften edges. The probe also measures 2 samples, which is chosen if it fits T2.)*
- **Resolution scales become preset values,** with today's 0.5 for both effects at High.
- **Medium's depth of field** gets cheaper in this order, stopping at the first that meets T2: its resolution scale at 0.25; then no depth of field at Medium. *(my call: the M2 spec §5 table puts a lighter depth of field at Medium. If it has to go, that is written in §12 and in the table in [[render]].)*
- **Medium's streaks** keep their light setting unless T2 is still missed after depth of field; then they go at Medium too, recorded the same way.

### 7.4 The Explore freezes
- The frame-cost probe confirms the cause: programs compiled, textures added, or neither, in each long frame.
- **Programs:** when Explore opens, the explored body's interior and Fields materials are compiled ahead with `WebGLRenderer.compileAsync(scene, camera)` (three 0.186; it uses `KHR_parallel_shader_compile` when the browser has it), while the scene keeps drawing. **Textures:** they are uploaded ahead with `WebGLRenderer.initTexture` at the same point. **Neither:** §12 records what the probe found, and T4 moves to H2.

### 7.5 Auto
- **The frame cost Auto reads** is the larger of the frame time and the GPU time, when the probe has a GPU time for that frame. In Explore this gives about 98 ms, not 16.7 ms, so Auto steps down there as it should. Without the timer, Auto works as today.
- **Step-up on headroom:** a 60 Hz display never shows a frame under 12 ms, so today Auto never steps up. With the timer, a GPU time under 12 ms for 10 s counts as headroom. The back-off rule stays, so a level that cannot hold is tried once.
- **The thresholds** (down above 20 ms since Task 7, up below 12 ms for 10 s, 3 s warm-up, 5 s cooldown) are checked against the new numbers and kept unless a number shows a reason. *(my call: they follow the 60 fps rule.)*
- The GPU timer runs in every build, not only in dev, because Auto needs it; only the read-out hook (`__svFrameCost`) and the per-pass timing are dev-only. *(my call)*

### 7.6 Small per-frame costs
- `prefersReducedMotion()` reads a cached `MediaQueryList` and follows its `change` event, instead of calling `matchMedia` every frame. Call sites: `CameraSystem.tsx`, `FieldsModel.tsx`, `useExploreTransition.ts`, `useBodyUniforms.ts` and `AppChrome.tsx` (the last is not per frame but shares the helper).
- Per-frame allocations go: the occluders array in `useSunFx`, the `sub`/`add`/`scale` temporaries in the depth-of-field focus in `EffectsStack.tsx`, the 361 points per planet that `OrbitLine.tsx` builds every frame, and the copy and sort in the Auto median.
- The depth-of-field shader patch is checked once per material, not every frame.
- They are small. The measure is the probe's CPU time per frame in the Earth view and the overview: it must not rise.

### 7.7 The real-GPU look
The four views checked on SwiftShader only are shot on this machine's GPU, at High with effects, and looked at against the visual bar: Earth and Jupiter Half-section (the interior colour push), Mars Surface with pins and names, Earth and Jupiter Fields, and the Venus chapter bar. The screenshots go in `Assets/h1/`. A render bug found here is fixed in this step; a look choice goes in the carry-over.

## 8. Goldens and their guards
The goldens are screenshots taken at High with effects (`quality=high&fx=1`), written to `test-results/golden/` and reviewed by eye against the copies in `Assets/`. They are not pixel-compared. **Their tolerances are the numeric guards in `e2e/golden.spec.ts`.** High's look must not change in this step, and these guard it:

| Change | Guard (test in `e2e/golden.spec.ts`) | Goldens to look at |
|---|---|---|
| Flare early return; god-ray skip | "god rays do not cross the planet hiding part of the Sun" (night-patch mean under 77.5) | `3-sun`, `3b-sun-behind-earth`, `3c-sun-far`, `3d-sun-partial`, `6d-solar-eclipse-2024` |
| Preset values for MSAA and resolution (High unchanged) | "earth atmosphere keeps the night side dark and the scene visible" (night under 35, day over night + 40, stars 30 to 6,000, sharpness ratio at least 0.7) | `1-earth-terminator`, `0-mars`, `2-saturn-rings`, `4-overview` |
| Explore compile ahead | the Explore goldens and their label and pin counts | `7-earth-exploded` to `7h-uranus-exploded`, `8-mars-surface`, `9-earth-fields` to `9d-phone-earth-fields`, `10-earth-chapter-overview` to `10d-phone-mars-chapter-surface` |

The Medium changes do not reach the goldens (they are taken at High). `e2e/quality.spec.ts` covers Medium's assembly and the leak test.

The goldens are re-shot once at the end (plan Task 8). If an image differs from its copy in a way the eye can see, the change that caused it is found and fixed, or the difference is written in §12 with a reason.

## 9. Testing
- **Unit tests:** the frame statistics; the GPU timer pool (with a fake WebGL context: no extension, a disjoint event, results that arrive late, a pool that runs out); the flare patch (applied once, the early return present, the visible path unchanged, a failed patch leaves the material alone); the preset values; the cached reduced-motion helper (it follows the `change` event); the Auto median without a copy; Auto with GPU time (step down on GPU time in a vsync-capped trace, step up on headroom, back-off).
- **End-to-end:** `quality.spec.ts` (assembly and leak tests, with the new multisampling); the golden guards (§8); `explore.spec.ts`, `fields.spec.ts` and `chapters.spec.ts` after the compile ahead.
- **Perf (local, real GPU):** `npm run perf` before and after each change, in the views it touches.

## 10. Out of scope
A discrete-GPU run; cheaper base shaders; the glass and labels; a new preset; WebGPU; the composer remount root cause (carry-over); the stale pixel ratio after a monitor change (carry-over).

## 11. My calls, for the user to check
1. **Targets:** Medium everywhere at one vsync, with a 14 ms GPU budget when the Sun is off screen; 30 ms with the Sun in view; High has no budget on this GPU.
2. **Half-resolution god rays and depth of field are already done** by the library. The program plan's item 3 becomes explicit preset scales and a cheaper Medium depth of field.
3. **No cheaper base shaders and no change to the glass,** because the scene is 7 to 11 ms and the glass under 5 ms.
4. **The flare returns early when hidden;** Medium drops its secondary ghosts only if the Sun view misses T3 (reversed in §12, Task 8).
5. **MSAA is 4 at High and 0 at Medium** (2 if it fits the budget).
6. **Medium's depth of field gets cheaper, and may go** (then streaks, if still needed), with the M2 spec §5 table change written down.
7. **Explore's freezes are fixed by compiling ahead,** once the probe confirms the cause.
8. **Auto reads the larger of frame time and GPU time,** and steps up on GPU headroom; the thresholds stay.
9. **The GPU timer runs in every build** for Auto; the read-out hook and per-pass timing are dev-only.

## 12. Amended while building

- **§7.3: Medium has no depth of field and no streaks.** Measured on the dev GPU (Intel UHD), Sun off screen, GPU median in `earth`: 61.5 ms before Task 4, 31.4 with no MSAA at Medium, 33.3 with the depth of field at scale 0.25 (no gain, so it was not kept), 18.7 with no depth of field, 13.9 with no streaks either. MSAA at 2 samples was as slow as 4 (55.3 ms), so Medium keeps 0. Medium's pass list is now `bloom, rays, flare, exposure, tonemap, chromatic, vignette, grain`. The M2 spec §5 table in [[render]] listed a lighter depth of field and streaks at Medium; [[render]] now matches (H1 Task 9).
- **§6 T2 is met in `earth` and missed by 1 ms in `explore-exploded`.** Frame median 16.7 ms and p95 at most 33.4 ms hold in both views. The GPU median is 13.9 ms in `earth` and 15.0 ms in `explore-exploded`. The rest of that frame is the scene itself (the render pass is 8.2 ms there), not an effect. Per-pass GPU medians at Medium after Task 4 (ms): 

| View | Render | Bloom | Rays + flare + exposure + tone map | Chromatic + vignette + grain | Copy | Total |
|---|---|---|---|---|---|---|
| earth | 4.4 | 2.5 | 4.2 | 1.1 | 0.6 | 13.9 |
| explore-exploded | 8.2 | 2.5 | 1.5 | 1.1 | 0.6 | 15.0 |
| overview (Sun in frame) | 2.8 | 2.5 | 25.9 | 1.2 | 0.6 | 33.9 |

- **§4.3 and §6 T4: the Explore freezes are not compile or upload stalls, so there is no warm-up and T4 moves to H2.** Measured on the dev GPU (Intel UHD), Explore Surface, Exploded, Section, Fields and Chapters at High and Medium. Each view was run twice: GPU timer on (the shipped path) and forced off (as in a browser without `EXT_disjoint_timer_query_webgl2`). Each run recorded the raw frame times for the first 6 s after the view opened and for the T4 window (the next 6 s), with the programs and textures added on every frame.
  - **Timer on:** no frame over 250 ms in the T4 window in any view or preset. One frame over 250 ms in the first 6 s: Explore Fields at High, 317 ms, adding 0 programs and 0 textures. The longest T4-window frame is 150 ms (Exploded, High).
  - **Timer off:** at High, every view has 1 to 2 frames of 1.7 to 4.3 s in the T4 window (Surface 2.7 s, Exploded 4.3 s, Section 3.5 s, Fields 1.7 s and 3.9 s, Chapters 2.9 s and 3.5 s). They are consistent with the backlog described in plan Task 2 (not established; H2 confirms it with a fence or `gl.finish` test): the CPU runs ahead at 16.7 ms while the GPU needs about 85 to 100 ms per frame. At Medium there is none in the T4 window; the first 6 s show one frame of 383 ms (Fields) and one of 203 ms (Chapters, under 250).
  - **No long frame added a program or a texture,** with the timer on or off (`programsAdded` and `texturesAdded` were 0 on every frame over 250 ms). Programs and textures are added only on frames 0 to 5 of a view. The first frame adds up to 20 programs and 30 textures at High (a CPU time of 0.5 to 0.8 s); that figure rests on the timer-on runs, because the timer-off runs show no frame-0 entry. Frame 5 adds about 6 textures (about 300 ms of CPU, frame-5 GPU 31 to 155 ms). All of this falls in the first second, before the T4 window starts, and holds the page for under a second. Compiling ahead would not touch the long frames in the window.
  - **So:** T4 is met with the GPU timer (the shipped path: no frame over 250 ms in the window). Without the timer, at High, it is missed by what looks like a pacing backlog (consistent with the data), which a warm-up cannot fix. That case (a browser without the timer extension, at High) moves to H2, which is to cap the frames in flight, for example by reading `gl.finish` or a fence each frame when the timer is missing. Raw numbers: `.superpowers/sdd/2026-11-27-h1-performance/perf-task5-before.json`.

- **§7.5: Auto steps down above 20 ms, not 18.** At Medium in `earth` the GPU time is 14 ms, but the page's frame deltas alternate about 15 and 20 ms (60 Hz timing jitter), so the 2 s median reads 18.0 to 18.2 ms and Auto dropped to Low. With 20 ms it settles at Medium. A real overload is far above it (GPU 40 ms or more, or frames of 25 ms). The step-up threshold (12 ms on the GPU time) is unchanged. One consequence: `explore-fields` steps up to High after about 15 s (its Medium GPU median is 10.5 ms), High cannot hold, and Auto backs off to Medium within 5 s and never tries High again. The perf check "Auto reversed direction" reports that one reversal as a failure; it is the designed back-off.
- **T1 amended: one designed probe (a single up step and back, never retried) is allowed; the Auto trace is 45 s.**
- **T1 is missed in `overview`, because the Sun is in that view's frame.** Auto settles at Low there (after one Low-to-Medium probe). Medium's GPU median in `overview` is 33.9 ms, of which rays + flare + exposure + tone map take 25.9 ms (the table above). The Sun-in-view cost at Medium (this and T3 in `sun`) moves to H2. The Auto perf test records the final level for `overview` and `sun` and asserts T1 for the other six views.
- **Auto skips frames during Explore transitions (a chapters drop at the Surface-to-Interior change, H1 Task 7).** `QualityGovernor` passes `transitioning` (the Explore store is active, its view is not `whole`, its progress is below 1 and changed within the last 500 ms; a continuous run counts for 4 s at most) as a fifth argument to `sample`. Such frames enter neither median and restart the step-up hold, like hidden-tab frames; the long-frame rule still reads them.
- **§7.2: Medium keeps the flare's secondary ghosts (H1 Task 8, the Ruling 1 re-check).** In `sun` at Medium on the dev GPU, the GPU median is 35.9 and 35.8 ms with the ghosts off and 38.1 and 38.4 ms with them on (the rays + flare pass: 25.9 against 28.1 ms). T3 (30 ms) is missed by about 6 ms either way, so the 2 ms the ghosts cost does not decide T3. Medium gets its six ghost hexagons and ring back (`flareGhosts: true`); Low keeps them off. One cost: the frame median in `sun` at Medium moves from 33.4 ms (ghosts off) to 49.9 ms (ghosts on, final perf run), so the frame half of T3, met with the ghosts off, is missed with them on. Auto settles at Low in `sun` either way. The Sun-in-view cost at Medium stays with H2.
- **Final numbers (Task 8), Intel UHD, `npm run perf`, 57 passed.** T1: not met in `overview` (Low after one probe; the Sun is in frame); met in `earth`, the three Explore views and chapters (Medium) and `explore-fields` (Medium after one probe); `sun` ends at Low. T2: not met in `explore-exploded` (GPU 14.9 ms against 14); `earth` 14.0 ms, `explore-surface` 12.8, `explore-section` 13.3, `explore-fields` 10.6, `chapters` 12.9; frame median 16.7 ms and p95 at most 33.3 ms in all six. T3: not met (`sun` at Medium: GPU 38.0 ms against 30, frame median 49.9 ms against 33.4). T4: met (timer on; longest frame 150.1 ms at High, 16.8 ms at Medium). T5: met (High is lower or within 1 ms everywhere, for example `earth` 90.0 to 66.8 ms; Low within 1 ms). T6: met (42 goldens passed; atmosphere night 17.9, day 91.5, stars 145, sharpness ratio 0.852; god-ray night patch 76.22 against 77.5). Earlier numbers in this section and in §3 and §6 are the values at the time of each task.
- **Auto resets on a new body or on entering or leaving Explore (final review I1).** `reset()` clears the blocked levels, the step-up memory, the windows and the warm-up, so a level blocked in one view is tried again in the next.
