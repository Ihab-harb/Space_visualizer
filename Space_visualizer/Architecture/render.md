---
title: render
tags: [architecture]
---

# render (`src/render`)

Back to [[Home]] · [[Overview]] · [[scene]] · Plan: [[2026-10-05-m2a2-cinematic-effects-and-quality]] · Performance (H1): [[2026-11-27-h1-performance-design]], [[2026-11-27-h1-performance]] · Decision: [[0007-tone-mapping-and-exposure]]

Post-processing, adaptive quality and the Sun-driven effects. Everything here changes how the scene is drawn, never the data behind it.

## Modules

| Module | Role |
|---|---|
| `quality.ts` | `PRESETS` (spec §5 table), `pixelRatioFor`, `canvasDpr`, `stepDown`/`stepUp`, `initialLevel`, `activePasses(level, effects)` |
| `autoQuality.ts` | The Auto controller: warm-up, median window, step down/up, cooldown, sustained long frames, step-up back-off; `resyncAuto` |
| `QualityGovernor.tsx` | Feeds frame times to the controller and writes the level to `renderStore`; installs `window.__svRenderInfo` (dev) |
| `RenderStateAttributes.tsx` | Writes `data-quality`, `data-quality-mode` and `data-fx` on `.scene` |
| `useMaxTier.ts` | Highest texture tier the level allows, or the `?tier=` override. It does not check the build: `availableRef` (`scene/textures/availableTiers.ts`) drops HD tiers the build does not contain |
| `EffectsStack.tsx` | Builds the `EffectComposer` and its passes in order; installs `window.__svPasses` and `window.__svComposer` (dev) |
| `passSegments.ts` | `segmentByAttributes` splits the effect list into runs so `EffectPass` does not reorder them; `composerGroups` adds the display pass only when chromatic aberration needs it |
| `sunFx.ts` | Per-frame Sun effects driver: god-ray proxy, flare occlusion, exposure targets |
| `exposure.ts` | Pure rules: `sunFrameWeight`, `sceneExposure`, `godRayOpacity`, `flareOpacity`, `damp` |
| `dof.ts` | Focus distance and range for depth of field, and the log-depth patch for the circle-of-confusion shader |
| `effects/AnamorphicStreakEffect.ts` | Horizontal HDR streaks from bright sources |
| `effects/ExposureEffect.ts` | Scene exposure multiplier ahead of tone mapping |
| `framePacing.ts` | Polls a GPU fence before submitting another frame when timer queries are unavailable. Auto reads the interval between submissions. |
| `effects/lowResFlare.ts` | Samples the Medium flare into an HDR texture and composites it before tone mapping. |
| `effects/lensFlarePatch.ts` | A checked patch of the flare shader: it returns its input at once while the flare is fully hidden |
| `gpuTimer.ts` | A pool of `EXT_disjoint_timer_query_webgl2` queries (`createGpuTimer`); null without the extension; drops every result of a disjoint frame |
| `frameCost.ts` | `frameCostLog`: per frame, the CPU time, the GPU time and the source (`gpu-timer` or `cpu`); `latestGpuMs()` for Auto |
| `FrameCostProbe.tsx` | Runs the timer around the composer's render in every build; the per-pass timing and `window.__svFrameCost()` are dev only |
| `frameStats.ts` | Median, mean, p95 and long-frame counts of a list of frame times (used by `npm run perf`) |

State lives in `renderStore` (see [[state]]): `mode` (auto, high, medium, low), `level` (effective), `effects` (Camera effects on or off).

## Quality model

Spec §5 table, as implemented in `PRESETS`:

| Setting | High | Medium | Low |
|---|---|---|---|
| Pixel ratio | min(devicePixelRatio, 2) | min(devicePixelRatio, 1.25) | 1 |
| Sphere segments | 192 x 96 | 96 x 48 | 48 x 24 |
| Texture tier (max) | 8k / 4k | 2k | 1k |
| Atmosphere samples | 16 | 8 | 4 |
| Bloom levels | 8 | 5 | 3 |
| Depth of field | on | off | off |
| Streaks | on | off | off |
| Grain / chromatic aberration | on | on | off |
| Flare ghosts (the six hexagons and the ring) | on, full resolution | on, quarter width and height | off |
| MSAA samples (composer) | 4 | 0 | 0 |
| God-ray and depth-of-field resolution scale | 0.5 | 0.5 | 0.5 |
| Sun rays | on | on | off |

Medium no longer has depth of field or streaks, and no MSAA (H1 Task 4; the M2 spec §5 table said "on (lighter)"). Medium's pass list is `bloom, rays, flare, exposure, tonemap, chromatic, vignette, grain`. All of these are `PRESETS` values (`multisampling`, `raysResolutionScale`, `dofResolutionScale`, `dof`, `streaks`, `flareResolutionScale`); `passesFor(preset, effects)` builds the list from them. Measured on the Intel UHD, Sun off screen, GPU median in the Earth view: 61.5 ms with MSAA 4, 31.4 with MSAA 0, 18.7 with no depth of field, 13.9 with no streaks. MSAA 2 was as slow as 4, and a depth-of-field scale of 0.25 gained nothing, so neither was kept (spec §12).

- **HD tiers** come from a build-time virtual module (`virtual:local-tiers`, `pipeline/vite/localTiers`) that lists the tier files present when the dev server or build starts. High asks for 8k but only requests tiers in that list, so a static host never produces a 404. Restart `npm run dev` after `npm run textures:hd`.
- **Canvas dpr** is driven from the level: `canvasDpr(level, devicePixelRatio)` is passed as the numeric `dpr` prop. R3F resets its own dpr on every Canvas render, so there is a single writer.
- **Phones** (coarse pointer and viewport narrower than 900 px) start at Low.
- **No MSAA backbuffer.** The Canvas is created with `antialias: false`. The composer multisamples its own buffers (4 samples at High, none at Medium and Low), so a multisampled backbuffer would only cost memory and a resolve.

### Auto rules

From spec §5: after a 3 s warm-up the controller measures the median frame time over a 2 s window. It steps down above 20 ms (18 until H1: at 60 Hz the frame deltas alternate about 15 and 20 ms, so the median read 18 ms with a 14 ms GPU time), steps up after 10 s below 12 ms, and waits 5 s after any change. Constants are in `AUTO_QUALITY`. Rulings from the M2a.2 final review:

- **Long frames.** A frame over 250 ms never enters the median: one such frame is a hitch, a tab switch or a debugger pause. Long frames that persist are evidence, though. Three **consecutive** long frames, or at least two consecutive ones totalling more than 1 s, drop the level **straight to Low**. Any normal frame resets the run, so start-up hitches separated by normal frames never add up (M2a.3: before, two compile/upload hitches about 1 s apart, 880 ms and 440 ms with normal frames between them, summed inside one window and dropped Auto to Low during start-up). This rule ignores the warm-up but not the cooldown, because the rebuild after a change compiles shaders in a few long frames. A new controller also starts the long-frame cooldown at its first sample, so this rule cannot fire in the first 5 s of page start-up or after entering Auto. The median rule is unchanged: its 3 s warm-up, and a cooldown only after a real change. A frame longer than the whole window is a pause, not rendering, and never counts. Without this rule, a renderer at about 1 fps (SwiftShader, a VM, remote desktop) never filled the window and stayed at High.
- **Hidden page.** `QualityGovernor` passes `document.visibilityState === 'visible'` with each frame. Hidden frames never count. Like any gap, they restart the 10 s "fast" hold, so a hidden tab cannot leave a stale step-up behind.
- **Back-off.** If a step-up is reversed (stepped back down) within cooldown + window (7 s), that level is blocked until the mode changes, a new scene starts (another selected body, Explore entered or left) or the page reloads. Without it, Medium at 8.3 ms and High at 25 ms on a 120 Hz display cycled every 15 s.
- **Entering Auto** resets the level to `initialLevel` (High on a desktop, Low on a phone), and the governor starts a fresh controller from it. If the level changes in Auto from anything other than the controller, the governor restarts the controller from that level (`resyncAuto`).
- **No headroom below vsync, so Auto reads the GPU time (H1 Task 7).** Frame times come from `requestAnimationFrame` deltas, which the browser caps at the display's refresh interval (16.7 ms at 60 Hz). Auto therefore also reads the GPU time of the frame from the frame-cost probe (`frameCostLog.latestGpuMs()`, passed to `sample` as a fourth argument). Each window sample keeps `cost = max(frameMs, gpuMs)` and `headroom = gpuMs ?? frameMs`: step-down reads the median of `cost`, step-up the median of `headroom`, and the long-frame rule reads `frameMs` only. In Explore this matters: with no GPU work waiting, the CPU runs ahead and the deltas read 16.7 ms while the GPU needs 85 to 98 ms. Without the timer, or when the newest GPU time is more than 30 frames old, Auto reads the frame times only (but it still steps down above 20 ms, not the old 18 ms, and it still skips moving Explore transitions). Entering Auto still starts high and steps down.
- **One designed probe.** A step-up that cannot hold is tried once and blocked afterwards (the back-off above). The perf test for Auto samples 45 s, allows at most one such up-then-down probe (`probes` in `analyseAutoLevels`) and no other reversal. In `explore-fields` Auto steps up to High after about 15 s, backs off within 5 s and stays at Medium. A new scene (another selected body, Explore entered or left) clears the blocks and the warm-up (`reset`).
- **Moving Explore transitions are skipped, for at most 4 s.** `QualityGovernor` passes `transitioning` as a fifth argument to `sample` while an Explore view transition runs (the Explore store is active, its view is not `whole`, and its progress is below 1 and changed in the last 500 ms; `createTransitionGate` in `autoQuality.ts` ends a continuous run after 4 s). Such frames enter neither median and restart the step-up hold, like hidden-tab frames, because one second of 24 ms GPU time at the Surface-to-Interior change dropped chapters to Low. The long-frame rule still reads them.
- **"Settles".** Spec §7 asks that Auto settle within 5 s. A two-step descent cannot: the warm-up (3 s) plus one cooldown (5 s) make it take at least 8 s. The perf probe therefore checks two things over a 45 s trace (`analyseAutoLevels`): the level did not change in the last 5 s, and it never reversed direction.

## Pass order and toggles

Order (plan Global Constraints): bloom, god rays and lens flare, anamorphic streaks, depth of field, exposure, tone mapping, chromatic aberration, vignette, grain. `activePasses` returns the passes the composer mounts. `data-fx` is the same list, comma separated, and the assembly e2e tests check that it equals the composer's passes.

- **Camera effects off** (key E, `?fx=0`): only bloom (reduced strength) and Neutral tone mapping, and the cinematic fill is off.
- **Depth of field** is mounted whenever the preset has `dof` on (High only) and camera effects are on, whether or not a body is selected. It needs a focus point, so without a selection its blend opacity is 0, which passes the input through exactly. (`bokehScale` 0 would not: the effect adds its far-field term unscaled.) It still costs its pass, but selecting or deselecting no longer changes the pass list, so the composer is not rebuilt. `data-fx` lists `dof` whenever the pass is mounted, active or neutral.
- **Medium** has no streaks and no DoF; it keeps bloom, rays, flare, chromatic aberration, vignette and grain.
- **Low** has no rays, flare, streaks, DoF, chromatic aberration or grain; vignette stays.

How the passes are assembled in three.js (all rulings from the M2a.2 ledger):

- When chromatic aberration is present, the display effects (chromatic aberration, vignette, grain) sit in their own `EffectPass` after tone mapping: merged into the HDR pass, chromatic aberration sampled untonemapped values. Without it (Low), vignette is per-pixel and merges into the HDR pass (`composerGroups`), so Low is a single `EffectPass`.
- `EffectPass` re-sorts merged effects by attribute, so `segmentByAttributes` turns each non-increasing run into its own `EffectGroup`. At High the result is `[bloom] [rays, flare] [streaks] [dof, exposure, tonemap] [display]`; at Medium it is `[bloom] [rays, flare, exposure, tonemap] [display]`. One convolution effect per pass is a library rule.
- The stock circle-of-confusion shader mishandles our logarithmic depth buffer (it blurred the planet and left the sky sharp), so `patchCocForLogDepth` rewrites it.
- The `EffectComposer` is keyed on the pass list, so it remounts whenever the list changes. This is a workaround for a stale depth-of-field frame left after the DoF pass is removed; the root cause in `@react-three/postprocessing` was not found. Since depth of field stays mounted, only quality and camera-effects changes remount the composer, not selection. A remount disposes and rebuilds every render target and program. Before this change, selecting or deselecting Earth at High cost a 367 ms frame (median of six), against 117 ms steady state (see Performance).
- The composer runs with `autoClear={false}`, as GodRays asks (its console warning is gone). The copied depth must survive into the god-ray light pass; see God-ray proxy and [[0007-tone-mapping-and-exposure]].
- Tone mapping is AgX (compared with ACES in [[0007-tone-mapping-and-exposure]]).

Frame order (`useFrame` priority): FrameCostProbe starts the frame query at -3, FrameDriver -2, CameraSystem -1, BodyMesh -0.5, body uniforms -0.4, Sun effects -0.3, other components 0 (QualityGovernor among them), and the composer renders at `renderPriority` 1; FrameCostProbe ends the query at 2.

## Scene-driven exposure

Exposure is not metered from the image. `sunFrameWeight` combines the Sun's visible fraction (float64, from the core) with how far inside the frame it is (fading out between NDC edge 1 and 1.3). `sceneExposure` turns that weight and the Sun's angular size into an exposure dip (0.15 for a small Sun up to 0.6 at 5 degrees) and a star-dimming factor (stars fall to 0.4 at full weight). Both are damped (lambda 4). `ExposureEffect` applies the multiplier before tone mapping; `Sky` applies the dimming.

## Sun occlusion from core

Lens-flare occlusion does not use the `<LensFlare>` raycast. `useSunFx` calls `sunVisibilityFromObserver` (float64, render radii) from the camera, so a planet crossing the Sun fades the flare exactly as the eclipse code would. The library's flare shader inverts opacity (`mix(flare, 0, opacity)`), so the flare is driven with opacity = 1 - weight.

## God-ray proxy

The god-ray source is a sphere at 1.02 of the Sun's render radius (`PROXY_RADIUS_FACTOR` in `sunFx.ts`), kept outside the scene graph and placed by `useSunFx` each frame. Its opacity comes from `godRayOpacity`: visible fraction, eased down to 0.3 as the Sun grows toward 5 degrees, because full-strength rays washed out a close-up disc.

**Bodies mask the rays, so partial occlusion works.** `GodRaysEffect` (postprocessing 6.39.5) copies the scene's raw depth into its light target with `gl_FragDepth`, then draws the proxy against it with a hardware depth test. Both are log depth, so the comparison is consistent. (The depth-mask material with the `a + b/d` conversion belongs to `SelectiveBloomEffect`, which this app does not use.) The composer now runs with `autoClear` off, so three no longer clears that depth (WebGLBackground, `three.module.js` lines 1385-1393) before the proxy is drawn. The proxy sits just outside the drawn Sun so the kept depth of the Sun's own mesh does not hide it. Full occlusion is still also covered by the float64 opacity.

Measured with golden `3d-sun-partial` (Earth at 20,000 km, `el=18.6`, Sun behind the upper limb): the night-side patch next to the limb fell from a mean luminance of 80.24 to 74.85, and an e2e test asserts it stays under 77.5. Earlier route-patch measurements over the upper disc: 2.3 and 3.8 grey levels of rays before, 0 and 0.3 after; the unoccluded glow stayed within about 1 grey level.

## Data and debug attributes

On `.scene`:

| Attribute | Value |
|---|---|
| `data-quality` | Effective level: `high`, `medium` or `low` |
| `data-quality-mode` | `auto`, `high`, `medium` or `low` |
| `data-fx` | Mounted passes in order, comma separated (`dof` is listed while it is neutral) |
| `data-textures-ready` | Existing texture readiness flag |

Dev-only hooks: `window.__svPasses()` returns the effect names per `EffectPass`; `window.__svComposer()` returns the current `EffectComposer`, so a test can tell a rebuild from a kept composer; `window.__svRenderInfo()` returns the renderer's texture, geometry and program counts (used by the toggle leak test).

URL parameters: `quality=auto|high|medium|low` and `fx=0|1`. Keys: **Q** cycles Auto/High/Medium/Low, **E** toggles Camera effects. Neither key acts while typing in a field, with Ctrl, Cmd or Alt held, or on key auto-repeat. Golden views force `quality=high&fx=1`; everyday e2e tests use `quality=low` because SwiftShader is slow.

## Performance (development machine)

Measured 2026-10-07 with `npm run perf`: Chromium (Playwright, headless, ANGLE Direct3D 11) on a real GPU, 1600x900, device pixel ratio 1, Earth golden view (`dist=36000`, `fx=1`), 5 s after a 3 s settle. The probe did not fall back to SwiftShader, so no `headless: false` or `channel` change was needed.

GPU: Intel(R) UHD Graphics (device 0xA78B), an integrated GPU.

| Preset | Median | p95 | Frames in 5 s |
|---|---|---|---|
| High | 116.7 ms | 150.1 ms | 43 |
| Medium | 100.0 ms | 116.7 ms | 51 |
| Low | 16.7 ms | 33.3 ms | 274 |

Frame times are quantised to the 60 Hz vsync step of 16.7 ms.

Auto, starting at High, `data-quality` every 500 ms for 20 s: `high` for 2 s, `medium` for 4.5 s, then `low` for the rest. Two downward steps, no oscillation. It settles at Low, the only preset at vsync (16.7 ms) here.

**Re-run after the final-review fixes** (same day, same machine and settings):

| Preset | Median | p95 | Frames in 5 s |
|---|---|---|---|
| High | 100.1 ms | 116.8 ms | 49 |
| Medium | 100.0 ms | 100.1 ms | 52 |
| Low | 16.7 ms | 16.7 ms | 301 |

Auto: `high` for 1.5 s, `medium` for 4.5 s, then `low`. It took the same two median steps as before; the long-frame rule did not fire, since no frame here exceeds 250 ms. After the final M2a.3 cooldown change, two loads of `?quality=auto` on this Intel UHD gave these times from the page request: `high` at 1.5-2.3 s, `medium` at 3.4 s, `low` at 8.4-8.5 s. Both drops are the median rule (3 s warm-up, then one 5 s cooldown), not long-frame start-up drops.

**Select/deselect hitch.** The probe selects and deselects Earth three times each at High (Earth view, Earth selected at the start). For each, it records the longest frame within 1 s after the click and, as a baseline, the longest frame in the 1 s before:

| Build | Longest frame after (median of 6) | Baseline before (median of 6) |
|---|---|---|
| Before (DoF joined and left the pass list) | 367 ms (select 333, 333, 333; deselect 400, 367, 383) | 117 ms |
| After (DoF stays mounted, neutral without a selection) | 116.7 ms (all six 116.7) | 116.7 ms |

The 250 ms excess was the composer rebuild. That is over the 100 ms ruling threshold, so depth of field now stays mounted (see Pass order and toggles).

These are the 2026-10-07 numbers; the H1 section below replaces them. Targets (spec §1): High under 16.7 ms median on a desktop GPU; Medium under 16.7 ms on a mid-range laptop. This machine has an integrated Intel UHD GPU, below both reference classes, and High and Medium miss by a wide margin. The numbers are still useful for relative cost, but they do not show whether a discrete desktop GPU meets the High target. That is unmeasured.

### Where the time goes at High

Passes were removed one at a time (a temporary local filter on `activePasses`, not committed), same view and settings. Medians over 5 s:

| Configuration | Median |
|---|---|
| All passes (High) | 100.1 ms |
| Without rays and flare | 66.7 ms |
| Without depth of field | 83.3 ms |
| Without streaks | 99.9 ms |
| Without chromatic aberration, grain, vignette | 100.0 ms |
| Without exposure | 100.0 ms |
| Only bloom and tone mapping (`fx=0`, High) | 33.3 ms |
| Only bloom and tone mapping (`fx=0`, Medium) | 33.3 ms |

The most expensive pass is god rays plus lens flare (about 33 ms), then depth of field (about 17 ms). Streaks, the display pass and exposure are within the quantisation noise. Even with effects off the scene needs about 33 ms here, so the base scene (shaders, 192-segment spheres, atmosphere samples) already misses 16.7 ms on this GPU, independent of the stack. Run-to-run variation was visible (the first High run read 116.7 ms and the repeat 100.1 ms), so treat each figure as about one vsync step. No preset was changed. Candidates for a later round: a lower-resolution or lower-sample god-ray pass and a half-resolution depth of field.

### H1 (2026-11-27): the frame-cost probe and the new numbers

**The frame-cost probe.** `createGpuTimer` (`gpuTimer.ts`) keeps a pool of 64 `EXT_disjoint_timer_query_webgl2` queries. `FrameCostProbe` times the composer's render each frame and writes one entry to `frameCostLog` (CPU ms, GPU ms and the source). It runs in every build, because Auto reads it. Reads are safe: availability first, then the disjoint flag (a disjoint frame drops every result), nothing read when nothing is pending, a GPU time over 10,000 ms dropped, and `latestGpuMs()` null when the newest GPU time is over 30 frames behind. In a browser without the extension the source is `cpu` and Auto behaves as before. Dev only: per-pass timing and `window.__svFrameCost()`.

**Auto reads the GPU time** (see Auto rules): `downAboveMs` 20, step-up on GPU headroom, one designed probe, and moving Explore transitions (progress changed in the last 500 ms) skipped for at most 4 s.

**The flare early return.** The lens flare shader computed the glare and six ghosts for every pixel and then mixed them away by its opacity. `lensFlarePatch.ts` adds an early return when the `opacity` uniform is at least 0.999 (the Sun off screen, behind a body, or faded by Explore). It keys on that uniform only and changes no blend function, so nothing recompiles. When the Sun shows, the shader runs as before, and the god-ray guards in `e2e/golden.spec.ts` pass. The god rays also skip their `update` while their blend opacity is 0 (`skipWhenInvisible` in `sunFx.ts`).

**The numbers, before and after** (Intel UHD, ANGLE Direct3D 11, 1600x900, `npm run perf`, GPU median in ms). "Before" is Task 2 (the sum of the per-pass medians for the first three views, the frame query for the others); "after" is the final run of Task 8.

| View | High before | High after | Medium before | Medium after |
|---|---|---|---|---|
| earth | 90.0 | 66.8 | 81.2 | 14.0 |
| overview (Sun in frame) | 86.1 | 86.9 | 79.0 | 36.1 |
| sun (Sun in frame) | 90.1 | 90.8 | 81.4 | 38.0 |
| explore-surface | 91.1 | 65.0 | 84.1 | 12.8 |
| explore-exploded | 98.7 | 72.3 | 88.0 | 14.9 |
| explore-section | 89.1 | 62.6 | 83.9 | 13.3 |
| explore-fields | 87.6 | 61.4 | 82.8 | 10.6 |
| chapters | 91.7 | 65.4 | 84.5 | 12.9 |

Medium's frame median is 16.7 ms (p95 at most 33.3 ms) in six views, 33.4 ms in `overview` and 49.9 ms in `sun`. Low is within 1 ms of before everywhere (8 to 11 ms GPU). GPU per pass at Medium after H1 (ms; render, bloom, rays + flare + exposure + tone map, display, copy): earth 4.3, 2.5, 4.2, 1.1, 0.6; explore-exploded 8.2, 2.6, 1.5, 1.1, 0.6; overview 2.8, 2.5, 28.1, 1.2, 0.6. At High the rays and flare pass fell from about 31 ms to 5.6 to 8.7 ms where the Sun is off screen, and stays at about 32 ms where it shows.

**Auto, 45 s** (final level): earth, explore-surface, explore-exploded, explore-section and chapters settle at Medium; explore-fields at Medium after one High probe; overview and sun at Low after one probe. Before H1 Auto settled at Low in the normal views and stayed at High in Explore, on a false 16.7 ms reading.

**Freezes.** With the timer on, no frame in the 6 s window that starts 6 s after Explore or chapters opens is over 250 ms (longest 150 ms at High). The earlier frames of 1 to 6 s are consistent with a pacing backlog (the CPU ahead of the GPU with no timer to pace it), not shader compiles, so no warm-up was written. Without the timer, at High, they are still there (1.7 to 4.3 s); that case is with H2.

**Targets** (spec §6; final numbers in spec §12): T4, T5 and T6 met. T1 missed in `overview` (the Sun is in frame), and `sun` ends at Low. T2 missed by 0.9 ms in `explore-exploded`. T3 missed (`sun` at Medium: 38.0 ms GPU, 49.9 ms frame). The Sun-in-view cost at Medium and the timer-off backlog are with H2.

## Explore (M2b.3)
- **The Sun explored:** the corona fades with the Explore focus. Bloom is scaled to `SUN_EXPLORE_BLOOM` 0.35 (`EffectsStack.tsx`) and the exposure floor is `SUN_EXPLORE_EXPOSURE` 0.8 (`sunFx.ts`), so the frame-filling Sun does not grey its zones. These two apply only when the Sun itself is explored (`sunExploreWeight`).
- **Glare in any Explore session:** `exploreGlareKeep(explore)` is `1 - focus`. The lens flare and god rays fade with the Explore focus whichever body is explored. With the Sun behind Earth, the dimmed Sun otherwise threw a starburst and flare ghosts across the cut face. The Sun stays dimmed to 25 % as for every other body. Other bodies' interiors rely on bloom for their glow, so the bloom cut and the exposure floor stay the Sun's own.
- **Depth of field:** the focus point is the explored body's shifted centre (`frame.explore.shiftRadii` along `upWorld`), where the cut face and the lifted shells are. The pass stays mounted as before.
- **Effects stay on in Explore.** Dimming is a material-level fade (`uDim`), not a change to the pass stack. See [[scene]].

## H2 measurements

The composer query brackets the priority-1 render. CPU time covers priorities −3 through 2. Each measurement resets the log and ignores late results from before that window. Without GPU timers the composer checks the oldest fence before submitting a new frame. Auto reads the elapsed time between submissions. The pacer accumulates skipped animation deltas and forwards them on the next render. A context loss or visibility change resets the accumulation.

At Medium the procedural flare draws to a half-float target at one quarter of each canvas dimension. It uses the same uniforms as High. The sampled flare is added before tone mapping. While the visible flare is stationary, Medium refreshes the colour cycle at 0.1 s intervals. A lens position, opacity or size change refreshes it immediately. The hidden target clears once.

On the Intel UHD, Medium measured 12.21 ms GPU in overview and 14.64 ms in Sun, with 16.7 ms frame medians in both. All eight Auto views settled at Medium. Across ten six-second timer-off windows, the largest gap between actual scene submissions was 85.5 ms. The High GPU medians exceeded H1 by more than 1 ms in seven views. [[2026-11-28-session-h2-carry-over]] records all medians and the retry history.


## Exhibit style on Intel UHD

All four Exhibit Auto views settled at Medium. Explore Surface measured 11.94 ms median GPU time at Medium. Earth measured 13.86 ms in isolation and 18.75 ms in the full sweep. Its separate per-pass sample measured 12.48 ms overall. Realistic Chapters exceeded the H2 tolerance by 0.14 ms. See [[2026-11-28-m2c2-exhibit-style]] for the camera settings, frame times, pass timings and repeats.

## Exhibit staging measurements

On December 6, Intel UHD measured 11.12 ms median GPU time in Earth Lab, 12.13 ms in Exploded and 11.26 ms in Studio at Medium. All three frame medians were 16.7 ms. The measurements used the initial 1,024-pixel shadow map and Fresnel glass. The final sweep is recorded below. [[2026-12-06-session-m2c3]]

The final fixed Medium medians on Intel UHD were 11.92 ms GPU for Lab, 13.79 ms for Exploded and 12.63 ms for Studio. All three settled at Medium in Auto. In High staging a WebGL fence limits work submitted ahead of the GPU, including when the GPU timer is available. Timing discards skipped draws. The longest measured gap between High scene submissions was 148.5 ms. See the per-pass table in [[2026-11-28-m2c3-exhibit-staging]].

## M3.2 real GPU checks

On December 14, 2026, the 21 performance views settled at Medium on Intel UHD Graphics. The Earth view took 12.37 ms at Medium. Jupiter’s system took 9.15 ms and Saturn’s took 9.89 ms. These last two views are recorded for comparison. See [[2026-12-11-m3-2-major-moons#GPU medians on December 14]] for the full table.

Build before running `npm run perf`. The frame probes use the development server, while the startup comparison uses a separate preview of the current production build. The startup test alternates ten-body and full-catalogue loads in new browser contexts.

## M3.3 real GPU checks

The December 15 run compared the original Sun, planets and Earth’s Moon with all 28 bodies. The median first frame took 149.1 ms longer. All 21 Auto views settled at Medium. At Medium the Earth view took 12.44 ms. Four other views still exceed the wider 14 ms goal. [[2026-12-15-m3-3-dwarf-planets#GPU medians on December 15|Measurements and limits]]

## M4.1 real GPU checks

Intel UHD at 1600 × 900 measured 12.48 ms for Earth at Medium. Auto ended at Medium across 21 views. All 162 hardware checks passed. The full 34-body catalogue added 197.6 ms to median cold startup against the original ten. [[2026-12-15-m4-1-small-bodies#GPU medians on December 15|Measurements and four remaining Medium targets]]

## M4.2 filter checks

Earth took 13.15 ms per frame at Medium on Intel UHD at 1600 × 900. Auto settled at Medium in all 21 views. The first run exceeded the 250 ms submission limit in Surface and Section at High. Both passed on repeat. Fly High also needed a repeat after a texture timeout. [[2026-12-16-m4-2-filters#Hardware measurements]]

## M4.2 Medium rendering and release check

The full hardware run of December 18 passed all 162 checks. Auto settled at Medium in all 21 views. Later that day Exploded came down to 13.12 ms and Section to 13.20 ms, so every view with a 14 ms or 16 ms limit meets it. The speed work is in the scene shaders, not the effect passes: [[scene#Medium rendering costs]] and [[scene#Sampling limits and three-axis cutaways]]. [[2026-12-16-m4-2-regression#GPU medians on December 18|All medians]] · [[2026-12-18-m4-2-exploded-margin#Medium GPU medians|After the speed work]]

`e2e-perf/performanceReport.ts` turns a saved `perf.json` into a table and checks it against the limits. A passing run does not prove that the limits are met, so read the report.
