---
title: H2 Carry-over triage and fixes — Implementation Plan
date: 2026-11-28
status: spec and plan written; not started
milestone: H2 (program Step 2)
tags: [plan, hardening, carry-over, accessibility, render]
---

# H2 Carry-over Triage and Fixes Implementation Plan

Back to [[Home]] · Spec: [[2026-11-28-h2-carry-over-design]] · Program: [[2026-11-27-next-ten-steps]] (Step 2) · Follows [[2026-11-27-h1-performance]] · Open items: [[2026-10-05-m2a1-carry-over]] · Handbook: [[Rules]], [[Methodology]]

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** every carry-over item has one label, and the 69 "fix now" items are fixed: pipeline and state hardening, chapter and interface accessibility, the camera's chapter-bar room, the timer-off pacing, a cheaper Sun at Medium, the probe refinements and the Fields flake.

**Architecture:** ten tasks, one per area plus the named program items. Tasks 1 to 5 are small, independent fixes with unit tests (pipeline, state, chapters, interface, camera). Task 6 refines the measuring first, so Tasks 7 (a fence cap on frames in flight when the GPU timer is missing) and 8 (the flare at a lower resolution at Medium) are measured the same way. Task 9 diagnoses and fixes the transition flake and tidies the tests. Task 10 rewrites the carry-over note as the triage table and updates the vault.

**Tech Stack:** the existing stack (TypeScript strict, React 19, React Three Fiber, three 0.186, postprocessing 6.39.5, `@react-three/postprocessing` 3.1.3, Zustand, Zod 4, Vitest with globals off, Playwright on SwiftShader, `npm run perf` on the real GPU). No new dependencies.

**Spec:** `Space_visualizer/Specs/2026-11-28-h2-carry-over-design.md`. Executors read both. The triage table is spec §4.2 (row numbers below are its `#` column); the baseline is spec §3; the targets S1 to S6 are spec §6.

**Branch:** `h2-carry-over`, created in place from `h1-performance` (program Ruling P3: not pushed, no PR).

## Global Constraints
- Every rule in [[Rules]] holds. Official sources only. **No cited value changes,** no new data, no new source, no new dependency.
- **High's look does not change.** The goldens are taken at High; the flare change (Task 8) is Medium only. Every golden guard in `e2e/golden.spec.ts` passes at its current threshold (S6).
- **No view settles lower than after H1** (S4). Medium after H1 (GPU median, ms): `earth` 14.0, `explore-surface` 12.8, `explore-exploded` 14.9, `explore-section` 13.3, `explore-fields` 10.6, `chapters` 12.9, `overview` 36.1, `sun` 38.0. Auto after H1: Medium in six views, Low in `overview` and `sun`.
- Targets: **S1** timer off, High and Medium: no frame over 250 ms in the 6 s window of each Explore view and chapters. **S2** Medium in `sun` and `overview`: GPU median at most 16 ms (composer-only frame query), frame median 16.7 ms. **S3** Auto settles at Medium in `overview` and `sun` (at most the one designed probe). **S5** `fields.spec.ts` "a leave while Fields opens …" passes 20 of 20 under `--workers=3 --repeat-each=20`.
- Every "fix now" item gets a test that fails before its fix. Each step that says "fails" is run and seen to fail.
- `npm test` and `npm run typecheck` from PowerShell (if `node --version` is not 24, put `C:\Program Files\nodejs` first on PATH). Never two Playwright runs at once (the perf run included); `--workers=3` for the big sets. Never stop processes by name; stop only a process you started, by its id. `npm run perf` runs on this machine only.
- Dev-only hooks (`window.__sv*`) stay under `import.meta.env.DEV` and are typed in `src/types/sv-debug.d.ts`.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Stage files by name. Plain, short sentences in docs and user-facing text.

## Review Focus
1. **A browser without `EXT_disjoint_timer_query_webgl2`, at High, in Explore.** Expected: no multi-second frames; the scene keeps showing its last image while the GPU catches up; with the timer present, nothing changes. Pinned in Task 7 (`framePacing.test.ts`: the pacer is not made when a timer exists; a frame is skipped while more than `maxInFlight` fences are unsignalled; it never calls `clientWaitSync` with a timeout) and the perf test `frame time explore-exploded at high, timer off` (`over250` 0).
2. **The Sun comes into view at Medium, or the window is resized, with the low-resolution flare.** Expected: the flare shows on the first frame its opacity drops below 1, at the new size after a resize, with no shader recompile. Pinned in Task 8 (`lowResFlare.test.ts`: `update` renders the target when opacity is 0.4 and skips it at 1; `setSize(1600, 900)` gives a 400x225 target at scale 0.25; the composite shader samples the target with the input added).
3. **The user leaves Fields for Surface during the side-on turn, or switches tabs quickly.** Expected: the camera stops turning when Fields is left; the user's view stays. Pinned in Task 5 (`explore.test.ts`: `fieldsTurnKept('whole', -1)` is false, `fieldsTurnKept('fields', -1)` is true, a feature turn (seq ≥ 0) is untouched).
4. **A long frame (a shader compile, a slow GPU) during an Explore transition.** Expected: the transition slows down; it never jumps to its end in one frame, so a leave mid-opening still reverses from where it was. Pinned in Task 9 (`exploreTransition.test.ts`: `stepTransition` with `dtSeconds` 2 moves `t` by exactly `MAX_STEP_SECONDS / OPEN_SECONDS` and `focus` by `MAX_STEP_SECONDS / FOCUS_SECONDS`).
5. **On a phone, the user pauses or plays chapters while a card is involved.** Expected: focus never falls to the page body; it goes to the card on a pause and to the bar's Play button on play. Pinned in Task 3 (`ExploreOverlay.test.tsx`: narrow, Mars Surface with a feature selected, playing, Pause focused; after the pause `document.activeElement` is the card's close button; after play it is the bar's Play button).

---

## File Structure
| File | Responsibility |
|---|---|
| `pipeline/lib/fetchCached.ts`, `pipeline/textures/fetchBinary.ts`, `pipeline/textures/verifySources.ts` | A cache copy only from the same URL; binary fetch hardening; HEAD check |
| `pipeline/textures/derive.ts`, `pipeline/textures/build.ts` (tests) | Empty-list guard; budget tests |
| `pipeline/sources/nssdcPlanetSheet.ts`, `pipeline/sources/quotedReference.ts`, `pipeline/build/buildDetails.ts`, `pipeline/run.ts` | Parser and check hardening; stale details files |
| `src/state/detailsStore.ts`, `src/state/chapterStore.ts`, `src/state/reducedMotion.ts` | Store hardening |
| `src/ui/hotkeys.ts`, `src/ui/chapters/chapterModel.ts`, `src/ui/explore/ExploreOverlay.tsx`, `src/styles/explore.css` | Chapter keys, captions, focus, progress line |
| `src/ui/ControlPanel.tsx`, `src/ui/Header.tsx`, `src/ui/FactsDrawer.tsx`, `src/ui/format.ts`, `src/ui/imagery.ts`, `src/styles/app.css` | Interface accessibility and text |
| `src/camera/explore.ts`, `src/camera/tour.ts`, `src/camera/CameraSystem.tsx`, `src/state/exploreStore.ts`, `src/ui/chapters/ChapterBar.tsx` | Camera fixes and the chapter-bar room |
| `src/render/frameCost.ts`, `src/render/frameStats.ts`, `src/render/FrameCostProbe.tsx`, `e2e-perf/*`, `e2e/quality.spec.ts` | Measurement refinements |
| `src/render/framePacing.ts` (new), `src/render/EffectsStack.tsx` | The fence cap |
| `src/render/effects/lowResFlare.ts` (new), `src/render/quality.ts`, `src/render/EffectsStack.tsx`, `src/core/shadows/eclipse.ts`, `src/render/useDevicePixelRatio.ts` (new), `src/scene/SceneRoot.tsx` | The Sun at Medium; render hygiene |
| `src/scene/interior/exploreTransition.ts`, `e2e/fields.spec.ts`, `e2e/consoleErrors.ts` (new), `e2e/golden.spec.ts`, `src/render/autoQuality.ts` | The flake and test hygiene |
| Vault notes, `docs/SETUP.md` | Docs, the triage table, history |

---

### Task 1: Pipeline hardening
Spec §5.1. Rows 15 to 20, 25, 28, 29, 110, 114, 127, 132, 134, 136, 151, 194, 199.

**Files:**
- Modify: `pipeline/lib/fetchCached.ts`, `pipeline/lib/fetchCached.test.ts`, `pipeline/textures/fetchBinary.ts`, `pipeline/textures/fetchBinary.test.ts`, `pipeline/textures/verifySources.ts`, `pipeline/textures/derive.ts`, `pipeline/textures/derive.test.ts`, `pipeline/textures/build.test.ts`, `pipeline/sources/nssdcPlanetSheet.ts`, `pipeline/sources/nssdcPlanetSheet.test.ts`, `pipeline/sources/quotedReference.ts`, `pipeline/sources/quotedReference.test.ts`, `pipeline/build/buildDetails.ts`, `pipeline/build/buildDetails.test.ts`, `pipeline/run.ts`, `pipeline/build/generatedData.test.ts`, `pipeline/sources/landmarks.test.ts`, `pipeline/reference/README.md`
- Create: `pipeline/textures/verifySources.test.ts`

**Interfaces:**
- Produces:
  - `cacheMatches(meta: { url?: string }, url: string): boolean` exported from `fetchCached.ts` (true only when `meta.url === url`). `fetchCached` and `fetchBinaryCached` use it. Offline or on the fallback, a mismatch throws `Cached copy of ${url} at ${file} was fetched from ${meta.url}; fetch it again online`. Online, a mismatch fetches again.
  - `fetchBinaryCached`: `mkdir(path.dirname(file), { recursive: true })`; the Content-Length check runs only when `content-encoding` is absent or `identity`; on a non-OK status it calls `await res.body?.cancel()` before throwing `HTTP ${status} for ${url}`.
  - `checkHead(product: { approxBytes: number }, res: { ok: boolean; status: number; headers: { get(n: string): string | null } }): { ok: boolean; note: string }` in `verifySources.ts` (not ok on a non-OK status, or when a Content-Length is given and differs from `approxBytes` by more than 25 %). Each HEAD has `signal: AbortSignal.timeout(30_000)`. The script body moves under `if (import.meta.url === pathToFileURL(process.argv[1]!).href)` so the test can import `checkHead`.
  - `calibrateMask` throws `calibrateMask needs at least one land and one water point` on an empty list.
  - `parseMagnetosphere`: for each optional line (`Dipole tilt to rotational axis`, `Longitude of tilt`, `Dipole offset`, `Surface (1 R…) field strength`, `Geocentric Dipole`), when the label is in the block but the value pattern does not match, it throws `Magnetosphere line not understood: "<the line>"`.
  - `verifyInteriors` adds the error `<body>/<layer>: <key> min <a> is over max <b>` for any range with min over max.
  - `buildDetails` logs `WARN <body>: mean radius not parsed from the sheet (<message>); using the catalogue radius` through its existing log function before the fallback.
  - `run.ts` removes every `public/data/solar-system/details/*.json` whose id is not in the built list, and logs each removal.

- [ ] **Step 1: Write the failing tests.**
  - `fetchCached.test.ts`: a cache whose meta has `url: 'https://a.example/x'`, asked offline for `'https://a.example/y'`, rejects with a message containing both URLs; online with a fake fetch, it calls fetch once and rewrites the meta with the new URL. `cacheMatches({}, 'u')` is false.
  - `fetchBinary.test.ts`: the same two cases for `fetchBinaryCached`; a cache name `sub/dir/x.bin` is written; a fake 200 with `content-encoding: gzip`, `content-length: 10` and a 20-byte body succeeds; a fake 404 rejects with `HTTP 404 for …` and its body's `cancel` was called once.
  - `verifySources.test.ts`: `checkHead({ approxBytes: 1000 }, ok 200, length 1100).ok` true; length 1300 false; status 404 false; no length true.
  - `derive.test.ts`: `calibrateMask` with `land: []` throws; `rollColumns(data, 4, 1, 1, 0)` returns values equal to the input.
  - `build.test.ts`: `committedBytes` of a temp dir with a 3-byte and a 5-byte file is 8.
  - `generatedData.test.ts`: `bodies.json` has no body with id `sky`.
  - `nssdcPlanetSheet.test.ts`: the Uranus fixture's dipole has `tiltDeg.value` 58.6 and `offsetRadii.value` 0.3 (read the fixture for the exact values and assert them); a sheet text where `Dipole tilt to rotational axis: about sixty degrees` throws `Magnetosphere line not understood`.
  - `quotedReference.test.ts`: a layer with `depthKm: { min: 100, max: 50 }` gives one error naming min and max.
  - `buildDetails.test.ts`: a sheet whose mean-radius line is unreadable logs one `WARN` containing `mean radius not parsed` and still builds.
- [ ] **Step 2: Run them to see them fail.** `npx vitest run pipeline` → the new tests FAIL.
- [ ] **Step 3: Implement** the interfaces above. Fix the README (the example error at line 117 gets a date that is not in its quote; the blank line in the Files list; the stale sentence named in row 194) and move the import at `landmarks.test.ts:10` to the top.
- [ ] **Step 4: Run them to see them pass.** `npx vitest run pipeline` → PASS. `npm test` and `npm run typecheck` → clean.
- [ ] **Step 5: The offline build.** `npm run data:offline` → clean, the same source count as before (222), no file in `public/data` changed (`git status --short public/data` empty). If the URL check rejects a cached file, that cache is stale: record the file and URL in the Execution record and ask the controller (a refetch needs the network).
- [ ] **Step 6: Commit** `fix(pipeline): cache only from the same URL; parser, range and fetch hardening`.

### Task 2: State hardening
Spec §5.2. Rows 138 to 140, 257, 296, 298.

**Files:**
- Modify: `src/state/detailsStore.ts`, `src/state/detailsStore.test.ts`, `src/state/chapterStore.ts`, `src/state/chapterStore.test.ts`, `src/state/exploreStore.test.ts`, `src/state/reducedMotion.ts`, `src/state/reducedMotion.test.ts`, `src/ui/FactsDrawer.tsx`, `src/ui/explore/MissionTimeline.tsx`

**Interfaces:**
- Produces:
  - `DETAILS_TIMEOUT_MS = 20_000` in `detailsStore.ts`; `fetchDetails` passes `signal: AbortSignal.timeout(DETAILS_TIMEOUT_MS)`. Messages: timeout `Loading details for ${bodyId} timed out.`; a JSON parse failure `Details for ${bodyId} are not valid JSON.`; any other thrown error `Could not load details for ${bodyId}: ${message}`.
  - `chapterStore`: `goTo` and `finish` return `{}` when `bodyId` is null.
  - `reducedMotion.ts`: uses `addEventListener('change', …)` or, when missing, `addListener(…)`; keeps the query and listener so `resetReducedMotionForTests()` removes them.
  - `FactsDrawer` and `MissionTimeline` call `prefersReducedMotion()` for their scroll behaviour.

- [ ] **Step 1: Write the failing tests.**
  - `detailsStore.test.ts`: a fake fetch that never resolves until its signal aborts (use fake timers, advance 20,000 ms) gives `{ status: 'error', message: 'Loading details for mars timed out.' }`; a 200 whose `json()` throws `SyntaxError` gives `Details for mars are not valid JSON.`; a fetch rejecting `TypeError('Failed to fetch')` gives `Could not load details for mars: Failed to fetch`; HTTP 500 gives the HTTP message; `retry` while `loading` does not fetch again; `retry` from `missing` fetches once.
  - `chapterStore.test.ts`: with no session, `goTo({ chapterId: 'fields', beatIndex: 0 })` leaves `pos` null and `applySeq` unchanged; `finish()` leaves `finished` false. `exploreStore.test.ts`: `showMissions(true)`, then `leave()`, then `enter('mars')` gives `missionsOpen` false.
  - `reducedMotion.test.ts`: a fake `MediaQueryList` with only `addListener` flips the value on its listener; after `resetReducedMotionForTests()` the fake's listener was removed (`removeEventListener` or `removeListener` called once).
- [ ] **Step 2: Run them to see them fail.** `npx vitest run src/state` → FAIL.
- [ ] **Step 3: Implement** the interfaces.
- [ ] **Step 4: Run them to see them pass.** `npx vitest run src/state src/ui/FactsDrawer.test.tsx src/ui/explore/MissionTimeline.test.tsx` → PASS. `npm test`, `npm run typecheck` → clean.
- [ ] **Step 5: Commit** `fix(state): details timeouts and messages, chapter guards, one reduced-motion helper`.

### Task 3: Chapters: keys, focus, progress line and captions
Spec §5.3. Rows 104, 240, 254, 262, 269 to 272. Program item 2.

**Files:**
- Modify: `src/ui/hotkeys.ts`, `src/ui/hotkeys.test.ts`, `src/ui/chapters/chapterModel.ts`, `src/ui/chapters/chapterModel.test.ts`, `src/ui/explore/ExploreOverlay.tsx`, `src/ui/explore/ExploreOverlay.test.tsx`, `src/styles/explore.css`, `e2e/chapters.spec.ts`

**Interfaces:**
- Produces:
  - `hotkeys.ts`: `onChapterControl` also holds for `e.key === 'Tab'` (Shift+Tab is the same key with `shiftKey`).
  - `closeSentence(parts: CaptionPart[]): CaptionPart[]` in `chapterModel.ts`: trims trailing white space from the last text part (dropping it if it becomes empty) and turns a `'. '` text part that follows a part ending in `.` into `' '`. Every beat's caption goes through it in `buildChapters`.
  - `explore.css`: the reduced-motion rule becomes `.chapter-bar__progress { animation-timing-function: steps(4, end) !important; }` (no duration override).
  - `ExploreOverlay`: the effect that keeps focus in the overlay (line 309) also runs on `barHidden` and `playing`. When `document.activeElement` is null or `body`: if the bar just became shown it focuses `.chapter-bar .chapter-bar__play`; if a card just became shown it focuses the card's close button (`.explore-card button[aria-label^="Close"]`); otherwise the checked tab, as today.

- [ ] **Step 1: Convert** `src/ui/hotkeys.test.ts` to UTF-8 (the byte `0xA7` at offset 947 becomes `§`, `0xC2 0xA7`) and move every import above the first `describe`. Run `npx vitest run src/ui/hotkeys.test.ts` → PASS (no behaviour change). PowerShell check: the file has 2 bytes ≥ 0x80 and they are `C2 A7`.
- [ ] **Step 2: Write the failing tests.**
  - `hotkeys.test.ts`: chapters playing; a `keydown` `Tab` whose target is a button inside `<section data-chapter-control>` leaves `playing` true; `Tab` with `shiftKey` there too; `Tab` on `document.body` pauses. C while a Tour runs: `useTourStore.getState().active` is false afterwards and the chapter store matches what the `'chapters'` branch of `useHotkeys` does with no Tour (a regression pin; it may pass at once). A `keydown` `c` whose target is an `<input>` leaves `playing` and `bodyId` unchanged.
  - `chapterModel.test.ts`: in "the caption rule over every committed details file", for every beat, the last part's text does not match `/\s$/` and `captionText(beat.caption)` does not contain `'. .'`. `closeSentence([text('St.'), text('. '), quote('x', 's')])` has `' '` as its second part.
  - `ExploreOverlay.test.tsx` (Review Focus 5): `matchMedia` mocked narrow; Mars Explore, Surface, `selectFeature('olympus-mons')`, chapters playing; focus the bar's Pause button; `pause()` → `document.activeElement` is the feature card's close button; `play()` → it is `.chapter-bar__play`.
  - `e2e/chapters.spec.ts`: with `reducedMotion: 'reduce'`, while a beat plays, `getComputedStyle(.chapter-bar__progress).animationTimingFunction` is `steps(4, end)` and its `animationDuration` is not `0.001s`.
- [ ] **Step 3: Run them to see them fail.** `npx vitest run src/ui/hotkeys.test.ts src/ui/chapters/chapterModel.test.ts src/ui/explore/ExploreOverlay.test.tsx` → FAIL (the C-during-Tour pin may pass at once; that is expected, it is a regression pin).
- [ ] **Step 4: Implement** the interfaces.
- [ ] **Step 5: Run them to see them pass.** Same command → PASS. `npm test`, `npm run typecheck` → clean. `npx playwright test e2e/chapters.spec.ts --workers=3` → all pass.
- [ ] **Step 6: Commit** `fix(chapters): Tab on the bar, focus on a swap, a stepped line, clean captions`.

### Task 4: Interface accessibility and text
Spec §5.4. Rows 11, 75, 78, 80 to 82, 98, 99. Program item 2 (Exhibit).

**Files:**
- Modify: `src/ui/ControlPanel.tsx`, `src/ui/ControlPanel.test.tsx`, `src/ui/Header.tsx`, `src/ui/Header.test.tsx`, `src/ui/FactsDrawer.tsx`, `src/ui/FactsDrawer.test.tsx`, `src/ui/format.ts`, `src/ui/format.test.ts`, `src/ui/imagery.ts`, `src/ui/imagery.test.ts`, `src/styles/app.css`, `e2e/layout.spec.ts`

**Interfaces:**
- Produces:
  - Exhibit: `<button type="button" aria-disabled="true" aria-describedby="exhibit-note" onClick={undefined}>Exhibit</button>` plus `<span id="exhibit-note" className="visually-hidden">Exhibit mode arrives in M2c.</span>`; the `title` stays. CSS gives `[aria-disabled="true"]` the disabled look.
  - Facts: `<button … aria-keyshortcuts="F">Facts &amp; sources <kbd>(F)</kbd></button>`.
  - Drawer: on open, unless a `focusSource` is set, focus moves to the drawer's `<h2 tabIndex={-1}>`; the element focused before opening is kept and refocused on close (if still in the page). The highlight `setTimeout` id is cleared in the effect's cleanup.
  - `app.css`: `.header__narrative-toggle { min-height: 24px; min-width: 24px; }`; in the phone query `.bottom-bar__footer { font-size: 12px; }` and `.sky-credit { font-size: 12px; }`.
  - `formatLightTimeShort(seconds)`: rounds to the shown precision before choosing the unit: `59.96` → `'1.0 min'`, `7176` (119.6 min) → `'2.0 h'`, `59.94` → `'59.9 s'`. `formatDuration(1)` → `'1 hour'`; `formatDuration(1.04)` → `'1 hour'`; `formatDuration(2)` → `'2 hours'`.
  - `illustrativeNotes`: for `render.shader === 'earth'` with `imagery.night`, adds `'Night-light tint is illustrative.'`.

- [ ] **Step 1: Write the failing tests.**
  - `ControlPanel.test.tsx`: the Exhibit button is not `disabled`, has `aria-disabled="true"`, its accessible description is `Exhibit mode arrives in M2c.`, and a click leaves the Style state unchanged (Realistic still pressed).
  - `Header.test.tsx`: the Facts button has `aria-keyshortcuts="F"` and its text contains `(F)`.
  - `FactsDrawer.test.tsx`: open the drawer from a focused button → the heading `Earth` is focused; close it → that button is focused again; unmount while a highlight is pending → no timer left (`vi.getTimerCount()` 0 with fake timers).
  - `format.test.ts`: the values above.
  - `imagery.test.ts`: Earth's notes contain `'Night-light tint is illustrative.'`; Mars' do not.
  - `e2e/layout.spec.ts` at 390x844: the "Show more" button's box is at least 24 by 24 px, and `.bottom-bar__footer` computes `font-size: 12px`; the existing overlap checks still pass.
- [ ] **Step 2: Run them to see them fail.** `npx vitest run src/ui/ControlPanel.test.tsx src/ui/Header.test.tsx src/ui/FactsDrawer.test.tsx src/ui/format.test.ts src/ui/imagery.test.ts` → FAIL.
- [ ] **Step 3: Implement** the interfaces.
- [ ] **Step 4: Run them to see them pass.** Same command → PASS. `npm test`, `npm run typecheck` → clean. `npx playwright test e2e/layout.spec.ts e2e/interface.spec.ts --workers=3` → all pass. Look at the 390x844 layout screenshot the spec writes: the footer still fits on its line.
- [ ] **Step 5: Commit** `fix(ui): Exhibit reachable as a disabled control, drawer focus, (F), rounding, small-screen sizes`.

### Task 5: Camera: the Fields turn, the tour, the drift and the chapter bar's room
Spec §5.5. Rows 91, 94, 96, 251, 264, 266. Program items 2 and 4.

**Files:**
- Modify: `src/camera/explore.ts`, `src/camera/explore.test.ts`, `src/camera/tour.ts`, `src/camera/tour.test.ts`, `src/camera/CameraSystem.tsx`, `src/state/exploreStore.ts`, `src/state/exploreStore.test.ts`, `src/ui/chapters/ChapterBar.tsx`, `src/ui/chapters/ChapterBar.test.tsx`, `e2e/chapters.spec.ts`

**Interfaces:**
- Produces:
  - `fieldsTurnKept(view: ExploreView, turnSeq: number): boolean` in `explore.ts`: false when `turnSeq === -1` (the Fields turn) and `view !== 'fields'`; true otherwise. `CameraSystem` sets `r.explore.turn = null` when it is false.
  - `chapterDriftRad`: a non-finite `deltaS` gives 0.
  - `tourDwellOffsetRad(phase: { phase: 'flight' | 'dwell'; t: number }, reducedMotion: boolean): number` in `tour.ts`: 0 under reduced motion or in flight; `phase.t * TOUR.dwellS * TOUR.orbitRadPerS` otherwise. `tourExitStopIndex(index: number, phase: { phase: 'flight' | 'dwell'; t: number } | null): number`: in flight with `t < 0.5` and `index > 0`, `index - 1`; otherwise `index` (at least 0). `CameraSystem` uses both (it keeps the last phase on `r.tour`).
  - `exploreStore`: `chapterInsetBottom: number` (0 in `IDLE`) and `setChapterInsetBottom(frac: number): void` (non-finite → 0; clamped to [0, 0.45]; no set when unchanged).
  - `ChapterBar`: while `active`, its `publish` also calls `setChapterInsetBottom((innerHeight - top) / innerHeight)`; on idle and on unmount it sets 0.
  - `exploreFitScale(halfHeightRadii: number, fovRad: number, aspect: number, insetFrac = 0): number`: the needed half-height is divided by `1 - inset` (inset clamped to [0, 0.9)); with inset 0 it equals today's value.
  - `CameraSystem`: `const target = max(onFields ? insetBottom : 0, chapterPlayingOrPaused ? chapterInsetBottom : 0)`; `r.explore.inset` approaches it (as today); every view applies `fieldsInsetOffset` with `inset * shown.progress` on Fields and `inset` elsewhere, and `exploreFitScale(…, inset)`.

- [ ] **Step 1: Write the failing tests.**
  - `explore.test.ts` (Review Focus 3): `fieldsTurnKept('whole', -1)` false; `fieldsTurnKept('exploded', -1)` false; `fieldsTurnKept('fields', -1)` true; `fieldsTurnKept('whole', 3)` true. `chapterDriftRad(NaN, on)` is 0. `exploreFitScale(1.05, fov, 16 / 9, 0.25)` equals `exploreFitScale(1.05, fov, 16 / 9) / 0.75` when that exceeds 1 (pick a `halfHeightRadii` that makes it exceed 1, for example 1.5, and assert to 1e-12); `exploreFitScale(h, fov, a, 0)` equals the three-argument call.
  - `tour.test.ts`: `tourDwellOffsetRad({ phase: 'dwell', t: 0.5 }, true)` is 0; with `false` it is `0.5 * TOUR.dwellS * TOUR.orbitRadPerS`. `tourExitStopIndex(3, { phase: 'flight', t: 0.2 })` is 2; `t: 0.8` gives 3; `(0, { phase: 'flight', t: 0.2 })` gives 0; a dwell gives the index.
  - `exploreStore.test.ts`: `setChapterInsetBottom(0.7)` stores 0.45; `NaN` stores 0; `leave()` resets it to 0.
  - `ChapterBar.test.tsx`: with the bar's top mocked at 540 of a 720 px window, an active bar sets `chapterInsetBottom` to 0.25; `stop()` sets 0.
  - `e2e/chapters.spec.ts`: at 1280x720, `target=mars&chapter=surface` played and paused, in a canvas screenshot, the lowest row of the column through the canvas centre whose grey level is over 40 (the body's lit bottom edge; the scene holds the beat with `e2e/holdTimers.ts`) lies above the bar's top edge (`.chapter-bar` `getBoundingClientRect().top`).
- [ ] **Step 2: Run them to see them fail.** `npx vitest run src/camera src/state/exploreStore.test.ts src/ui/chapters/ChapterBar.test.tsx` → FAIL.
- [ ] **Step 3: Implement** the interfaces.
- [ ] **Step 4: Run them to see them pass.** Same command → PASS. `npm test`, `npm run typecheck` → clean.
- [ ] **Step 5: The end-to-end checks.** `npx playwright test e2e/chapters.spec.ts e2e/explore.spec.ts e2e/fields.spec.ts e2e/golden.spec.ts -g "chapter|10-|fields|explore" --workers=3` → all pass. Look at the four `10*` goldens against `Assets/m2b5/`: the body now sits higher, clear of the bar (an intended change); copy the new ones to `Assets/h2/` and say so in spec §10.
- [ ] **Step 6: Commit** `fix(camera): stop the Fields turn off Fields, reduced-motion tour, room for the chapter bar`.

### Task 6: The probe measures the composer only, and the measuring tidied
Spec §5.6. Rows 279, 281, 284, 285, 291, 293, 297. Program item 7.

**Files:**
- Modify: `src/render/FrameCostProbe.tsx`, `src/render/frameCost.ts`, `src/render/frameCost.test.ts`, `src/render/frameStats.ts`, `src/render/frameStats.test.ts`, `src/render/gpuTimer.test.ts`, `src/render/autoQuality.ts` (comment only), `e2e-perf/perf.spec.ts`, `e2e-perf/perfViews.ts`, `e2e/quality.spec.ts`, `docs/SETUP.md`

**Interfaces:**
- Produces:
  - `medianOf(values: ArrayLike<number>): number` in `frameStats.ts` (the element at `n >> 1` of the sorted copy; 0 for none); `frameStats` and the log's per-pass medians use it.
  - `createFrameCostLog(capacity)`: a preallocated ring (typed arrays for `frame`, `gpuMs` with NaN for null, `cpuMs`, `programsAdded`, `texturesAdded`, a head index and a count). `setGpu(frame, ms)` finds the slot at `frame % capacity` and writes only if its stored frame equals `frame`. The `FrameCostLog` interface is unchanged.
  - `FrameCostProbe`: the `frame` query begins in a `useFrame` at priority 0.9 and ends in one at 1.1. The CPU span (-3 to 2) and the per-pass mode stay.
  - `perf.spec.ts`: each `frame time` test calls `__svFrameCost({ reset: true })` before `recordFrameTimes`; the chapters Auto test waits 1,500 ms before C; `VIEW` is `PERF_VIEWS[0].url`; `views`, `perPass` and `autos` are typed `Partial<Record<PerfViewId, …>>`.
  - `quality.spec.ts`: the leak loop runs 12 iterations with `effectsOn = i % 3 !== 0`, so it visits High and Medium with effects on at least twice each; it asserts `mediumWithEffectsVisits >= 2`.

- [ ] **Step 1: Write the failing tests.**
  - `frameStats.test.ts`: `medianOf([3, 1, 2])` is 2; `medianOf([])` is 0.
  - `frameCost.test.ts`: with capacity 4, push frames 0 to 9: `summary().cpu.frames` is 4 and `setGpu(5, 7)` is ignored (frame 5 left the ring) while `setGpu(9, 7)` sets it; `latestGpuMs()` is 7. Push 10,000 frames into capacity 1,200 and `summary()` still has 1,200 (no growth).
  - `gpuTimer.test.ts`: `dispose()` with a query open deletes it (the fake's `deleteQuery` count equals the created count); three frames of `begin`, `end`, `nextFrame` with results ready give frames 0, 1, 2 in order; after `manageGpuTimer`'s context is lost and restored, `current` is a new working timer and the old one is not used.
- [ ] **Step 2: Run them to see them fail.** `npx vitest run src/render/frameStats.test.ts src/render/frameCost.test.ts src/render/gpuTimer.test.ts` → FAIL.
- [ ] **Step 3: Implement** the interfaces. Add the comment on the shared median scratch in `autoQuality.ts` (row 297).
- [ ] **Step 4: Run them to see them pass.** Same command → PASS. `npm test`, `npm run typecheck` → clean. `npx playwright test e2e/quality.spec.ts --workers=3` → all pass (the new leak loop included; record its peaks).
- [ ] **Step 5: Measure.** `npm run perf -- -g "frame time|gpu per pass at medium"` (PowerShell). Record per view at Medium: the frame-query GPU median and the per-pass sum. Expected: the frame query is now within 0.5 ms of the pass sum (it read 1.0 to 1.6 ms above, spec §3.1). Record H1's T2 on the new reading for `explore-exploded` and `earth`.
- [ ] **Step 6: Update** `docs/SETUP.md` §5: the frame query spans the composer; the log is reset before each window.
- [ ] **Step 7: Commit** `perf(probe): the frame query spans the composer; a ring buffer; the leak loop visits Medium`.

### Task 7: Frames in flight without the GPU timer
Spec §5.7 and §3.2. Row 289. Program item 5. Implementer on Opus (judgement on the measurements).

**Files:**
- Create: `src/render/framePacing.ts`, `src/render/framePacing.test.ts`
- Modify: `src/render/EffectsStack.tsx`, `src/render/FrameCostProbe.tsx` (exports whether the timer exists), `src/render/frameCost.ts` (a `timerAvailable` flag), `e2e-perf/perfViews.ts`, `e2e-perf/perf.spec.ts`, `src/types/sv-debug.d.ts`

**Interfaces:**
- Consumes: `createGpuTimer` returning null (Task 2 of H1); the composer ref in `EffectsStack`.
- Produces:
  - `interface FramePacer { shouldRender(): boolean; afterRender(): void; dispose(): void }`; `createFramePacer(gl: WebGL2RenderingContext, opts: { maxInFlight: 1 | 2 }): FramePacer`. `afterRender` pushes `gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)` and calls `gl.flush()`. `shouldRender` deletes every signalled fence from the front (read with `gl.getSyncParameter(f, gl.SYNC_STATUS) === gl.SIGNALED`), then returns `fences.length <= maxInFlight`. It never calls `clientWaitSync`. `dispose` deletes every fence.
  - `installPacing(composer: { render(dt?: number): void }, pacer: FramePacer): () => void` in `framePacing.ts`: wraps `render` so a skipped frame does nothing (the canvas keeps its last image) and a rendered one calls `afterRender`; the returned function restores the original.
  - `EffectsStack` installs it when `frameCostLog.timerAvailable === false`, with `PACING.maxInFlight` (a constant in `framePacing.ts`, set in Step 3), and removes it on unmount or a composer rebuild.
  - Dev only: `window.__svTimerOff` read at start (set by an init script) makes `FrameCostProbe` act as if the extension were missing, for the perf test.
  - Perf tests `frame time <id> at high, timer off` and `… at medium, timer off` for the five Explore views and chapters: they assert `over250 === 0` (S1) and record the frame stats.

- [ ] **Step 1: Confirm the cause with the committed test, before any fix.** Add the timer-off perf tests and the dev flag only. `npm run perf -- -g "timer off"` → they FAIL at High (spec §3.2 saw 4 frames over 250 ms in `explore-exploded` and `chapters`). Record every view.
- [ ] **Step 2: Write the failing unit tests** (a fake WebGL2 context with `fenceSync`, `getSyncParameter`, `deleteSync`, `flush`, `clientWaitSync` as spies; the test marks fences signalled).
  - `shouldRender()` is true with no fences. After three `afterRender()` with none signalled and `maxInFlight` 2, it is false; after the oldest is signalled, true, and that fence was deleted. `clientWaitSync` was never called.
  - `installPacing`: with `shouldRender` false the original `render` is not called and `afterRender` is not called; with true both are, once, in that order; the restore function puts the original back.
  - Review Focus 1: with a timer present (`frameCostLog.timerAvailable` true), `EffectsStack`'s decision helper `pacingWanted(timerAvailable: boolean): boolean` returns false.
- [ ] **Step 3: Measure the choices.** With a temporary dev switch `window.__svPacing = 'fence1' | 'fence2' | 'finish' | 'readpixels'` (removed before the commit), run `npm run perf -- -g "timer off"` once per choice. Keep the fence setting with the most frames and no frame over 250 ms at High and Medium; take `finish` or `readpixels` only if neither fence setting meets S1 (spec §9 call 4). Record the table in the Execution record and set `PACING.maxInFlight`.
- [ ] **Step 4: Implement** the pacer, its install and the flag. Run `npx vitest run src/render/framePacing.test.ts` → PASS. `npm test`, `npm run typecheck` → clean.
- [ ] **Step 5: Measure after.** `npm run perf -- -g "timer off|frame time explore|frame time chapters"` → the timer-off tests pass (S1); the timer-on numbers are within 1 ms GPU of Task 6's (the pacer is off there). Record both.
- [ ] **Step 6: Commit** `perf(render): cap the frames in flight when the GPU timer is missing`.

### Task 8: The Sun in view at Medium, and render hygiene
Spec §5.8 and §3.1. Rows 37, 65, 288, 290, 292. Program items 6 and 7. Implementer on Opus (look work).

**Files:**
- Create: `src/render/effects/lowResFlare.ts`, `src/render/effects/lowResFlare.test.ts`, `src/render/useDevicePixelRatio.ts`, `src/render/useDevicePixelRatio.test.ts`
- Modify: `src/render/EffectsStack.tsx`, `src/render/quality.ts`, `src/render/quality.test.ts`, `src/core/shadows/eclipse.ts`, `src/core/shadows/eclipse.test.ts`, `src/scene/SceneRoot.tsx`, `e2e/quality.spec.ts`, `e2e-perf/look.spec.ts`

**Interfaces:**
- Consumes: the `LensFlareEffect` built in `EffectsStack` (its fragment shader after `patchLensFlareEarlyOut`, and its `uniforms` Map, which `useSunFx` drives).
- Produces:
  - `QualityPreset.flareResolutionScale: number`: High 1 (today's in-pass flare), Medium 0.25 or 0.5 (set in Step 4), Low 1 (no flare mounted). `flareGhosts` and the per-frame `flare.secondaryGhosts = …` line are removed; Medium and High keep the library default (ghosts on).
  - `class LowResFlareEffect extends Effect` in `lowResFlare.ts`: `constructor(source: LensFlareEffect, scale: number)`. It owns a `WebGLRenderTarget` (half float, no depth) at `scale` of the composer size (`setSize(w, h)` → `Math.max(1, Math.round(w * scale))` by the same for h) and a full-screen `ShaderMaterial` that runs the source's `mainImage` with `inputColor` 0 and reads the **same `Uniform` objects** as the source (no copies). `update(renderer, inputBuffer)` renders into the target only while `source.uniforms.get('opacity').value < 0.999`; otherwise it clears the target once and skips. Its own fragment is `outputColor = vec4(inputColor.rgb + texture2D(flareMap, uv).rgb, inputColor.a);` with `flareMap` the target's texture. The blend function stays fixed (no recompile when the Sun shows).
  - `EffectsStack`: the `flare` element mounts the source flare when `preset.flareResolutionScale === 1`, else a memoised `LowResFlareEffect(flare, scale)`, disposed on change.
  - `sunVisibleFraction` clamps both `acos` arguments to [-1, 1] and the result to [0, 1].
  - The streak effect's `useMemo` returns null unless `activePasses(level, effects)` includes `'streaks'`.
  - `useDevicePixelRatio(): number`: the current `window.devicePixelRatio`, updated when `matchMedia('(resolution: <dpr>dppx)')` fires `change` (re-armed for the new ratio). `SceneRoot` passes it to `canvasDpr`.

- [ ] **Step 1: Write the failing tests.**
  - `eclipse.test.ts`: `sunVisibleFraction(1, 1e-8, 1 + 1e-8 - 1e-17)` and `sunVisibleFraction(1, 1, 2 - 1e-15)` are finite and in [0, 1]; a sweep of `d` from `|ro - rs|` to `rs + ro` in 1,000 steps for `(rs, ro)` = (1, 0.5) and (1, 2) gives no NaN.
  - `lowResFlare.test.ts` (Review Focus 2; a fake renderer that records `setRenderTarget` and `render` calls): `setSize(1600, 900)` at scale 0.25 gives a 400x225 target; with the source's opacity 0.4, `update` renders once into the target; at 1 it does not render (after the first clear); the material's `uniforms.lensPosition` is the same object as `source.uniforms.get('lensPosition')`; the effect's fragment contains `texture2D(flareMap, uv)`.
  - `quality.test.ts` "match the spec table": `PRESETS.high.flareResolutionScale` 1; `PRESETS.medium.flareResolutionScale` is 0.25 or 0.5 (the value chosen in Step 4); no `flareGhosts` key.
  - `useDevicePixelRatio.test.ts`: with a fake `matchMedia`, the hook returns 1, then 2 after the fake fires `change` with `devicePixelRatio` set to 2, and it listens on the `(resolution: 2dppx)` query after that.
  - `e2e/quality.spec.ts` "Medium assembles exactly the passes data-fx reports": the flare pass's effect is named `LowResFlareEffect`; at High it is `LensFlareEffect`; no `AnamorphicStreakEffect` exists in any pass at Medium (dev hook `__svComposer`).
- [ ] **Step 2: Run them to see them fail.** `npx vitest run src/core/shadows src/render/effects/lowResFlare.test.ts src/render/quality.test.ts src/render/useDevicePixelRatio.test.ts` → FAIL.
- [ ] **Step 3: Implement** the interfaces, Medium at 0.5 first.
- [ ] **Step 4: Measure and choose.** `npm run perf -- -g "(frame time|gpu per pass at medium in) (sun|overview)|Auto settles in (sun|overview)"` at 0.5, then at 0.25. Keep the larger scale that meets S2 and S3. Record GPU median, the flare pass, frame median and the Auto result for each. If 0.25 misses S2, keep 0.25 and write spec §10 with the numbers (H1's T3, 30 ms, is then the bar).
- [ ] **Step 5: The look.** Extend `e2e-perf/look.spec.ts` with `sun-medium` and `overview-medium` (`quality=medium&fx=1`), run `npx playwright test -c playwright.perf.config.ts e2e-perf/look.spec.ts`, and compare each with a shot taken at Medium before Task 8 (take it with `git stash` of the flare change, or from Step 3's first run). The glare, halo and ghosts are in the same place and of similar strength; soft edges are fine. Fix and re-shoot until they read as the same flare. Copy both pairs to `Assets/h2/`.
- [ ] **Step 6: The guards.** `npx playwright test e2e/quality.spec.ts e2e/golden.spec.ts -g "quality|golden 3|6d-solar|god rays|atmosphere" --workers=3` → all pass (High unchanged; the night-patch mean under 77.5, record it). `npm test`, `npm run typecheck` → clean.
- [ ] **Step 7: Commit** `perf(render): the flare at a lower resolution at Medium; clamp the Sun fraction; follow the pixel ratio`.

### Task 9: The Fields leave flake, and test hygiene
Spec §5.9. Rows 41, 70 to 72, 175, 187, 248, 250, 295. Program item 8.

**Files:**
- Create: `e2e/consoleErrors.ts`
- Modify: `e2e/fields.spec.ts`, `e2e/explore.spec.ts`, `e2e/golden.spec.ts`, `src/scene/interior/exploreTransition.ts`, `src/scene/interior/exploreTransition.test.ts`, `src/ui/imagery.test.ts`, `src/render/autoQuality.ts`, `src/render/autoQuality.test.ts`

**Interfaces:**
- Produces:
  - `MAX_STEP_SECONDS = 0.1` in `exploreTransition.ts`; `stepTransition` uses `Math.min(dt, MAX_STEP_SECONDS)` for both rates (only if Step 1 confirms the cause).
  - `collectConsoleErrors(page: Page): { errors: string[] }` in `e2e/consoleErrors.ts` (the listener now copied in `golden.spec.ts:277-281`), used there and in `fields.spec.ts`.
  - `autoQuality.ts`: `longWithinWindowMs` is renamed `longRunTotalMs` (config, comment and every use).

- [ ] **Step 1: Diagnose.** In the test "a leave while Fields opens …" (`fields.spec.ts:175`), add to each sample the animation-frame time gap since the last sample. Run `npx playwright test e2e/fields.spec.ts -g "leave while Fields opens" --workers=3 --repeat-each=20` and keep the failing runs' samples. The cause is confirmed if a failing run shows the frame after the Esc with a gap of 1.2 s or more (the whole open time) and the progress at 0 on the next sample. Record the samples in the Execution record. If the cause is something else, record it, fix that instead, and say so in spec §10.
- [ ] **Step 2: Write the failing tests.**
  - `exploreTransition.test.ts` (Review Focus 4): from a state with `view: 'fields'`, `t: 0.3`, `focus: 1`, a leave (`active: false`) with `dtSeconds` 2 gives `t` = `0.3 - MAX_STEP_SECONDS / OPEN_SECONDS` (to 1e-12) and `focus` = `1 - MAX_STEP_SECONDS / FOCUS_SECONDS`; with `dtSeconds` 0.05 it moves by `0.05 / OPEN_SECONDS`; reduced motion still cuts at once.
  - `imagery.test.ts`: Mars' `illustrativeNotes` do not contain `'Cloud drift is illustrative.'`; `radarShown` is true for Venus with a radar layer and `venusRadar` true, false with `venusRadar` false, false for Mars with `true`.
  - `autoQuality.test.ts`: a trace of 16.7 ms frames that turns to 40 ms frames at 3.5 s steps down to `medium` before 5.5 s (the median rule after the warm-up); a run of four 300 ms frames that starts at 2.9 s and ends at 4.1 s (across the cooldown's end) drops to `low` once, at its third consecutive long frame. Read the rule's constants and adjust the times so each test hits the boundary it names.
- [ ] **Step 3: Run them to see them fail.** `npx vitest run src/scene/interior/exploreTransition.test.ts src/ui/imagery.test.ts src/render/autoQuality.test.ts` → the transition and imagery tests FAIL (the Auto tests pin today's rule and may pass at once).
- [ ] **Step 4: Implement** the cap, the shared console helper (drop the always-true `aurora` branch in `golden.spec.ts:266-298`), the remove of the diagnostic gap field from the test if it is not needed, and the rename.
- [ ] **Step 5: Run them to see them pass.** Same command → PASS. `npm test`, `npm run typecheck` → clean.
- [ ] **Step 6: The flake is gone.** `npx playwright test e2e/fields.spec.ts -g "leave while Fields opens" --workers=3 --repeat-each=20` → 20 of 20 (S5). `npx playwright test e2e/explore.spec.ts -g "leave|mid-transition" --workers=3 --repeat-each=10` → all pass.
- [ ] **Step 7: The focused set, in one run.** `npx playwright test e2e/quality.spec.ts e2e/golden.spec.ts e2e/layout.spec.ts e2e/explore.spec.ts e2e/fields.spec.ts e2e/chapters.spec.ts e2e/interface.spec.ts e2e/features.spec.ts --workers=3` → all pass. Record the count and time. Look at every golden against its copy in `Assets/`: only the `10*` chapter framing (Task 5) differs.
- [ ] **Step 8: The final measurement.** `npm run perf` (all of it, about 25 min) → passes. Record per view and preset the frame and GPU medians, Auto per view, and S1 to S4 each met or not met with its number.
- [ ] **Step 9: Commit** `fix(explore): cap the transition step; tidy the e2e helpers and Auto tests`.

### Task 10: Docs and the vault
Spec §2 and §4. Row 73.

**Files:**
- Modify: `docs/SETUP.md` (if Tasks 6 to 8 left anything), `README.md` only if a control changed (none expected)
- Vault: `Plans/2026-10-05-m2a1-carry-over.md` (rewritten), `Architecture/render.md` (the garbled sentence at line 150; the quality table's flare row; pacing; the probe; the new numbers), `Architecture/camera.md` and `Architecture/ui.md` (the chapter-bar room, the focus rules), [[Changelog]], [[Home]], [[Start here]] §5 (the GPU line) and §6, [[Code quality and requirements]] (the "Next" line), a new session note `Sessions/2026-11-28-session-h2-carry-over.md`, [[2026-11-27-next-ten-steps]] (the Step 2 row of its Execution record) and its per-step log in [[2026-11-27-session-ten-steps]]

- [ ] **Step 1: Rewrite the carry-over note** as the triage table of spec §4.2, with the rows that changed while building updated (a "fix now" now fixed reads "done (H2 Task n, `<commit>`)"; a re-labelled one carries its new label and the §10 reason). Keep the groups by source as table sections; keep a short "Open for later" summary at the top: the M2c list and the M3 list, one line each. Every row keeps a label.
- [ ] **Step 2: Check the counts.** Count the labels in the rewritten note (a short script over the table) and in spec §4.1; they match, with "done" grown by the fixed items. Write the final counts in spec §4.1 and §10.
- [ ] **Step 3: Write the other notes** in plain, short sentences: what was fixed, the numbers before and after (S1 to S6), and what moved to M2c and M3.
- [ ] **Step 4: Check the vault links.** Every `[[...]]` added resolves to a note (grep each name in `Space_visualizer/`).
- [ ] **Step 5: Final checks.** `npm test`, `npm run typecheck` → clean. Record the totals.
- [ ] **Step 6: Commit** `docs(vault): H2 carry-over triage and fixes`.

---

## Execution record
