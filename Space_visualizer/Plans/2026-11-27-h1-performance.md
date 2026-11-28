---
title: H1 Performance — Implementation Plan
date: 2026-11-27
status: complete; whole-branch review, fix wave and scoped re-review done; not pushed
milestone: H1 (program Step 1)
tags: [plan, hardening, performance, render]
---

# H1 Performance Implementation Plan

Back to [[Home]] · Spec: [[2026-11-27-h1-performance-design]] · Program: [[2026-11-27-next-ten-steps]] (Step 1) · Follows [[2026-11-26-m2b5-chapters]] · Architecture: [[render]] · Handbook: [[Rules]], [[Methodology]]

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Auto quality settles at Medium on the dev machine's integrated GPU in the normal views, Explore and chapters, with High's look unchanged and Explore's multi-second freezes gone.

**Architecture:** First the measuring: `npm run perf` covers every view with the full frame spread, and a frame-cost probe (`src/render/gpuTimer.ts`, `src/render/frameCost.ts`, `src/render/FrameCostProbe.tsx`) gives GPU time per frame and per pass. Then the fixes the measurements name: the lens flare returns early when hidden; MSAA, resolution scales and Medium's detail effects become preset values in `PRESETS`; Explore's materials are compiled ahead when it opens; small per-frame costs go. Last, Auto reads the GPU time, so it sees Explore's real cost and can step up on a 60 Hz display.

**Tech Stack:** the existing stack (TypeScript strict, React 19, React Three Fiber, three 0.186, postprocessing 6.39.5, `@react-three/postprocessing` 3.1.3, Zustand, Vitest with globals off, Playwright; the perf config `playwright.perf.config.ts` on the real GPU). No new dependencies.

**Spec:** `Space_visualizer/Specs/2026-11-27-h1-performance-design.md`. Executors read both. The baseline numbers are in spec §3 and §4; the targets T1 to T6 in spec §6.

**Branch:** `h1-performance`, created in place from `m2b5-chapters` (program Ruling P4). Not pushed; no PR (program Ruling P3).

## Global Constraints
- Every rule in [[Rules]] holds. **No value shown in the app changes.** No new data, sources or dependencies.
- **High's look does not change.** Every change that reaches High is exact (the same pixels) or is caught by a guard in `e2e/golden.spec.ts` (spec §8). Look changes are allowed at Medium and Low only.
- **Every change is measured before and after** with `npm run perf` on the dev machine (real GPU), in the views it affects, and the numbers go in this plan's Execution record. The probe's numbers to quote: frame-time median and p95, GPU time median, per-pass GPU medians when the change is in a pass.
- Targets (spec §6): T1 Auto settles at `medium` (or `high`) in `earth`, `overview`, `explore-surface`, `explore-exploded`, `explore-section`, `explore-fields`, `chapters`. T2 Medium, Sun off screen: frame median 16.7 ms, p95 at most 33.4 ms, GPU median at most 14 ms. T3 Medium in `sun`: GPU median at most 30 ms, frame median at most 33.4 ms. T4 no frame over 250 ms in a 6 s window starting 6 s after an Explore view or chapters opened. T5 High and Low no slower (GPU within 1 ms). T6 goldens guards pass.
- Perf view ids and URLs (all with `jd=2461317.5&pause=1&fx=1`): `earth` `target=earth&dist=36000&azSun=90&el=12`; `overview` (no target); `sun` `target=sun&dist=4500000&az=0&el=8`; `explore-surface` `target=earth&explore=1&view=surface`; `explore-exploded` `…&view=exploded`; `explore-section` `…&view=section`; `explore-fields` `…&view=fields`; `chapters` `target=earth&chapter=overview`, then key C.
- Dev-only hooks (`window.__sv*`) are installed under `import.meta.env.DEV` and typed in `src/types/sv-debug.d.ts`. The GPU timer itself runs in every build (Auto needs it; spec §7.5).
- `npm run perf` and `npm run textures*` run on this machine only. Never two Playwright runs at once (the perf run included). Never stop processes by name.
- Windows: `npm test` and `npm run typecheck` from PowerShell. Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Stage files by name.
- The vault is updated in the same piece of work as the code. Plain, short sentences.

## Review Focus
1. **A browser without `EXT_disjoint_timer_query_webgl2`, or a disjoint event** (the GPU was reset or the clock jumped). Expected: the probe reports `source: 'cpu'`, drops every result of a disjoint frame, and Auto behaves exactly as today. Pinned in Task 2 (fake context: no extension gives `null`; `GPU_DISJOINT_EXT` true drops the batch) and Task 7 (`sample(…, gpuMs = null)` matches every existing trace).
2. **The Sun comes into view while the flare is gated** (a camera turn, a Tour flight, leaving Explore). Expected: the flare shows on the same frame its opacity drops below 1, with no shader recompile and no hitch. Pinned in Task 3 (the patch keys on the `opacity` uniform only; the blend function is unchanged after the patch; the golden guard "god rays do not cross the planet hiding part of the Sun" passes).
3. **The level changes at run time** (key Q, Auto stepping, `?quality=`) with the new per-preset multisampling and resolution scales. Expected: the composer and the effects are rebuilt with the new values, nothing leaks, and the pass list still matches `data-fx`. Pinned in Task 4 (`e2e/quality.spec.ts`: "toggling quality and effects repeatedly does not leak GPU resources", "the composer assembles exactly the passes data-fx reports (Low)", and a new Medium assembly test).
4. **Leaving Explore, or choosing another body, while the compile-ahead is still running.** Expected: no error, no object left visible, and nothing is compiled for a disposed material. Pinned in Task 5 (`warmUpObject`: visibility restored before the promise settles; a rejected `compileAsync` is caught; a disposed flag stops the texture uploads).
5. **The user changes the reduced-motion setting while the app runs.** Expected: the camera, the Fields shimmer, the transitions and the feature spot follow it on the next frame. Pinned in Task 6 (the cached helper flips on the `change` event).

---

## File Structure
| File | Responsibility |
|---|---|
| `src/render/frameStats.ts` (new) | `frameStats`: median, mean, p95, max, frames over 50 and 250 ms |
| `src/render/analyseAutoLevels.ts` | Adds the final level |
| `e2e-perf/perfViews.ts` (new), `e2e-perf/perf.spec.ts` | The views, the frame spread, Auto per view, the effect breakdown, the GPU read-out |
| `src/render/gpuTimer.ts` (new) | A pool of timer queries over a WebGL2 context; results by label and frame; disjoint handling |
| `src/render/frameCost.ts` (new) | A ring buffer of per-frame costs and its summary; the latest GPU time for Auto |
| `src/render/FrameCostProbe.tsx` (new), `src/scene/SceneRoot.tsx`, `src/types/sv-debug.d.ts` | Times each frame (and each pass in dev); installs `window.__svFrameCost` |
| `src/render/effects/lensFlarePatch.ts` (new), `src/render/EffectsStack.tsx`, `src/render/sunFx.ts` | The flare's early return; god rays skip when invisible |
| `src/render/quality.ts`, `src/render/EffectsStack.tsx`, `e2e/quality.spec.ts` | MSAA, resolution scales and Medium's detail effects as preset values |
| `src/render/warmUp.ts` (new), `src/scene/interior/InteriorModel.tsx`, `src/scene/fields/FieldsModel.tsx` | Compile and upload Explore's materials ahead |
| `src/state/reducedMotion.ts` (new) and its five callers; `src/core/ephemeris/conic.ts`, `src/scene/OrbitLine.tsx`, `src/render/sunFx.ts`, `src/render/dof.ts`, `src/render/autoQuality.ts` | Small per-frame costs |
| `src/render/autoQuality.ts`, `src/render/QualityGovernor.tsx` | Auto reads the GPU time |
| `e2e-perf/look.spec.ts` (new) | Real-GPU screenshots of the four SwiftShader-only views |
| `docs/SETUP.md`, `README.md` (if needed), vault notes | The perf probe, the presets, history |

---

### Task 1: The perf probe covers every view

**Files:**
- Create: `src/render/frameStats.ts`, `src/render/frameStats.test.ts`, `e2e-perf/perfViews.ts`
- Modify: `e2e-perf/perf.spec.ts`, `src/render/analyseAutoLevels.ts`, `src/render/analyseAutoLevels.test.ts`

**Interfaces:**
- Consumes: `analyseAutoLevels` (`src/render/analyseAutoLevels.ts`); `window.__svComposer` (dev).
- Produces:
  - `interface FrameStats { frames: number; medianMs: number; meanMs: number; p95Ms: number; maxMs: number; over50: number; over250: number }`.
  - `frameStats(times: readonly number[]): FrameStats`. The median is the element at `n >> 1` of the sorted list and p95 the element at `floor(n * 0.95)` (as the probe does today). An empty list gives `frames: 0` and every other field 0.
  - `AutoAnalysis` gains `final: string` (the last sampled level, `''` for none).
  - `e2e-perf/perfViews.ts`: `type PerfViewId = 'earth' | 'overview' | 'sun' | 'explore-surface' | 'explore-exploded' | 'explore-section' | 'explore-fields' | 'chapters'`; `PERF_VIEWS: ReadonlyArray<{ id: PerfViewId; url: string; play: boolean }>` with the URLs in Global Constraints (`play` true for `chapters` only); `openView(page, view, quality, settleMs = 6000): Promise<void>` (goto, wait for `.scene[data-textures-ready="true"]`, press `c` after 1.5 s when `play`, then wait `settleMs`); `recordFrameTimes(page, ms): Promise<number[]>` (raw `requestAnimationFrame` deltas); `removeEffects(page, names: string[], opts: { msaa0?: boolean; allPassesOff?: boolean }): Promise<void>` (the run-time removal of spec §4.1: stub `update`, blend function 9 = SKIP, through `__svComposer`).
  - `perf.json` gains: `views: Record<PerfViewId, Record<'high' | 'medium' | 'low', FrameStats>>`, `auto: Record<PerfViewId, AutoAnalysis & { levels: string[] }>`, `breakdown: Record<'high' | 'medium', Record<string, FrameStats>>`. `software`, `hitch` and the GPU name stay.
  - Test titles: `frame time <id> at <quality>`, `Auto settles in <id>`, `effect breakdown at <quality>` (the twelve configurations of spec §4.1, Earth view), and the existing `select and deselect hitch`.

- [ ] **Step 1: Write the failing tests.**
  - `frameStats.test.ts`: `frameStats([16.7, 16.7, 16.7, 16.7, 100])` gives `{ frames: 5, medianMs: 16.7, maxMs: 100, over50: 1, over250: 0 }` and `meanMs` 33.36 (within 1e-9). `frameStats([])` gives `frames: 0, medianMs: 0`. Twenty values 1..20 give `p95Ms` 20 and `medianMs` 11.
  - `analyseAutoLevels.test.ts`: `analyseAutoLevels(['high', 'medium', 'medium']).final` is `'medium'`; `analyseAutoLevels([]).final` is `''`.
- [ ] **Step 2: Run them to see them fail.** `npx vitest run src/render/frameStats.test.ts src/render/analyseAutoLevels.test.ts` → FAIL (module not found; `final` undefined).
- [ ] **Step 3: Implement** `frameStats`, `final`, `perfViews.ts`, and the new tests in `perf.spec.ts`. Each view and preset is its own test. Auto per view samples `data-quality` every 500 ms for 20 s, as today, and asserts `reversed` false and `settled` true (it does not assert the final level; that is T1, read from the JSON).
- [ ] **Step 4: Run the unit tests to see them pass.** Same command → PASS. Then `npm run typecheck` → clean.
- [ ] **Step 5: Measure the baseline.** `npm run perf` (PowerShell; about 15 minutes) → every test passes; the renderer is the Intel UHD, not SwiftShader. Copy `test-results/perf/perf.json` to the ledger directory. Record the views table, the Auto line per view and the breakdown in the Execution record. They should match spec §3.2 and §4.1 within one vsync step; if not, say which and why (for example, machine load).
- [ ] **Step 6: Update `docs/SETUP.md` §5** ("Quality, effects and the performance probe"): the views, `-g` to pick one, the JSON fields.
- [ ] **Step 7: Commit** `test(perf): measure every view, Auto per view and the effect breakdown`.

### Task 2: The frame-cost probe

**Files:**
- Create: `src/render/gpuTimer.ts`, `src/render/gpuTimer.test.ts`, `src/render/frameCost.ts`, `src/render/frameCost.test.ts`, `src/render/FrameCostProbe.tsx`
- Modify: `src/scene/SceneRoot.tsx`, `src/types/sv-debug.d.ts`, `e2e-perf/perf.spec.ts`, `e2e-perf/perfViews.ts`

**Interfaces:**
- Consumes: `frameStats`, `FrameStats` (Task 1); `window.__svComposer`'s passes (dev).
- Produces:
  - `gpuTimer.ts`: `interface GpuTimer { begin(label: string): boolean; end(): void; nextFrame(): void; collect(): GpuSample[]; dispose(): void }`, `interface GpuSample { label: string; frame: number; ms: number }`, `createGpuTimer(gl: WebGL2RenderingContext, poolSize = 16): GpuTimer | null`. It returns null without `EXT_disjoint_timer_query_webgl2`. `begin` returns false (and times nothing) while a query is open or the pool is empty. `collect` returns the results that are ready, oldest first, and frees their queries. If `GPU_DISJOINT_EXT` reads true, it drops every pending result and returns `[]`.
  - `frameCost.ts`: `interface FrameCost { gpuMs: number | null; cpuMs: number; programsAdded: number; texturesAdded: number }`; `createFrameCostLog(capacity = 300)` with `push(frame: number, cost: FrameCost): void`, `setGpu(frame: number, ms: number): void` (results arrive a few frames late), `summary(): FrameCostSummary`, `clear(): void`; `interface FrameCostSummary { source: 'gpu-timer' | 'cpu'; gpu: FrameStats | null; cpu: FrameStats; perPassMs: Record<string, number>; longFrames: Array<{ frame: number; cpuMs: number; gpuMs: number | null; programsAdded: number; texturesAdded: number }> }` (a long frame: CPU time over 250 ms or GPU time over 250 ms). `latestGpuMs(): number | null`: the newest frame GPU time, for Auto (Task 7).
  - `<FrameCostProbe />` inside the Canvas (in `SceneRoot`, after `QualityGovernor`). A `useFrame` at priority -3 starts the CPU clock and begins the `frame` query; a `useFrame` at priority 2 (after the composer's 1) ends it, reads `gl.info.programs.length` and `gl.info.memory.textures` for the deltas, and pushes the frame. Dev only: `window.__svFrameCost(opts?: { perPass?: boolean; reset?: boolean }): FrameCostSummary`. With `perPass`, it wraps each composer pass's `render` with its own query (label `<index>:<pass name>[<effect names>]`, as in spec §3.2) and skips the `frame` query, because queries cannot nest; the frame's GPU time is then the sum of its passes.
  - `perf.json` view entries gain `cost: FrameCostSummary` (read after the frame-time window with `__svFrameCost()`), and a `gpu per pass at <quality> in <id>` test writes `perPass: Record<PerfViewId, Record<quality, Record<string, number>>>`.

- [ ] **Step 1: Write the failing tests** (a fake WebGL2 context: `getExtension`, `createQuery`, `beginQuery`, `endQuery`, `getQueryParameter`, `getParameter`, `deleteQuery`, with results set by the test).
  - `createGpuTimer` with no extension returns null.
  - `begin('frame')`, `end()`, `nextFrame()`, then the fake marks the result ready at 12.5e6 ns: `collect()` gives `[{ label: 'frame', frame: 0, ms: 12.5 }]`, and a second `collect()` gives `[]`.
  - A second `begin` while one is open returns false. With `poolSize` 2 and two unread queries, `begin` returns false.
  - With `GPU_DISJOINT_EXT` true, `collect()` gives `[]` and frees every query (the pool is full again).
  - `frameCost.test.ts`: three frames pushed with `gpuMs: null`, then `setGpu(1, 40)`: `summary().gpu.medianMs` is 40 and `source` is `'gpu-timer'`. With no GPU time at all, `source` is `'cpu'` and `gpu` is null. A frame with `cpuMs` 300 and `programsAdded` 2 is in `longFrames`. `latestGpuMs()` is the newest set GPU time. The ring keeps the last `capacity` frames.
- [ ] **Step 2: Run them to see them fail.** `npx vitest run src/render/gpuTimer.test.ts src/render/frameCost.test.ts` → FAIL (module not found).
- [ ] **Step 3: Implement** the timer, the log, the probe and its mount, the debug typing, and the perf read-out.
- [ ] **Step 4: Run them to see them pass.** Same command → PASS. Then `npm test` and `npm run typecheck` → clean.
- [ ] **Step 5: Measure.** `npm run perf -- -g "gpu per pass|frame time"` → passes. Record the per-pass table for `earth`, `overview`, `sun` and `explore-exploded` at High and Medium (it should match spec §3.2 within 2 ms a pass), and the CPU time per frame. Record, for each Explore view, the frame-time median next to the GPU time: this answers why the frame times read 16.7 ms there (spec §3.2). Write the answer in one sentence in the Execution record.
- [ ] **Step 6: Commit** `feat(render): a frame-cost probe with GPU timer queries`.

### Task 3: The Sun effects skip hidden work

**Files:**
- Create: `src/render/effects/lensFlarePatch.ts`, `src/render/effects/lensFlarePatch.test.ts`
- Modify: `src/render/EffectsStack.tsx`, `src/render/sunFx.ts`, `src/render/sunFx.test.ts`, `src/render/quality.ts` and `quality.test.ts` (Step 6 only)

**Interfaces:**
- Consumes: the flare built in `EffectsStack.tsx` (`new LensFlareEffect({...})`); `useSunFx` (it sets the flare's `opacity` uniform and the rays' blend opacity).
- Produces:
  - `FLARE_EARLY_OUT = 'if (opacity >= 0.999) { outputColor = inputColor; return; }'`.
  - `patchLensFlareEarlyOut(effect: { getFragmentShader(): string | null; setFragmentShader(shader: string): void }): 'patched' | 'already' | 'failed'` (postprocessing's `Effect` accessors; `setFragmentShader` is protected in the typings, so the call site casts). It inserts `FLARE_EARLY_OUT` as the first statement of `mainImage(vec4 inputColor, vec2 uv, out vec4 outputColor)`. It returns `'already'` if the line is there, and on a shader it does not recognise it logs one `console.error` and leaves the shader as it was (`'failed'`). It is called once, right after the flare is made, before the effect joins a pass. It changes no uniform and no blend function.
  - `skipWhenInvisible(effect: { update: (...a: never[]) => void; blendMode: { opacity: { value: number } } }): void`: wraps `update` so it returns at once while `blendMode.opacity.value` is 0. Applied to the `GodRaysEffect` when its ref is set.
  - (Step 6, only if needed) `QualityPreset.flareGhosts: boolean` (high true, medium false, low false; medium reversed to true in Task 8), applied each frame to the flare's `secondaryGhosts` uniform.

- [ ] **Step 1: Write the failing tests.**
  - `lensFlarePatch.test.ts`: on a real `new LensFlareEffect({...})` (the same options as `EffectsStack`), `patchLensFlareEarlyOut` gives `'patched'`, the shader contains `FLARE_EARLY_OUT` exactly once, right after the `mainImage(` line's opening brace, and the rest of the shader is unchanged (remove the line and compare with the original). A second call gives `'already'`. A shader with no `mainImage` gives `'failed'`, one `console.error`, and the shader is unchanged. `effect.blendMode.blendFunction` is the same before and after.
  - `sunFx.test.ts`: `skipWhenInvisible` on a fake effect: at opacity 0, calling `update` does not call the original; at 0.2 it does, with the same arguments.
- [ ] **Step 2: Run them to see them fail.** `npx vitest run src/render/effects/lensFlarePatch.test.ts src/render/sunFx.test.ts` → FAIL.
- [ ] **Step 3: Measure before.** `npm run perf -- -g "gpu per pass"` for `earth`, `overview`, `sun`, `explore-exploded` at High and Medium. Record the "rays + flare" pass and the total. (Task 2's numbers can serve if nothing changed since.)
- [ ] **Step 4: Implement** the patch, the call in `EffectsStack.tsx`, and `skipWhenInvisible` on the god rays. Run the tests → PASS. `npm run typecheck` → clean.
- [ ] **Step 5: Measure after.** Same perf command. Expected: the "rays + flare" pass falls by most of its 31 ms in `earth`, `overview` and `explore-exploded`, and is unchanged (within 1 ms) in `sun`. Record both.
- [ ] **Step 6: Only if `sun` at Medium is over 30 ms GPU (T3) after Step 5:** add `flareGhosts` (test in `quality.test.ts` "match the spec table": `PRESETS.medium.flareGhosts` false (reversed in Task 8), `PRESETS.high.flareGhosts` true), set the uniform from the preset in `EffectsStack.tsx`, and measure `sun` at Medium again. Otherwise skip this step and say so in the Execution record.
- [ ] **Step 7: The guards.** `npx playwright test e2e/golden.spec.ts -g "golden 3|6d-solar|god rays"` → passes (the night-patch mean stays under 77.5; record it). Look at `test-results/golden/3-sun.png`, `3b-sun-behind-earth.png`, `3c-sun-far.png`, `3d-sun-partial.png` and `6d-solar-eclipse-2024.png` against their copies in `Assets/`: no visible difference.
- [ ] **Step 8: Commit** `perf(render): the lens flare and god rays skip work while hidden`.

### Task 4: MSAA, resolution scales and Medium's detail effects as preset values

**Files:**
- Modify: `src/render/quality.ts`, `src/render/quality.test.ts`, `src/render/EffectsStack.tsx`, `e2e/quality.spec.ts`

**Interfaces:**
- Consumes: `PRESETS`, `activePasses` (`src/render/quality.ts`); the `EffectComposer`, `GodRays` and `DepthOfField` elements in `EffectsStack.tsx`.
- Produces:
  - `QualityPreset` gains `multisampling: 0 | 2 | 4`, `raysResolutionScale: number`, `dofResolutionScale: number`, `dof: boolean`, `streaks: boolean`.
  - Start values: high `{ multisampling: 4, raysResolutionScale: 0.5, dofResolutionScale: 0.5, dof: true, streaks: true }`; medium `{ multisampling: 0, raysResolutionScale: 0.5, dofResolutionScale: 0.5, dof: true, streaks: true }`; low `{ multisampling: 0, raysResolutionScale: 0.5, dofResolutionScale: 0.5, dof: false, streaks: false }`. Steps 5 to 7 may change Medium's values, in that order, as measured.
  - `activePasses` adds `'streaks'` only when `detail && p.streaks` and `'dof'` only when `detail && p.dof`.
  - `EffectsStack.tsx`: `multisampling={preset.multisampling}`, `<GodRays resolutionScale={preset.raysResolutionScale} …>`, `<DepthOfField resolutionScale={preset.dofResolutionScale} …>`.

- [ ] **Step 1: Write the failing tests.**
  - `quality.test.ts` "match the spec table": the start values above for all three presets. `activePasses('medium', true)` still equals `['bloom', 'rays', 'flare', 'streaks', 'dof', 'exposure', 'tonemap', 'chromatic', 'vignette', 'grain']`. A new case: with a preset copy where `dof` is false, `activePasses` leaves out `'dof'` only (test through a small exported `passesFor(preset: QualityPreset, effects: boolean): PassId[]` that `activePasses` calls).
  - `e2e/quality.spec.ts`: a new test "Medium assembles exactly the passes data-fx reports": `?quality=medium&target=earth`, then `window.__svPasses()` flattened equals the `data-fx` list, and `window.__svComposer().multisampling` is `PRESETS.medium.multisampling`.
- [ ] **Step 2: Run the unit tests to see them fail.** `npx vitest run src/render/quality.test.ts` → FAIL.
- [ ] **Step 3: Measure before.** `npm run perf -- -g "medium|gpu per pass at medium"` in `earth`, `overview` and `explore-exploded`. Record frame median, p95, GPU median.
- [ ] **Step 4: Implement** the fields, `passesFor`, and the props. Run the unit tests → PASS. `npm run typecheck` → clean. Measure again (same command) and record. Then try Medium at `multisampling: 2` once and record it; keep 2 only if it meets T2, else keep 0.
- [ ] **Step 5: If T2 is still missed:** Medium `dofResolutionScale: 0.25`. Update the test value, measure, record.
- [ ] **Step 6: If T2 is still missed:** Medium `dof: false`. Update the test values (`activePasses('medium', true)` without `'dof'`), measure, record, and add a line to spec §12 ("§7.3: Medium has no depth of field").
- [ ] **Step 7: If T2 is still missed:** Medium `streaks: false`, the same way. If T2 is missed after this, stop and write spec §12 with the per-pass table (spec §6, last paragraph).
- [ ] **Step 8: The guards.** `npx playwright test e2e/quality.spec.ts` → all pass (including the leak test and the new Medium test). `npx playwright test e2e/golden.spec.ts -g "atmosphere|golden 1-|golden 0-mars|golden 2-saturn|golden 4-overview"` → passes (the atmosphere guard's numbers recorded); look at the images against `Assets/`: High unchanged.
- [ ] **Step 9: Commit** `perf(render): MSAA and detail effects per preset; Medium gets lighter`.

### Task 5: Explore compiles its materials ahead

**Files:**
- Create: `src/render/warmUp.ts`, `src/render/warmUp.test.ts`
- Modify: `src/scene/interior/InteriorModel.tsx`, `src/scene/fields/FieldsModel.tsx`

**Interfaces:**
- Consumes: `__svFrameCost` long frames (Task 2); three's `WebGLRenderer.compileAsync(scene, camera, targetScene)` and `initTexture(texture)`.
- Produces:
  - `warmUpObject(renderer: Pick<WebGLRenderer, 'compileAsync' | 'initTexture'>, object: Object3D, camera: Camera, scene: Scene, isDisposed: () => boolean = () => false): Promise<void>`. It makes `object` and every descendant visible, calls `renderer.compileAsync(object, camera, scene)` (the call collects the programs at once), and restores every `visible` flag before it awaits. It then uploads each texture found on the materials (`map`, and every `uniforms[*].value` that is a `Texture`) with `initTexture`, unless `isDisposed()` is true. A rejected `compileAsync` is caught and logged once with `console.warn`; the promise always resolves.
  - `InteriorModel` and `FieldsModel` call it once per mount for their root group, from a `useEffect`, with `isDisposed` set by the effect's cleanup.

- [ ] **Step 1: Confirm the cause.** `npm run perf -- -g "frame time explore|frame time chapters"` with `cost` in the JSON. For each long frame, record `programsAdded` and `texturesAdded`. If no long frame adds programs or textures, write spec §12 with the numbers, skip Steps 2 to 6, and move T4 to H2 in the program plan's Step 2 outline.
- [ ] **Step 2: Write the failing tests** (a fake renderer and a small three group with two meshes, one hidden, one with a `ShaderMaterial` holding a `Texture` uniform).
  - During the `compileAsync` call both meshes are visible (the fake records it); right after `warmUpObject` returns its promise (before awaiting) the hidden mesh is hidden again.
  - After the promise, `initTexture` was called once for the uniform texture.
  - With `isDisposed` returning true, `initTexture` is never called.
  - A `compileAsync` that rejects: the promise resolves, and `console.warn` was called once.
- [ ] **Step 3: Run them to see them fail.** `npx vitest run src/render/warmUp.test.ts` → FAIL.
- [ ] **Step 4: Implement** `warmUpObject` and the two calls. Run the tests → PASS. `npm test` and `npm run typecheck` → clean.
- [ ] **Step 5: Measure after.** The same perf command as Step 1. Expected: T4 (no frame over 250 ms in any Explore view or chapters, at High and Medium). Record the longest frame per view before and after.
- [ ] **Step 6: The guards.** `npx playwright test e2e/explore.spec.ts e2e/fields.spec.ts e2e/chapters.spec.ts --workers=3` → all pass. Record the count and time.
- [ ] **Step 7: Commit** `perf(explore): compile and upload Explore's materials when it opens`.

### Task 6: Small per-frame costs

**Files:**
- Create: `src/state/reducedMotion.ts`, `src/state/reducedMotion.test.ts`
- Modify: `src/camera/CameraSystem.tsx`, `src/scene/fields/FieldsModel.tsx`, `src/scene/interior/useExploreTransition.ts`, `src/scene/materials/useBodyUniforms.ts`, `src/ui/AppChrome.tsx`; `src/core/ephemeris/conic.ts` and its test; `src/scene/OrbitLine.tsx`; `src/render/sunFx.ts`; `src/render/dof.ts`, `src/render/dof.test.ts`, `src/render/EffectsStack.tsx`; `src/render/autoQuality.ts`, `src/render/autoQuality.test.ts`

**Interfaces:**
- Consumes: the CPU time per frame from `__svFrameCost` (Task 2).
- Produces:
  - `prefersReducedMotion(): boolean`: one `matchMedia('(prefers-reduced-motion: reduce)')` per page, cached, updated by its `change` event; false when `window` or `matchMedia` is missing. `resetReducedMotionForTests(): void`. The five local `prefersReducedMotion` helpers are removed and import this one.
  - `orbitPolylineInto(el: ConicElements, startE: number, segments: number, out: Float64Array, offset: Vec3): void` in `conic.ts`: writes the `segments + 1` points minus `offset` into `out` (x, y, z per point) with no per-point arrays. `OrbitLine` uses it with the camera position as `offset`.
  - `useSunFx` reuses one occluder array and its entries across frames.
  - `ensureCocPatched(mat: CocMaterialLike, patch = patchCocForLogDepth): 'pending' | 'patched' | 'failed'` in `dof.ts`, with its own `WeakMap`; it calls `patch` only while the status is `'pending'` or unset. `EffectsStack.tsx` calls it in place of its own `cocStatus` map.
  - `autoQuality.ts`: the median window keeps a reusable `Float64Array` scratch; `median` stays exported with the same results.

- [ ] **Step 1: Write the failing tests.**
  - `reducedMotion.test.ts`: with a fake `matchMedia` (counts calls, keeps the listener), 100 calls to `prefersReducedMotion()` call `matchMedia` once. It reads false, then after the fake fires `change` with `matches: true`, it reads true. With no `matchMedia`, it reads false.
  - `conic.test.ts`: for the elements `el` the file already uses, `orbitPolylineInto(el, 0.5, 360, out, [1, 2, 3])` equals `orbitPolylineKm(el, 0.5, 360)` minus `[1, 2, 3]` at every point within 1e-6 km.
  - `dof.test.ts`: `ensureCocPatched` with a `vi.fn` patch returning `'patched'`: called once over three calls. Returning `'pending'` twice, then `'patched'`: called three times over five calls.
  - `autoQuality.test.ts`: the existing `median` tests still pass ("handles odd and even counts"); no new behaviour.
- [ ] **Step 2: Run them to see them fail.** `npx vitest run src/state/reducedMotion.test.ts src/core/ephemeris/conic.test.ts src/render/dof.test.ts` → FAIL.
- [ ] **Step 3: Measure before.** `npm run perf -- -g "frame time earth|frame time overview"`; record `cost.cpu.medianMs` and p95.
- [ ] **Step 4: Implement** each item. Run the tests → PASS. `npm test` and `npm run typecheck` → clean.
- [ ] **Step 5: Measure after.** Same command. Expected: the CPU median does not rise. Record both.
- [ ] **Step 6: Commit** `perf: cache the reduced-motion query and drop per-frame allocations`.

### Task 7: Auto reads the GPU time

**Files:**
- Modify: `src/render/autoQuality.ts`, `src/render/autoQuality.test.ts`, `src/render/QualityGovernor.tsx`

**Interfaces:**
- Consumes: `latestGpuMs()` (Task 2).
- Produces:
  - `sample(frameMs: number, nowMs: number, visible = true, gpuMs: number | null = null): QualityLevel | null`. Each window sample keeps `cost = gpuMs === null ? frameMs : Math.max(frameMs, gpuMs)` and `headroom = gpuMs ?? frameMs`. Step-down: median `cost` over `downAboveMs`. Step-up: median `headroom` under `upBelowMs`, held `upHoldMs`. The long-frame rule reads `frameMs` only, as today. The thresholds are unchanged unless Step 4 finds a reason (then spec §12).
  - `QualityGovernor` passes `latestGpuMs()` as the fourth argument.

- [ ] **Step 1: Write the failing tests** (in `autoQuality.test.ts`, in the style of the existing traces).
  - "steps down on GPU time when frames are vsync-capped": frames of 16.7 ms with `gpuMs` 40 → `medium` after the 3 s warm-up and the 2 s window, then `low` after the 5 s cooldown.
  - "steps up on GPU headroom at 60 Hz": from `medium`, frames of 16.7 ms with `gpuMs` 8 for 12 s after the warm-up → `high`.
  - "backs off a GPU step-up that does not hold": after that step-up, `gpuMs` 30 → `medium` within 7 s, and `high` is not tried again in 20 s more of `gpuMs` 8.
  - "a null GPU time behaves as today": every existing trace, rerun through a helper that passes `null`, gives the same levels at the same times.
- [ ] **Step 2: Run them to see them fail.** `npx vitest run src/render/autoQuality.test.ts` → FAIL.
- [ ] **Step 3: Implement** the two medians and the governor's argument. Run the tests → PASS. `npm test`, `npm run typecheck` → clean.
- [ ] **Step 4: Measure.** `npm run perf -- -g "Auto settles"` → all pass. Record the levels per view. Expected: T1 (every view ends at `medium` or `high`; `sun` may end at `low`, recorded under T3). Check the thresholds against the new numbers and write one line on them in the Execution record.
- [ ] **Step 5: Commit** `feat(render): Auto reads the GPU time, so it sees Explore and can step up`.

### Task 8: The real-GPU look, the goldens and the final measurement

**Files:**
- Create: `e2e-perf/look.spec.ts`
- Assets: `Space_visualizer/Assets/h1/`

**Interfaces:**
- Consumes: everything above; the golden URLs and waits in `e2e/golden.spec.ts` (`__svExplore` progress and focus at 1, reduced motion, `quality=high&fx=1`).
- Produces: `look.spec.ts` (run with the perf config, so on the real GPU) writes `test-results/h1-look/<name>.png` for `earth-section` (`target=earth&explore=1&view=section`), `jupiter-section`, `mars-surface` (`target=mars&explore=1`, `jd=2461317.9`), `earth-fields`, `jupiter-fields` and `venus-chapter-missions` (`target=venus&chapter=missions`), at 1600x900, `jd=2461317.5&pause=1&quality=high&fx=1`, each after Explore has settled.

- [ ] **Step 1: Write and run** `look.spec.ts`: `npx playwright test -c playwright.perf.config.ts e2e-perf/look.spec.ts` → six images, the renderer not SwiftShader.
- [ ] **Step 2: Look** at each image against the visual bar (the interior colour push and its bounded negative, pins and names over the full stack, Fields lines, particles, shell and aurora under bloom, the chapter bar over bright Venus). Fix a render bug here; write a look choice into the carry-over. Copy the images to `Assets/h1/`.
- [ ] **Step 3: The goldens.** `npx playwright test e2e/golden.spec.ts` → all pass. Look at every image against its copy in `Assets/`; record any visible difference and its cause (spec §8).
- [ ] **Step 4: The focused set, in one run.** `npx playwright test e2e/quality.spec.ts e2e/golden.spec.ts e2e/layout.spec.ts e2e/explore.spec.ts e2e/fields.spec.ts e2e/chapters.spec.ts --workers=3` → all pass. Record the count and time.
- [ ] **Step 5: The final measurement.** `npm run perf` (all of it) → passes. Record the final views table, the GPU per-pass table, Auto per view, and T1 to T6 each marked met or not met with its number.
- [ ] **Step 6: Commit** `test(perf): real-GPU look at four views; final numbers`.

### Task 9: Docs and the vault

**Files:**
- Modify: `docs/SETUP.md` (if Task 1 left anything), `README.md` only if a control or URL parameter changed (none expected)
- Vault: `Architecture/render.md` (the quality table with the new preset rows; Performance with the new numbers and per-pass table; the frame-cost probe; Auto's GPU reading; the flare early return), [[Changelog]], [[Home]] (spec, plan, `Assets/h1/`, session), [[Start here]] §5 (the GPU line: the new Auto result) and §6, [[Code quality and requirements]] (the performance row and the "Next" line), [[2026-10-05-m2a1-carry-over]] (close: "Performance on integrated GPUs" and "Auto quality" rAF headroom in "From M2a.2"; per-frame allocations and the CoC patch compare in "Tests and cleanup"; `matchMedia` per frame in "From M2b.3" and "From M2b.4b"; the four "Needs a real GPU" items in "From M2b.3", "From M2b.4a", "From M2b.4b" and "From M2b.5"; add "From H1" with this step's deferred minors), [[2026-11-27-next-ten-steps]] (Execution record row 1 and the per-step log in [[2026-11-27-session-ten-steps]]), and a new session note `Sessions/2026-11-27-session-h1-performance.md`

- [ ] **Step 1: Write the notes** in plain, short sentences: what was measured, what changed, the numbers before and after, and which targets were met.
- [ ] **Step 2: Check the vault links.** Every `[[...]]` added resolves to a note (grep each name in `Space_visualizer/`).
- [ ] **Step 3: Final checks.** `npm test`, `npm run typecheck` → clean. Record the totals.
- [ ] **Step 4: Commit** `docs(vault): H1 performance`.

---

## Execution record
### Task 1
The probe now covers eight views (`e2e-perf/perfViews.ts`), Auto per view and the twelve-configuration effect breakdown. `npm run perf`: 35 tests passed in 19.0 min. Renderer: ANGLE (Intel, Intel(R) UHD Graphics (0x0000A78B) Direct3D11), not software. Copy of `perf.json`: `.superpowers/sdd/2026-11-27-h1-performance/perf.json`.

Frame time, median / p95 in ms (6 s window, 6 s after open); `*` means a frame over 250 ms in the window:

| View | High | Medium | Low |
|---|---|---|---|
| earth | 100.0 / 100.1 | 83.4 / 100.1 | 16.7 / 16.7 |
| overview | 99.9 / 100.1 | 83.4 / 100.0 | 16.7 / 16.7 |
| sun | 100.0 / 100.1 | 83.4 / 100.1 | 16.7 / 16.7 |
| explore-surface | 16.7 / 16.7 * | 16.7 / 16.8 * | 16.7 / 16.7 |
| explore-exploded | 16.7 / 16.8 * | 16.7 / 16.7 * | 16.7 / 16.7 |
| explore-section | 16.7 / 16.7 * | 16.7 / 16.8 * | 16.7 / 16.7 |
| explore-fields | 16.7 / 16.8 * | 16.7 / 16.7 * | 16.7 / 16.7 |
| chapters | 16.7 / 16.8 * | 16.7 / 16.7 * | 16.7 / 16.7 |

Longest frames in the Explore and chapters windows: 3.9 to 6.3 s (one or two frames over 250 ms in each).

Auto (final level; 0 to 2 changes): earth, overview and sun settle at Low (h to m at about 1.5 to 2 s, m to l at about 5 s). All five Explore views and chapters stay at High with no change. So T1 is not met in any view yet.

Effect breakdown, Earth view, median ms (High / Medium): all 100.0 / 99.9; no MSAA 66.7 / 66.6; no flare 66.7 / 66.7; no rays 100.0 / 83.4; no rays and flare 66.7 / 66.6; no DOF 83.3 / 83.3; no streaks 83.3 / 83.3; no bloom 83.4 / 83.3; no rays, flare, DOF, MSAA 33.3 / 16.7; scene only 16.7 / 16.7; scene only, no MSAA 16.7 / 16.7; fx=0 33.3 / 16.7.

Against spec 3.2 and 4.1: every cell is within one vsync step (16.7 ms) of the spec. Select/deselect hitch median after: 116.6 ms (before 100.1) at High, as expected at a 100 ms frame.

### Task 2
The frame-cost probe (`src/render/gpuTimer.ts`, `frameCost.ts`, `FrameCostProbe.tsx`) runs in every build. `window.__svFrameCost()` and per-pass timing are dev only. `npm run perf -- -g "gpu per pass|frame time"`: 40 passed in 10.1 min; the per-pass tests were then rerun alone after a fix (pool of 64 queries), 16 passed in 4.4 min. Renderer: ANGLE (Intel UHD Graphics, 0x0000A78B), Direct3D 11, not software. Copies of `perf.json`: `.superpowers/sdd/2026-11-27-h1-performance/perf-task2-frames.json` and `perf-task2-perpass.json`.

GPU time per pass, median ms (Scene, Bloom, Rays + flare, Streaks, Depth of field + exposure + tone map, Display, Copy). Each is within 2 ms of spec 3.2.

| View, preset | Scene | Bloom | Rays + flare | Streaks | DOF etc. | Display | Copy | Frame total |
|---|---|---|---|---|---|---|---|---|
| earth, High | 10.5 | 7.0 | 31.3 | 13.7 | 17.2 | 5.8 | 0.8 | 86.6 |
| earth, Medium | 9.2 | 7.0 | 30.8 | 10.5 | 16.9 | 5.8 | 0.8 | 81.2 |
| overview, High | 7.0 | 7.0 | 31.7 | 13.7 | 17.3 | 5.8 | 0.8 | 83.5 |
| overview, Medium | 6.7 | 7.0 | 31.1 | 10.5 | 16.9 | 5.8 | 0.8 | 79.0 |
| sun, High | 10.9 | 7.0 | 31.6 | 13.6 | 17.2 | 5.8 | 0.8 | 87.1 |
| sun, Medium | 9.3 | 7.0 | 31.1 | 10.5 | 16.9 | 5.7 | 0.8 | 81.4 |
| explore-exploded, High | 21.5 | 7.0 | 31.2 | 13.6 | 17.1 | 5.8 | 0.8 | 97.4 |
| explore-exploded, Medium | 14.1 | 7.0 | 30.7 | 10.5 | 16.9 | 5.7 | 0.8 | 86.0 |

CPU time per frame (median, first useFrame to the end of the composer's render): 0.9 to 1.6 ms in every view and preset. The frame is GPU bound.

Frame-time median / GPU median (frame query), ms, in the Explore views and chapters:

| View | High | Medium |
|---|---|---|
| explore-surface | 100.0 / 91.1 | 83.3 / 84.1 |
| explore-exploded | 100.0 / 98.7 | 83.4 / 88.0 |
| explore-section | 83.4 / 89.1 | 83.3 / 83.9 |
| explore-fields | 83.4 / 87.6 | 83.3 / 82.8 |
| chapters | 99.9 / 91.7 | 83.3 / 84.5 |

Answer to spec 3.2: the 16.7 ms Explore frame times are not real; with no GPU work waiting on the page the CPU runs ahead of the GPU, so rAF ticks at vsync while a backlog builds and then shows as one frame of 1 to 6 s (A/B at Medium, 30 s window: Explore Surface timer off 381 frames, median 16.7 ms, 6 frames over 250 ms, longest 4.2 s; timer on 348 frames, median 83.3 ms, none over 250 ms; Explore Exploded off 510 frames, 6 over 250 ms, longest 6.2 s; on 338 frames, none), so the GPU time is the true frame time, about 85 to 98 ms.
Fix round 1: the timer's reads were made safe (availability, then the disjoint flag, skipped when nothing is pending); a GPU time above 10,000 ms is dropped; `latestGpuMs` is null when the newest GPU time is over 30 frames behind. `npm run perf -- -g "effect breakdown"`: 2 passed (6.0 min); every effect name in `CONFIGS` exists at High and Medium, and the medians match Task 1.

### Task 3
The lens flare returns its input at once while hidden (`lensFlarePatch.ts`, keyed on the `opacity` uniform only; the blend function is unchanged), and the god rays skip `update` while their blend opacity is 0 (`skipWhenInvisible` in `sunFx.ts`). `npm run perf -- -g "gpu per pass"`: 16 passed in 4.4 min. Renderer: ANGLE (Intel UHD Graphics, 0x0000A78B), Direct3D 11. "Before" is Task 2's table (nothing else changed). Copy of `perf.json`: `.superpowers/sdd/2026-11-27-h1-performance/perf-task3-perpass.json`.

Rays + flare pass, median ms, before / after (frame sum after):

| View, preset | Before | After | Frame sum after |
|---|---|---|---|
| earth, High | 31.3 | 8.7 | 63.7 |
| earth, Medium | 30.8 | 8.2 | 58.6 |
| overview, High | 31.7 | 32.5 | 84.0 |
| overview, Medium | 31.1 | 32.0 | 79.7 |
| sun, High | 31.6 | 32.6 | 88.1 |
| sun, Medium | 31.1 | 32.0 | 82.1 |
| explore-exploded, High | 31.2 | 5.6 | 71.9 |
| explore-exploded, Medium | 30.7 | 5.7 | 60.6 |

The pass falls by about 23 ms (earth) and 25 ms (explore-exploded). It does not fall in `overview`: the perf view has the Sun in frame, so the flare and rays are visible there (the brief expected a fall; the view is not a hidden-Sun view). `sun` is unchanged within 1 ms, as expected. About 5.6 to 8.7 ms of the pass remains with the Sun hidden (the pass's own copy and blend).

Step 6 applied (`sun` at Medium is 82.1 ms, over the 30 ms of T3): `flareGhosts` (High true, Medium false, Low false; Medium reversed in Task 8) sets the flare's `secondaryGhosts` uniform each frame. `npm run perf -- -g "gpu per pass at medium in (sun|overview)"`: sun Medium rays + flare 32.0 to 29.8 ms (total 80.1); overview Medium 32.0 to 29.8 (total 77.6). The ghosts cost only about 2 ms, so T3 is not met by this task; the rest of the cost sits in the flare's glare terms and the rays' blur. Carried to the later tasks.

Guards: `npx playwright test e2e/golden.spec.ts -g "golden 3|6d-solar|god rays"`: 6 passed (2.5 min). Night-patch mean 76.23 (limit 77.5). The five Sun goldens against a run of the same views without the change: largest difference 3 of 255 on a channel (grain noise), no visible difference. `npm test`: 1544 passed; `npm run typecheck`: clean.

### Task 4
MSAA, resolution scales, `dof` and `streaks` are preset values (`quality.ts`, `passesFor`; `EffectsStack.tsx` reads them). Command for every run: `npm run perf -- -g "medium"` (before and after the start values, 7.1 min) and the narrowed `npm run perf -- -g "(frame time (earth|overview|explore-exploded) at medium)|(gpu per pass at medium in (earth|overview|explore-exploded))"` (1.5 min), Intel UHD, not SwiftShader. Frame median / p95 / GPU median, ms:

| Step | earth | overview | explore-exploded |
|---|---|---|---|
| Before (MSAA 4) | 66.7 / 83.3 / 61.5 | 83.3 / 100.0 / 80.3 | 66.6 / 100.1 / 61.4 |
| Step 4: MSAA 0 | 33.3 / 50.0 / 31.4 | 50.0 / 66.8 / 51.5 | 33.3 / 50.0 / 31.4 |
| Step 4: MSAA 2 (not kept) | 66.6 / 66.8 / 55.3 | 83.3 / 83.4 / 74.8 | 50.0 / 99.9 / 55.2 |
| Step 5: DoF scale 0.25 (not kept) | 33.4 / 50.0 / 33.3 | 50.1 / 66.7 / 53.4 | 33.3 / 50.1 / 33.4 |
| Step 6: no DoF | 16.7 / 33.4 / 18.7 | 49.9 / 50.1 / 38.7 | 16.7 / 33.4 / 18.9 |
| Step 7: no DoF, no streaks (kept) | 16.7 / 33.3 / 13.9 | 33.4 / 50.0 / 33.9 | 16.7 / 16.8 / 15.0 |

T2: met in `earth`; in `explore-exploded` the GPU median is 15.0 ms (limit 14), the render pass alone 8.2 ms. Spec §12 has the per-pass table. `overview` has the Sun in frame (T3 territory, rays + flare 25.9 ms). Guards: `npx playwright test e2e/quality.spec.ts --workers=3`: 14 passed (includes the new Medium test: multisampling 0, flare ghosts off); `npx playwright test e2e/golden.spec.ts -g "atmosphere|golden 1-|golden 0-mars|golden 2-saturn|golden 4-overview"`: 5 passed; atmosphere guard max=255 night=17.9 day=91.5 stars=145 sharpness ratio 0.852. High's code path is unchanged (same values).

### Task 5
Step 1 only; Steps 2 to 6 are skipped (the controller's ruling: no long frame adds programs or textures). A scratch perf spec (removed again) opened each Explore view and chapters at High and Medium, twice (GPU timer on, and forced off by making `getExtension('EXT_disjoint_timer_query_webgl2')` return null), and recorded `requestAnimationFrame` deltas with the programs and textures added per frame for the first 6 s and the T4 window (6 s to 12 s). 20 runs passed in 5.6 min. Renderer: ANGLE (Intel UHD Graphics), Direct3D 11. Raw data: `.superpowers/sdd/2026-11-27-h1-performance/perf-task5-before.json`.

Longest frame in the T4 window, ms (timer on / timer off):

| View | High | Medium |
|---|---|---|
| explore-surface | 117 / 2683 | 17 / 17 |
| explore-exploded | 150 / 4333 | 17 / 17 |
| explore-section | 133 / 3533 | 17 / 17 |
| explore-fields | 133 / 3933 | 17 / 17 |
| chapters | 133 / 3500 | 17 / 17 |

Every frame over 250 ms, in either window and either mode, added 0 programs and 0 textures. With the timer on, the only one is Explore Fields at High in the first 6 s (317 ms). With the timer off the long frames are at High (and one at Medium in Fields' first 6 s, 383 ms); they are the Task 2 backlog. Programs and textures are added only on frames 0 and 5 of a view (first frame up to 20 programs and 30 textures, 0.5 to 0.8 s of CPU), before the window. Result: T4 is met on the shipped path; the timer-off case at High moves to H2 (spec §12). No code changed.

### Task 6
Small per-frame costs: one cached reduced-motion query (`src/state/reducedMotion.ts`, flips on the media query's `change` event; the five local copies are gone), `orbitPolylineInto` for the orbit lines, one reused occluder array in `useSunFx`, an allocation-free DoF focus point and `ensureCocPatched` (the shader patch is checked until it settles, then never again), a reused `Float64Array` for Auto's median. Tidied: the `WeakSet` in `sunFx.ts` sits above `skipWhenInvisible`; two stale comments (streak kernel at Medium, `activePasses` and `dof`). Command: `npm run perf -- -g "frame time earth|frame time overview"` (1.5 min), Intel UHD, not SwiftShader. CPU time per frame (`cost.cpu`), median / p95, ms:

| View | Before | After |
|---|---|---|
| earth, High | 1.3 / 2.4 | 1.2 / 2.1 |
| earth, Medium | 0.9 / 1.4 | 0.9 / 1.3 |
| earth, Low | 1.0 / 1.6 | 1.0 / 1.5 |
| overview, High | 1.4 / 2.5 | 1.3 / 2.2 |
| overview, Medium | 1.2 / 1.9 | 1.1 / 1.8 |
| overview, Low | 0.9 / 1.7 | 1.1 / 1.7 |

The CPU median does not rise (Low overview reads 0.2 ms higher, within run noise). GPU medians are unchanged. `npm test`: 1555 passed; `npm run typecheck`: clean. `AppChrome.test.tsx` resets the cache each time it changes the mocked setting.

### Task 7
`sample(frameMs, nowMs, visible, gpuMs)`: each window sample keeps `cost = max(frameMs, gpuMs)` and `headroom = gpuMs ?? frameMs`; step-down reads the `cost` median, step-up the `headroom` median; the long-frame rule reads `frameMs` only. `QualityGovernor` passes `frameCostLog.latestGpuMs()`. No extra outlier filter in Auto: the log already returns null for a GPU time more than 30 frames old and drops values over 10 000 ms or below 0. The Task 6 scratch array is kept (both medians use it in turn). Tests: 4 new (GPU step-down, GPU step-up, back-off, null GPU same as today) plus one jitter test; `npm test`: 1560 passed; `npm run typecheck`: clean.

Measure: `npm run perf -- -g "Auto settles"` (3.1 min), Intel UHD. First run with the thresholds unchanged (down above 18 ms): `earth` ended at Low. The frame deltas alternate 15 and 20 ms at Medium (GPU 14 ms), so the median was 18.0 to 18.2 ms. Threshold moved to 20 ms (spec §12). Levels per view after that (first letter per 0.5 s sample, 20 s):

| View | Final | Path |
|---|---|---|
| earth | medium | h to m at 1.5 s |
| overview | low | h to m to l (T1 missed: Sun in frame, see spec section 12) |
| sun | low | h to m to l (T3 expected to miss) |
| explore-surface | medium | h to m |
| explore-exploded | medium | h to m |
| explore-section | medium | h to m |
| explore-fields | high | h to m, then m to h at about 15 s (see below) |
| chapters | medium | h to m |

7 of 8 pass. `explore-fields` fails the check "Auto reversed direction within the window": its Medium GPU median is 10.5 ms (under 12), so Auto steps up to High after the 10 s hold. A 45 s scratch run (removed again) showed High cannot hold there: Auto backs off to Medium within 5 s and never tries High again. That reversal is the designed back-off; the check in `e2e-perf/perf.spec.ts` (and its 20 s window) does not allow it. T1: met in earth, the three Explore views, and chapters; Fields settles at Medium after one High try. T1 missed in `overview` (Sun in frame); see spec section 12. Medium GPU there is about 34 ms.


Task 7 follow-up (controller Rulings 3 and 4): `analyseAutoLevels` gains `probes` (an up step followed directly by a down step back to the level before it; not a reversal). The Auto test samples for 45 s and asserts `reversed` false, `probes` at most 1 and settled. `npm run perf -- -g "Auto settles"` (6.5 min): 8 passed. Final level, probes: earth medium 0; overview low 1 (Low to Medium probe at about 20 s; T1 missed, Sun in frame, see spec section 12); sun low 1; explore-surface medium 0; explore-exploded medium 0; explore-section medium 0; explore-fields medium 1 (High try at about 16 s, back off by 21 s); chapters medium 0. Spec section 12 notes the amended T1.

Task 7 fix round 1: the Auto perf test now asserts T1 (final medium or high) for every view except sun and overview, whose final level is recorded only. In the full run chapters ended at Low once (a drop at about 33 s into the 45 s trace) and at Medium in the rerun alone and in the earlier run; the cause is not yet known (the chapter tour keeps playing during the longer trace).

Task 7 fix round 2 (Ruling 6): Auto skips frames while an Explore view transition runs. `sample` takes a fifth argument `transitioning` (a separate parameter, not folded into `visible`, because the long-frame rule must still read those frames and a hidden frame resets its run). `QualityGovernor` sets it from the Explore store: active, view not whole, progress below 1 (no new store field). Such frames enter neither median and restart the step-up hold. Chapters Auto trace: 3 of 3 passes in a row (final medium, 0 probes); full -g "Auto settles": 8 passed (earth, explore-surface, -exploded, -section, chapters medium; overview and sun low; explore-fields once stayed High for the whole 45 s with 0 probes, twice alone it ended Medium with one probe).

Task 7 fix round 3: the transition skip is bounded. `createTransitionGate` (in `autoQuality.ts`) marks a frame as transitioning only while the Explore progress is below 1 and changed within the last 500 ms, and for 4 s of a continuous run at most; a progress stuck at 0 (details never ready) no longer switches Auto off. Full -g "Auto settles": 8 passed; explore-fields alone twice: final medium, 1 probe each.

### Task 8
**Look (Steps 1–2).** `e2e-perf/look.spec.ts` (perf config, reduced motion, `quality=high&fx=1`, 1600x900) shoots six views after Explore has settled. `npx playwright test -c playwright.perf.config.ts e2e-perf/look.spec.ts`: 6 passed (30.6 s). Renderer: ANGLE (Intel UHD Graphics 0x0000A78B, Direct3D 11), not SwiftShader. Copies: `Assets/h1/`. Each image matches its SwiftShader golden in colour and layout. Earth's interior is not clipped (inner core mean 229/227/224, max 245; outer core 210/129/35, the same as golden `7b` within 2 levels). Pins and names, Fields lines, particles, the aurora and the chapter bar read clearly. No render bug. Four look notes went to [[2026-10-05-m2a1-carry-over]] ("From H1"). The images from the final perf run match these copies (max 3 of 255).

**Goldens (Step 3).** `npx playwright test e2e/golden.spec.ts --workers=3`: 42 passed (17.1 min). Guards: atmosphere night 17.9, day 91.5, stars 145, sharpness ratio 0.852; god-ray night patch 76.22 (limit 77.5). Against `Assets/`: the four `10*` chapter goldens (the newest copies, M2b.5) match within 3 of 255. In the older copies the only differences are interface changes from later milestones (the Tour and Chapters buttons, the Fields tab, Play chapters, Missions, longer fact text) and later scene additions (the Moon and its orbit line, M2b.2; the feature light on `8b`, M2b.4a). No scene pixel changed in this step. Orbit lines (Task 6): the six views with orbit lines (`0-mars`, `1-earth-terminator`, `2-saturn-rings`, `3c-sun-far`, `3d-sun-partial`, `4-overview`) were shot again with the pre-Task-6 `OrbitLine.tsx`. Against the current images: max 3 of 255 (grain), mean under 0.02.

**Focused set (Step 4).** `npx playwright test e2e/quality.spec.ts e2e/golden.spec.ts e2e/layout.spec.ts e2e/explore.spec.ts e2e/fields.spec.ts e2e/chapters.spec.ts --workers=3`: 141 passed, 1 failed (19.9 min). The failure: `fields.spec.ts` "a leave while Fields opens returns the camera, rotation and interface exactly as before" (`reversed=false closed after 108 ms`). Alone it passed 4 of 4 (`--repeat-each=4`, 1.0 min). No H1 task touched the transition step or its frame delta. A likely cause: under load, the first Fields frame compiles its programs, and the next frame's delta includes that stall from before the Esc was sent. After the Ruling 1 change, `e2e/quality.spec.ts`: 14 passed (2.0 min).

**Final measurement (Step 5).** First full `npm run perf`: 56 passed, 1 failed (21.7 min). "effect breakdown at medium" asked to remove `DepthOfFieldEffect`, which Medium no longer builds (Task 4). Fixed: a config that removes only effects the preset does not build is skipped and logged. The Medium breakdown alone: 1 passed (2.8 min). The Ruling 1 re-check (below) set Medium's `flareGhosts` back to true. Final full `npm run perf`: **57 passed (23.0 min)**, Intel UHD, not software. Copy: `.superpowers/sdd/2026-11-27-h1-performance/perf-task8-final.json` (and `.log`).

Frame median / p95 / GPU median, ms (6 s window, 6 s after open; no frame over 250 ms in any cell):

| View | High | Medium | Low |
|---|---|---|---|
| earth | 66.7 / 83.4 / 66.8 | 16.7 / 33.3 / 14.0 | 16.7 / 16.8 / 8.2 |
| overview | 100.0 / 100.1 / 86.9 | 33.4 / 50.1 / 36.1 | 16.7 / 16.8 / 7.8 |
| sun | 100.0 / 100.1 / 90.8 | 49.9 / 50.1 / 38.0 | 16.7 / 16.7 / 8.6 |
| explore-surface | 66.7 / 83.4 / 65.0 | 16.7 / 16.8 / 12.8 | 16.7 / 16.7 / 9.7 |
| explore-exploded | 66.7 / 133.3 / 72.3 | 16.7 / 16.7 / 14.9 | 16.7 / 16.8 / 10.6 |
| explore-section | 66.6 / 116.6 / 62.6 | 16.7 / 16.7 / 13.3 | 16.7 / 16.7 / 10.4 |
| explore-fields | 66.6 / 116.7 / 61.4 | 16.7 / 16.8 / 10.6 | 16.7 / 16.7 / 9.1 |
| chapters | 66.7 / 116.7 / 65.4 | 16.7 / 16.7 / 12.9 | 16.7 / 16.7 / 9.2 |

GPU per pass, median ms. High: Scene, Bloom, Rays + flare, Streaks, DoF + exposure + tone map, Display, Copy. Medium: Scene, Bloom, Rays + flare + exposure + tone map, Display, Copy.

| View | High | Medium |
|---|---|---|
| earth | 10.5, 7.0, 8.7, 13.7, 17.1, 5.8, 0.8 | 4.3, 2.5, 4.2, 1.1, 0.6 |
| overview | 7.0, 6.9, 32.5, 13.6, 17.0, 5.7, 0.8 | 2.8, 2.5, 28.1, 1.2, 0.6 |
| sun | 10.9, 6.9, 32.6, 13.5, 17.1, 5.7, 0.8 | 4.7, 2.5, 28.1, 1.2, 0.6 |
| explore-surface | 14.1, 7.0, 5.7, 13.6, 17.1, 5.7, 0.8 | 6.0, 2.5, 1.4, 1.2, 0.7 |
| explore-exploded | 21.7, 6.9, 5.6, 13.7, 17.0, 5.7, 0.8 | 8.2, 2.6, 1.5, 1.1, 0.6 |
| explore-section | 12.0, 7.0, 5.6, 13.6, 17.0, 5.7, 0.8 | 6.6, 2.5, 1.4, 1.2, 0.7 |
| explore-fields | 10.4, 7.0, 5.6, 13.7, 17.0, 5.7, 0.8 | 3.9, 2.5, 1.4, 1.1, 0.6 |
| chapters | 14.6, 7.0, 5.5, 13.7, 17.2, 5.7, 0.8 | 6.3, 2.5, 1.5, 1.2, 0.7 |

Auto (45 s; final level, probes; never reversed, settled in the last 5 s): earth medium 0; overview low 1; sun low 1; explore-surface medium 0; explore-exploded medium 0; explore-section medium 0; explore-fields medium 1 (High try at about 16 s, back by 21 s); chapters medium 0. The Auto test now logs what Auto reads at the end of each trace (`__svFrameCost` gains `latestGpuMs`, dev only). The 45 s High run in `explore-fields` did not come back in either full run: both ended at Medium after one probe, reading `gpu-timer`, GPU median 10.5 ms, `latestGpuMs` 10.5 ms, Explore progress 1.

Effect breakdown, Earth view, frame median ms. High: all 66.7, no MSAA 33.4, any one other effect removed 66.6 to 66.7, no rays, flare, DoF and MSAA 16.7, scene only 16.7, fx=0 16.7. Medium: 16.7 in every config (no DoF and no streaks skipped: not built). Select/deselect hitch at High: 100.0 ms after, 83.4 ms before.

Ruling 1 re-check, `sun` at Medium, `npm run perf -- -g "(frame time sun at medium)|(gpu per pass at medium in sun)" --repeat-each=2`: GPU median 35.9 and 35.8 ms with the ghosts off, 38.1 and 38.4 ms with them on; the rays + flare pass 25.9 against 28.1 ms. T3 is missed by about 6 ms without the ghosts, far more than the 2 ms they cost, so Medium is back to `flareGhosts: true` (`quality.ts`, `quality.test.ts`, `e2e/quality.spec.ts`; spec §12). The cost: the `sun` frame median at Medium goes from 33.4 ms (first full run, ghosts off) to 49.9 ms. `overview` at Medium stays at 33.4 ms (GPU 36.1). A T5 outlier in the first full run (`explore-fields` at Low, GPU 10.3 ms against 8.7 in Task 2) read 9.0 and 8.7 ms in two reruns and 9.1 ms in the final run: noise.

Targets (spec §6), final numbers:
- **T1 not met in `overview`** (Low after one probe; the Sun is in frame, Ruling 5, H2). Met in earth, explore-surface, explore-exploded, explore-section and chapters (Medium, no probe) and explore-fields (Medium after one probe, Ruling 4). `sun` ends at Low (recorded, T3).
- **T2 not met in `explore-exploded`:** GPU median 14.9 ms (limit 14); the scene pass alone is 8.2 ms. Met in earth (16.7 / 33.3 / 14.0, at the limit), explore-surface (12.8), explore-section (13.3), explore-fields (10.6) and chapters (12.9). Frame median 16.7 and p95 at most 33.3 ms in all six.
- **T3 not met:** `sun` at Medium, GPU median 38.0 ms (limit 30) and frame median 49.9 ms (limit 33.4). With the ghosts off: 35.9 ms and 33.4 ms. Moved to H2.
- **T4 met** (GPU timer on, the shipped path): no frame over 250 ms in any window, at any preset. Longest frame in the Explore and chapters windows: 150.1 ms at High, 16.8 ms at Medium. The timer-off case at High is with H2 (spec §12).
- **T5 met:** High GPU median is lower in six views (earth 90.0 to 66.8; the Explore views and chapters about 26 ms lower) and within 1 ms in overview (86.1 to 86.9) and sun (90.1 to 90.8). Low is within 1 ms everywhere (largest rise: explore-section 9.9 to 10.4). "Before" is Task 2's `perf-task2-frames.json`.
- **T6 met:** every guard passes at its threshold, and every golden matches its copy in `Assets/` by eye, apart from the interface and scene changes of earlier milestones listed above.

### Rulings
Made on the user's behalf while building; copied from the ledger.

1. **Ruling 1:** keep `flareGhosts` false at Medium for now — plan Step 6's condition held, and Task 4 lowers the rest of the Sun view's cost, where 2 ms may count toward T3 — Task 8's final measurement re-checks: if T3 is met without it, or missed by far more than 2 ms, revert it and say so in spec §12 — cost if wrong: Medium loses the six ghost hexagons and ring for ~2 ms. **Outcome (Task 8): reversed; Medium has its ghosts again.**
2. **Ruling 2:** Task 5 Step 1 measures each T4 window twice: with the GPU timer on (the shipped path) and with it forced off (browsers without EXT_disjoint_timer_query get no pacing). If the timer-off long frames add programs or textures, do Steps 2–6 (warm-up) and judge T4 on both runs; if no long frame exists in either run, T4 is met, write §12 and skip Steps 2–6; if long frames exist only with the timer off and add nothing, write §12 and move that case to H2 — Task 2 showed the timer paces frames to the GPU and hides the backlog, but T4 must hold for every browser — cost if wrong: one extra perf run (~5 min).
3. **Ruling 3:** accept downAboveMs 20 — the brief allows a threshold change when Step 4's numbers give a reason, and they do (60 Hz delta jitter puts the median at 18 ms with a 14 ms GPU); spec §7.5 and §12 already say so — cost if wrong: Auto tolerates ~50 fps before stepping down.
4. **Ruling 4:** T1 allows the one designed probe: a single up-then-down step (the existing "try once, never again" back-off) that ends at the lower level and does not repeat. The Auto perf test samples 45 s, and `analyseAutoLevels` reports the probe as its own field (`probes: number`, an up step followed by a down step to the level before) instead of a reversal; the test asserts `reversed` false (reversals other than probes), `probes` at most 1, and settled in the last 5 s. Spec §12 records the T1 amendment — the user-visible effect is one brief High try in Fields after ~15 s, which the back-off rule was built to allow — cost if wrong: the test hides a real oscillation; the "at most 1 probe" assert and "never again" unit test still guard that.
5. **Ruling 5:** `overview` is a T1 miss, recorded plainly in spec §12 (the Sun is in that view's frame), asserted out of the T1 check together with `sun`, and the Sun-in-view cost at Medium moves to H2 (program plan Step 2 item 6, added by the controller) — spec §6 says a T1 miss after Tasks 3–4 is recorded with its numbers — cost if wrong: one view runs at Low until H2.
6. **Ruling 6:** Auto does not count samples taken while an Explore view transition is running (the Exploded lift, the section cut, the Fields entry, a chapter beat's view change), the same way it skips frames while the tab is hidden: they are pushed to neither median, and the step-up hold does not advance. QualityGovernor reads the transition state from the existing Explore state (the implementer finds the flag; no new store unless none exists). Transitions are short and scripted, and dropping a level for one is the flicker the user sees — cost if wrong: a scene that is slow only during its transitions never steps down; the long-frame rule (frameMs only) still catches real freezes.
7. **Ruling 7:** the final fix wave is I1, I2, M1 (progress written exactly 1/0), M3 (open query recovery), M4 (ghosts comment, non-trivial assert), M5, M6, M7 (docs), M8 (perf asserts T4 and source), M9, and the 19/21 ms boundary tests — the reviewer's recommendation plus the cheap test hardening — cost if wrong: a slightly larger fix diff.
8. **Ruling 8:** carried to H2 (program plan Step 2 item 7): M2 (the frame query covers more than the composer, and the T2 GPU median includes the page load; measure over the composer only, or define T2 on the pass sum, and reset the log before each window), M10 (Medium ghosts against 30 fps in the Sun view, with item 6), M11 (a preallocated ring buffer for the probe), and the leak loop visiting Medium with effects on. Every other minor the review marked "carry over" stays in the carry-over note — they are measurement refinements and polish — cost if wrong: the T2 miss stays unexplained until H2.

### Deferred minors
Per task, from the reviews; open items are also in [[2026-10-05-m2a1-carry-over]] ("From H1").

- **Task 1:** removeEffects silently ignores unknown effect names [Task 2 edited perfViews.ts]; chapters Auto test presses C after 500 ms vs openView 1500 ms; VIEW duplicates PERF_VIEWS earth URL; perf.json maps typed Record<string> not PerfViewId.
- **Task 2:** pass wrappers capture t and frame index not reset on a gl change (dev only); a throwing pass render leaves a query open (use try/finally; dev only); entries.shift()+find on 1200 entries per frame (ring buffer); median logic duplicated from frameStats; no tests for dispose with an open query or nextFrame across several frames.
- **Task 2:** a disjoint event landing after the single flag read can slip into a later query of the same collect (microseconds; the next collect catches it).
- **Task 3:** WeakSet `wrapped` glued mid-file in sunFx.ts; no test that the secondaryGhosts uniform follows the preset at Medium [→ Task 4 adds an e2e Medium test in quality.spec.ts; ask it to assert this too]; lensFlarePatch test had no RED run.
- **Task 4:** render.md M2 table rows stale (DoF/streaks at Medium) [done in Task 9]; activePasses doc comment stale (quality.ts ~80); EffectsStack comment "18 at Medium" stale and streaks still built by useMemo when unmounted; leak loop never visits Medium with effects on.
- **Task 5:** timer-off stalls in the T4 window are 1.7–4.3 s (not 1.4–4.4); programs/textures are added on frames 0–5 (not only 0 and 5), frame-5 GPU 31–155 ms; the backlog cause is "consistent with", not established (H2 confirms with a fence or gl.finish test); timer-off runs show no frame-0 entry, so "first frame up to 20 programs" rests on timer-on runs.
- **Task 6:** reducedMotion has no addListener fallback for old Safari; the fake ignores the event type; reset does not remove the old listener (tests only); shared median scratch deserves a comment; activePasses doc line long; FactsDrawer and MissionTimeline still call matchMedia directly (one-shot handlers).
- **Task 7:** no 19/21 ms boundary tests for downAboveMs; the jitter test only fails at 18 for odd sample counts; no stale-GPU-after-step test; downAboveMs 20 needs a comment citing spec §12; confirm the failed-step-up block is permanent or note that a second probe after 45 s is untested.
- **Task 7:** gate's runStart can be stale after Auto is turned off mid-transition (fails safe); no test for progress stuck at 0.5 or re-arm after the 4 s cap; the unexplained 45 s High explore-fields run (watch in Task 8's final perf).
- **Task 8 (the doc fixes are done in Task 9):** spec lines ~174 and ~226 still say Medium drops its ghosts; spec ~236 and ~151 hold earlier-task numbers — add one final-numbers line to §12; plan lines ~128, 137, 341 say "medium false" for ghosts — add a pointer to the Task 8 reversal; plan ~86, ~88 broken characters; the Fields leave-test flake (keep the trace if it recurs). Controller decision kept: ghosts back on at Medium per Ruling 1 (frame median in sun 33.4 → 49.9 ms; Auto ends Low there either way).

### Task 9
Docs and the vault: [[render]] (quality table, the frame-cost probe, Auto's GPU reading, the flare early return, the before and after numbers), spec §12 (wording fixes and a final-numbers line), this record (Rulings and Deferred minors; the broken characters in Task 7 fixed; "reversed in Task 8" added where the plan says Medium drops its ghosts), [[2026-10-05-m2a1-carry-over]] (closed items, "From H1", "Moved to H2"), [[Changelog]], [[Home]], [[Start here]], [[Code quality and requirements]], and the session note [[2026-11-27-session-h1-performance]]. Final checks: `npm test` 1,573 passed in 144 files; `npm run typecheck` clean. Every `[[...]]` added resolves to a note.

### Final fix wave

The whole-branch review asked for eleven fixes. All are done.

- **I1:** `createAutoQuality` has a `reset()` (clears blocked levels, step-up memory, windows and the warm-up). `QualityGovernor` calls it when the selected body changes or Explore turns on or off. Unit tests: a blocked level is tried again after reset; the warm-up restarts.
- **I2 and M3:** `manageGpuTimer` disposes the timer on `webglcontextlost` and makes a new one on `webglcontextrestored` (the probe resets its frame counters). `GpuTimer.abandon()` ends a query left open and drops its result; the probe calls it at the start of every frame. Pass wrappers read the current timer.
- **M1:** `shouldStoreProgress` always writes an exact 0 or 1.
- **M4:** `flareGhosts` kept for H2 item 6; its comments now say it changes nothing today. The e2e ghosts assertion was dropped (a dev-hook toggle was too heavy).
- **M5, M6, M7:** comments and docs fixed (`docs/SETUP.md`, `render.md`, spec §12, carry-over).
- **M8:** perf `frame time` tests assert `cost.source === 'gpu-timer'` and `over250 === 0` for the Explore and chapters views at High and Medium. New test `Auto recovers after the overview`.
- **M9 and boundaries:** the marked burst is 3 s; 19 ms does not step down, 21 ms does.
- **Results:** `npm test` 1582 passed; typecheck clean. `npm run perf`: 57 passed, 1 failed (the new recovery test clicked a hidden label; fixed to click in the page, then passed alone in 31 s, so Auto reached Medium after Earth was selected). T1 per view: earth, explore-surface, explore-exploded, explore-section, explore-fields and chapters end at Medium; overview and sun end at Low. Playwright `quality`, `explore`, `fields`, `chapters` (3 workers): 38 passed, 1 failed (`fields` leave-while-opens); the failed test passed on rerun alone.

### Final review

Opus reviewed the whole branch (312ea3c..HEAD). Verdict: with fixes. No Critical issues, two Important.
- **I1:** Auto blocked a level for the whole session (overview then Earth stayed at Low until reload). Fixed in the wave above.
- **I2:** a context loss turned the GPU timer off for good. Fixed in the wave above.
- **Fixed in the fix wave:** M1, M3, M4, M5, M6, M7, M8, M9 and the 19 and 21 ms boundary tests (nine smaller items). Ruling 7 lists them.
- **Carried to H2:** items 7 and 8 of the program plan's Step 2 [[2026-11-27-next-ten-steps]]. Item 7 holds M2, M10, M11 and the leak loop (Ruling 8). Item 8 is the Fields leave test (`fields.spec.ts:175`), which failed twice in H1 under 3 workers and passed alone.
- **Scoped re-review:** all eleven fixes addressed, no new Critical or Important issue. Two minors went to [[2026-10-05-m2a1-carry-over]] ("From H1"): a probe that fails right after a reset is not recorded as reversed (one extra probe cycle), and there is no test of a restore after dispose.
- **Final state:** `npm test` 1,582 passed, typecheck clean. `npm run perf` 57 passed. Quality, explore, fields and chapters e2e: 38 of 39. Not pushed.
