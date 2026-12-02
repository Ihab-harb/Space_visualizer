---
title: H2 Carry-over triage and fixes — Implementation Plan
date: 2026-11-28
status: implemented and reviewed locally; S4 High GPU tolerance missed
milestone: H2 (program Step 2)
tags: [plan, hardening, carry-over, accessibility, render]
---

# H2 Carry-over Triage and Fixes Implementation Plan

Back to [[Home]] · Spec: [[2026-11-28-h2-carry-over-design]] · Program: [[2026-11-27-next-ten-steps]] (Step 2) · Follows [[2026-11-27-h1-performance]] · Open items: [[2026-10-05-m2a1-carry-over]] · Handbook: [[Rules]], [[Methodology]]

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** every carry-over item has one label, and the 69 "fix now" items are fixed: pipeline hardening, chapter and interface accessibility, the camera's room for the chapter bar, the timer-off pacing, a cheaper Sun at Medium, the probe refinements and the Fields flake.

**Architecture:** thirteen tasks. Tasks 1 to 6 are small, independent fixes with unit tests (the fetch layer, the parser and build checks, chapters, the interface, the camera, the chapter bar's room). Task 7 refines the measuring first, so Tasks 8 (a fence cap on frames in flight when the GPU timer is missing) and 10 (the flare at a lower resolution at Medium) are measured the same way; Task 9 is render hygiene. Task 11 diagnoses and fixes the transition flake and tidies the tests. Task 12 runs the focused end-to-end set and the full perf run. Task 13 rewrites the carry-over note as the triage table and updates the vault.

**Tech Stack:** the existing stack (TypeScript strict, React 19, React Three Fiber, three 0.186, postprocessing 6.39.5, `@react-three/postprocessing` 3.1.3, Zustand, Zod 4, Vitest with globals off, Playwright on SwiftShader, `npm run perf` on the real GPU). No new dependencies.

**Spec:** `Space_visualizer/Specs/2026-11-28-h2-carry-over-design.md`. Executors read both. The triage table is spec §4.2 (row numbers below are its `#` column, and its Task column uses this plan's numbers); the baseline is spec §3; the targets S1 to S6 are spec §6.

**Branch:** `h2-carry-over`, created in place from `h1-performance` (program Ruling P3: not pushed, no PR).

## Global Constraints
- Every rule in [[Rules]] holds. Official sources only. **No cited value changes,** no new data, no new source, no new dependency.
- **High's look does not change.** The goldens are taken at High; the flare change (Task 10) is Medium only. Every golden guard in `e2e/golden.spec.ts` passes at its current threshold (S6).
- **No view settles lower than after H1** (S4). Medium after H1 (GPU median, ms): `earth` 14.0, `explore-surface` 12.8, `explore-exploded` 14.9, `explore-section` 13.3, `explore-fields` 10.6, `chapters` 12.9, `overview` 36.1, `sun` 38.0. Auto after H1: Medium in six views, Low in `overview` and `sun`. Tasks 7, 8 and 10 each run the Auto perf tests.
- Targets: **S1** timer off, High and Medium: no frame over 250 ms in the 6 s window of each of the four Explore views (`explore-surface`, `explore-exploded`, `explore-section`, `explore-fields`) and `chapters`. **S2** Medium in `sun` and `overview`: GPU median at most 16 ms (composer-only frame query), frame median 16.7 ms. **S3** Auto settles at Medium in `overview` and `sun` (at most the one designed probe). **S5** `fields.spec.ts` "a leave while Fields opens …" passes 20 of 20 under `--workers=3 --repeat-each=20`.
- **Tests first.** Every "fix now" row gets a test. A test that guards a fix is run and seen to fail first. A test that only adds missing cover (a **pin**) may pass at once; each task marks its pins.
- `npm test` and `npm run typecheck` from PowerShell (if `node --version` is not 24, put `C:\Program Files\nodejs` first on PATH). Never two Playwright runs at once (the perf run included); `--workers=3` for the big sets. Never stop processes by name; stop only a process you started, by its id. `npm run perf` runs on this machine only.
- Dev-only hooks (`window.__sv*`) stay under `import.meta.env.DEV` and are typed in `src/types/sv-debug.d.ts`. No test-only switch goes into `src/` for the timer-off case: tests make it with an init script.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Stage files by name (other drafters may have new files in the checkout). Plain, short sentences in docs and user-facing text.

## Review Focus
1. **A browser without `EXT_disjoint_timer_query_webgl2`, at High, in Explore.** Expected: no multi-second frames; the scene keeps showing its last image while the GPU catches up; with the timer present, nothing changes; the composer learns the timer state whichever component's effect runs first. Pinned in Task 8 (`framePacing.test.ts`: `pacingWanted('unknown')` and `pacingWanted('present')` are false, `pacingWanted('missing')` true; a frame is skipped while more than `maxInFlight` fences are unsignalled; `clientWaitSync` is never called; `timerAvailability.test.ts`: a subscriber set up before the value changes is called once with `'missing'`) and the perf test `frame time explore-exploded at high, timer off` (`over250` 0).
2. **The Sun comes into view at Medium, or the window is resized, with the low-resolution flare.** Expected: the flare shows on the first frame its opacity drops below 1, at the new size after a resize, with no shader recompile. Pinned in Task 10 (`lowResFlare.test.ts`: `update` renders the target at opacity 0.4 and skips it at 1; `setSize(1600, 900)` gives a 400x225 target at scale 0.25; the effect's `blendMode.blendFunction` and `getFragmentShader()` are the same before and after the opacity moves from 1 to 0.4 and back).
3. **The user leaves Fields for Surface during the side-on turn, or switches tabs quickly.** Expected: the camera stops turning when Fields is left; the user's view stays. Pinned in Task 5 (`explore.test.ts`: `fieldsTurnKept('whole', -1)` false, `fieldsTurnKept('fields', -1)` true, a feature turn (seq ≥ 0) untouched).
4. **A long frame (a shader compile, a slow GPU) during an Explore transition.** Expected: the transition slows down; it never jumps to its end in one frame, so a leave mid-opening still reverses from where it was. Pinned in Task 11 (`exploreTransition.test.ts`: `stepTransition` with `dtSeconds` 2 moves `t` by exactly `MAX_STEP_SECONDS / OPEN_SECONDS` and `focus` by `MAX_STEP_SECONDS / FOCUS_SECONDS`).
5. **On a phone, the user pauses or plays chapters while a card is involved.** Expected: focus never falls to the page body; it goes to the card on a pause and to the bar's Play button on play. Pinned in Task 3 (`ExploreOverlay.test.tsx`: narrow, Mars Surface with a feature selected, playing, Pause focused; after the pause `document.activeElement` is the card's close button; after play it is the bar's Play button).

---

## File Structure
| File | Responsibility |
|---|---|
| `pipeline/lib/fetchCached.ts`, `pipeline/textures/fetchBinary.ts`, `pipeline/textures/verifySources.ts` | A cache copy only from the same URL; binary fetch hardening; HEAD check |
| `pipeline/textures/derive.ts`, `pipeline/sources/nssdcPlanetSheet.ts`, `pipeline/sources/quotedReference.ts`, `pipeline/build/buildDetails.ts`, `pipeline/run.ts` | Parser and check hardening; stale details files |
| `src/ui/hotkeys.ts`, `src/ui/chapters/chapterModel.ts`, `src/ui/explore/ExploreOverlay.tsx`, `src/styles/explore.css`, `src/state/chapterStore.ts` | Chapter keys, captions, focus, progress line, store guards |
| `src/ui/ControlPanel.tsx`, `src/ui/Header.tsx`, `src/ui/FactsDrawer.tsx`, `src/ui/format.ts`, `src/ui/imagery.ts`, `src/styles/app.css`, `src/state/detailsStore.ts`, `src/state/reducedMotion.ts` | Interface accessibility and text; details store; reduced-motion helper |
| `src/camera/explore.ts`, `src/camera/tour.ts`, `src/camera/CameraSystem.tsx` | Camera fixes |
| `src/state/exploreStore.ts`, `src/ui/chapters/ChapterBar.tsx`, `src/camera/explore.ts`, `src/camera/CameraSystem.tsx` | The chapter bar's room |
| `src/render/frameCost.ts`, `src/render/frameStats.ts`, `src/render/FrameCostProbe.tsx`, `e2e-perf/*`, `e2e/quality.spec.ts` | Measurement refinements |
| `src/render/timerAvailability.ts` (new), `src/render/framePacing.ts` (new), `src/render/FrameCostProbe.tsx`, `src/render/EffectsStack.tsx`, `e2e-perf/perfViews.ts` | Who knows the timer is missing; the fence cap; the timer-off perf tests |
| `src/core/shadows/eclipse.ts`, `src/render/EffectsStack.tsx`, `src/render/useDevicePixelRatio.ts` (new), `src/scene/SceneRoot.tsx` | Render hygiene |
| `src/render/effects/lowResFlare.ts` (new), `src/render/quality.ts`, `src/render/EffectsStack.tsx`, `e2e-perf/look.spec.ts` | The flare at a lower resolution at Medium |
| `src/scene/interior/exploreTransition.ts`, `e2e/fields.spec.ts`, `e2e/consoleErrors.ts` (new), `e2e/golden.spec.ts`, `src/render/autoQuality.ts` | The flake and test hygiene |
| Vault notes, `docs/SETUP.md` | Docs, the triage table, history |

---

### Task 1: The fetch layer
Spec §5.1. Rows 15 to 20, 151.

**Files:**
- Modify: `pipeline/lib/fetchCached.ts`, `pipeline/lib/fetchCached.test.ts`, `pipeline/textures/fetchBinary.ts`, `pipeline/textures/fetchBinary.test.ts`, `pipeline/textures/verifySources.ts`
- Create: `pipeline/textures/verifySources.test.ts`

**Interfaces:**
- Produces:
  - `cacheMatches(meta: { url?: string }, url: string): boolean` exported from `fetchCached.ts` (true only when `meta.url === url`). `fetchCached` and `fetchBinaryCached` use it. Offline, and in the fallback after a failed fetch, a mismatch throws `Cached copy of ${url} at ${file} was fetched from ${meta.url}; fetch it again online`. Online, a fetch happens as today and rewrites the meta.
  - `fetchBinaryCached`: `mkdir(path.dirname(file), { recursive: true })`; the Content-Length check runs only when `content-encoding` is absent or `identity`; on a non-OK status it calls `await res.body?.cancel()` before throwing `HTTP ${status} for ${url}`; a cache hit also needs `cacheMatches`.
  - `checkHead(product: { approxBytes: number }, res: { ok: boolean; status: number; headers: { get(n: string): string | null } }): { ok: boolean; note: string }` in `verifySources.ts`: not ok on a non-OK status, or when a Content-Length is given and differs from `approxBytes` by more than 25 % (exactly 25 % is ok). Each HEAD has `signal: AbortSignal.timeout(30_000)`. The script body moves under `if (import.meta.url === pathToFileURL(process.argv[1]!).href)` so the test can import `checkHead`.

- [x] **Step 1: Write the tests.**
  - `fetchCached.test.ts`: a cache whose meta has `url: 'https://a.example/x'`, asked offline for `'https://a.example/y'`, rejects with a message containing both URLs. Online with a fake fetch that rejects, the same cache is not used: it rejects with the both-URLs message (the fallback case). With a matching URL both still return the cache, as today. `cacheMatches({}, 'u')` is false.
  - `fetchBinary.test.ts`: the offline mismatch and the cache-hit mismatch (online, a different URL fetches once); a cache name `sub/dir/x.bin` is written; a fake 200 with `content-encoding: gzip`, `content-length: 10` and a 20-byte body succeeds; a fake 404 rejects with `HTTP 404 for …` and its body's `cancel` was called once.
  - `verifySources.test.ts`: `checkHead({ approxBytes: 1000 }, …)`: 200 with length 1,100 ok; 1,250 ok; 1,300 not ok; status 404 not ok; no length ok.
- [x] **Step 2: Run them to see them fail.** `npx vitest run pipeline/lib pipeline/textures/fetchBinary.test.ts pipeline/textures/verifySources.test.ts` → FAIL (every case above guards a fix; none is a pin).
- [x] **Step 3: Implement** the interfaces.
- [x] **Step 4: Run them to see them pass.** Same command → PASS. `npm test` and `npm run typecheck` → clean.
- [x] **Step 5: The offline build.** `npm run data:offline` → clean, 222 sources, no file in `public/data` changed (`git status --short public/data` empty). If the URL check rejects a cached file, that cache is stale: record the file and both URLs in the Execution record and ask the controller (a refetch needs the network).
- [x] **Step 6: Commit** `fix(pipeline): use a cached copy only when it came from the same URL; binary fetch hardening`.

### Task 2: Parser and build checks
Spec §5.2. Rows 25, 28, 29, 110, 114, 127, 132, 134, 136, 194, 199.

**Files:**
- Modify: `pipeline/textures/derive.ts`, `pipeline/textures/derive.test.ts`, `pipeline/textures/build.test.ts`, `pipeline/sources/nssdcPlanetSheet.ts`, `pipeline/sources/nssdcPlanetSheet.test.ts`, `pipeline/sources/quotedReference.ts`, `pipeline/sources/quotedReference.test.ts`, `pipeline/build/buildDetails.ts`, `pipeline/build/buildDetails.test.ts`, `pipeline/run.ts`, `pipeline/build/generatedData.test.ts`, `pipeline/sources/landmarks.test.ts`, `pipeline/reference/README.md`

**Interfaces:**
- Produces:
  - `calibrateMask` throws `calibrateMask needs at least one land and one water point` on an empty list.
  - `parseMagnetosphere`: for each optional line (`Dipole tilt to rotational axis`, `Longitude of tilt`, `Dipole offset`, `Surface (1 R…) field strength`, `Geocentric Dipole`), when the label is in the block but the value pattern does not match, it throws `Magnetosphere line not understood: "<the line>"`.
  - `verifyInteriors` adds the error `<body>/<layer>: <key> min <a> is over max <b>` for any range with min over max.
  - `buildDetails` logs `WARN <body>: mean radius not parsed from the sheet (<message>); using the catalogue radius` through its existing log function before the fallback.
  - `pruneDetailsFiles(dir: string, keep: ReadonlySet<string>): Promise<string[]>` exported from `pipeline/run.ts`'s helpers (or a small `pipeline/build/pruneDetails.ts`): removes every `<id>.json` in `dir` whose id is not in `keep`, returns the removed ids; `run.ts` calls it after writing and logs each removal.

- [x] **Step 1: Write the tests.** Pins (may pass at once) are marked.
  - `derive.test.ts`: `calibrateMask` with `land: []` throws (guards a fix); `rollColumns(data, 4, 1, 1, 0)` equals the input (pin).
  - `build.test.ts`: `committedBytes` of a temp dir with a 3-byte and a 5-byte file is 8 (pin).
  - `generatedData.test.ts`: `bodies.json` has no body with id `sky` (pin).
  - `nssdcPlanetSheet.test.ts`: the Uranus fixture (`pipeline/fixtures/planets/uranusfact.html`) gives `tiltDeg.value` 58.6, `tiltLongitudeDeg.value` 53.6, `offsetRadii.value` 0.352 (pin); a sheet text where the line reads `Dipole tilt to rotational axis: about sixty degrees` throws `Magnetosphere line not understood` (guards a fix).
  - `quotedReference.test.ts`: a layer with a range `{ min: 100, max: 50 }` gives one error naming min and max (guards a fix).
  - `buildDetails.test.ts`: a sheet whose mean-radius line is unreadable logs one `WARN` containing `mean radius not parsed` and still builds (guards a fix).
  - A test for `pruneDetailsFiles`: a temp dir with `mars.json`, `pluto.json` and `keep = {'mars'}` removes `pluto.json` and returns `['pluto']` (guards a fix).
- [x] **Step 2: Run them to see them fail.** `npx vitest run pipeline` → the four "guards a fix" tests FAIL; the pins pass.
- [x] **Step 3: Implement** the interfaces. Fix the README: the example error at line 117 names a date that is not in its quote; remove the blank line in the Files list; correct the stale sentence named in row 194. Move the import at `landmarks.test.ts:10` to the top.
- [x] **Step 4: Run them to see them pass.** `npx vitest run pipeline` → PASS. `npm test` and `npm run typecheck` → clean.
- [x] **Step 5: The offline build.** `npm run data:offline` → clean, 222 sources, `git status --short public/data` empty (no file pruned, none changed).
- [x] **Step 6: Commit** `fix(pipeline): unreadable dipole lines, reversed ranges and stale details files fail loudly`.

### Task 3: Chapters: keys, focus, progress line, captions and the store
Spec §5.3. Rows 104, 240, 254, 257, 262, 269 to 272. Program item 2.

**Files:**
- Modify: `src/ui/hotkeys.ts`, `src/ui/hotkeys.test.ts`, `src/ui/chapters/chapterModel.ts`, `src/ui/chapters/chapterModel.test.ts`, `src/ui/explore/ExploreOverlay.tsx`, `src/ui/explore/ExploreOverlay.test.tsx`, `src/styles/explore.css`, `src/state/chapterStore.ts`, `src/state/chapterStore.test.ts`, `src/state/exploreStore.test.ts`, `e2e/chapters.spec.ts`

**Interfaces:**
- Produces:
  - `hotkeys.ts`: `onChapterControl` also holds for `e.key === 'Tab'` (Shift+Tab is the same key with `shiftKey`).
  - `closeSentence(parts: CaptionPart[]): CaptionPart[]` exported from `chapterModel.ts`: trims trailing white space from the last text part (dropping it if it becomes empty) and turns a text part `'. '` that follows a part whose text ends in `.` into `' '`. Every beat's caption goes through it in `buildChapters`.
  - `explore.css`: the reduced-motion rule becomes `.chapter-bar__progress { animation-timing-function: steps(4, end) !important; }` (no duration override).
  - `ExploreOverlay`: two refs, `barWasHidden` and `cardWasShown`, hold the previous `barHidden` and `cardShown` (as `wasOpen` and `missionsWasOpen` do near line 318). An effect on `[barHidden, cardShown]` runs only when `document.activeElement` is null or `body`: if `barHidden` went from true to false it focuses `.chapter-bar .chapter-bar__play`; if `cardShown` went from false to true it focuses the card's close button (`.explore-card button[aria-label^="Close"]`); otherwise the checked tab, as the existing effect does. Then both refs update.
  - `chapterStore`: `goTo` and `finish` return `{}` when `bodyId` is null.

- [x] **Step 1: Convert** `src/ui/hotkeys.test.ts` to UTF-8: the byte `0xA7` at offset 947 becomes `§` (`0xC2 0xA7`); move every import above the first `describe`. `npx vitest run src/ui/hotkeys.test.ts` → PASS (no behaviour change). PowerShell check: the file has exactly two bytes ≥ 0x80 and they are `C2 A7`.
- [x] **Step 2: Write the tests.** Pins are marked.
  - `hotkeys.test.ts`: chapters playing; a `keydown` `Tab` whose target is a button inside `<section data-chapter-control>` leaves `playing` true; `Tab` with `shiftKey` there too; `Tab` on `document.body` pauses (guards M6). C while a Tour runs: afterwards `useTourStore.getState().active` is false and the chapters have started (pin). A `keydown` `c` whose target is an `<input>` leaves `playing` and `bodyId` unchanged (pin). Esc with the missions panel open is already covered (`hotkeys.test.ts:251`); no new test.
  - `chapterModel.test.ts`: in "the caption rule over every committed details file", for every beat the last part's text does not match `/\s$/` and `captionText(beat.caption)` does not contain `'. .'` (guards M11). `closeSentence([{ kind: 'text', text: 'St.' }, { kind: 'text', text: '. ' }, { kind: 'quote', text: 'x', sourceId: 's' }])[1]` is `{ kind: 'text', text: ' ' }` (parts written literally; the model's `text` and `quote` helpers are private).
  - `ExploreOverlay.test.tsx` (Review Focus 5, guards M5): `matchMedia` mocked narrow; Mars Explore, Surface, `selectFeature('olympus-mons')`, chapters playing; focus the bar's Pause button; `pause()` → `document.activeElement` is the feature card's close button; `play()` → it is `.chapter-bar__play`.
  - `chapterStore.test.ts`: with no session, `goTo({ chapterId: 'fields', beatIndex: 0 })` leaves `pos` null and `applySeq` unchanged; `finish()` leaves `finished` false (guards a fix). `exploreStore.test.ts`: `showMissions(true)`, `leave()`, `enter('mars')` gives `missionsOpen` false (pin).
  - `e2e/chapters.spec.ts`: with `reducedMotion: 'reduce'`, while a beat plays, `getComputedStyle(.chapter-bar__progress).animationTimingFunction` is `steps(4, end)` and its `animationDuration` is not `0.001s` (guards M9).
- [x] **Step 3: Run them to see them fail.** `npx vitest run src/ui/hotkeys.test.ts src/ui/chapters/chapterModel.test.ts src/ui/explore/ExploreOverlay.test.tsx src/state/chapterStore.test.ts src/state/exploreStore.test.ts` → the guards FAIL; the pins pass.
- [x] **Step 4: Implement** the interfaces.
- [x] **Step 5: Run them to see them pass.** Same command → PASS. `npm test`, `npm run typecheck` → clean. `npx playwright test e2e/chapters.spec.ts --workers=3` → all pass.
- [x] **Step 6: Commit** `fix(chapters): Tab on the bar, focus on a swap, a stepped line, clean captions, store guards`.

### Task 4: Interface accessibility, text and the details store
Spec §5.4. Rows 11, 75, 78, 80 to 82, 98, 99, 138 to 140, 296, 298. Program item 2 (Exhibit).

**Files:**
- Modify: `src/ui/ControlPanel.tsx`, `src/ui/ControlPanel.test.tsx`, `src/ui/Header.tsx`, `src/ui/Header.test.tsx`, `src/ui/FactsDrawer.tsx`, `src/ui/FactsDrawer.test.tsx`, `src/ui/explore/MissionTimeline.tsx`, `src/ui/format.ts`, `src/ui/format.test.ts`, `src/ui/imagery.ts`, `src/ui/imagery.test.ts`, `src/styles/app.css`, `src/state/detailsStore.ts`, `src/state/detailsStore.test.ts`, `src/state/reducedMotion.ts`, `src/state/reducedMotion.test.ts`, `e2e/layout.spec.ts`

**Interfaces:**
- Produces:
  - Exhibit: `<button type="button" aria-disabled="true" aria-describedby="exhibit-note">Exhibit</button>` with no click handler, plus `<span id="exhibit-note" className="visually-hidden">Exhibit mode arrives in M2c.</span>`; the `title` stays. CSS gives `[aria-disabled="true"]` the disabled look.
  - Facts: `<button … aria-keyshortcuts="F">Facts &amp; sources <kbd>(F)</kbd></button>`.
  - Drawer: on open, unless a `focusSource` is set, focus moves to the drawer's `<h2 tabIndex={-1}>`; the element focused before opening is kept and refocused on close (if still in the page). The highlight `setTimeout` id is cleared in the effect's cleanup.
  - `app.css`: `.header__narrative-toggle { min-height: 24px; min-width: 24px; }`; in the phone query `.bottom-bar__footer { font-size: 12px; }` and `.sky-credit { font-size: 12px; }`.
  - `formatLightTimeShort(seconds)`: rounds to the shown precision before choosing the unit: `59.94` → `'59.9 s'`, `59.96` → `'1.0 min'`, `597.6` (9.96 min) → `'10 min'`, `7176` (119.6 min) → `'2.0 h'`. `formatDuration(hours)`: `1` and `1.04` → `'1 hour'`, `2` → `'2 hours'`, `47.96` → `'2 days'`.
  - `illustrativeNotes`: for `render.shader === 'earth'` with `imagery.night`, adds `'Night-light tint is illustrative.'`.
  - `detailsStore`: `DETAILS_TIMEOUT_MS = 20_000`. `fetchDetails` makes its own `AbortController`, starts `setTimeout(() => controller.abort(), DETAILS_TIMEOUT_MS)`, passes `controller.signal` to `fetch` and clears the timer in `finally`. In `catch`, `controller.signal.aborted` gives `Loading details for ${bodyId} timed out.`; a `SyntaxError` from `res.json()` gives `Details for ${bodyId} are not valid JSON.`; any other error `Could not load details for ${bodyId}: ${message}`.
  - `reducedMotion.ts`: uses `addEventListener('change', …)` or, when missing, `addListener(…)`; keeps the query and listener so `resetReducedMotionForTests()` removes them. `FactsDrawer` and `MissionTimeline` call `prefersReducedMotion()` for their scroll behaviour.

- [x] **Step 1: Write the tests.** Pins are marked.
  - `ControlPanel.test.tsx`: the Exhibit button is not `disabled`, has `aria-disabled="true"`, its accessible description is `Exhibit mode arrives in M2c.`, and a click leaves Realistic pressed.
  - `Header.test.tsx`: the Facts button has `aria-keyshortcuts="F"` and its text contains `(F)`.
  - `FactsDrawer.test.tsx`: open the drawer from a focused button → the heading is focused; close it → that button is focused again; unmount while a highlight is pending (fake timers) → `vi.getTimerCount()` is 0.
  - `format.test.ts`: the values above.
  - `imagery.test.ts`: Earth's notes contain `'Night-light tint is illustrative.'`; Mars' do not.
  - `detailsStore.test.ts` (fake timers): a fake fetch that rejects when its `signal` aborts, after `vi.advanceTimersByTime(20_000)`, gives `{ status: 'error', message: 'Loading details for mars timed out.' }`; a 200 whose `json()` throws `new SyntaxError('x')` gives the JSON message; a fetch rejecting `new TypeError('Failed to fetch')` gives `Could not load details for mars: Failed to fetch`; HTTP 500 gives the HTTP message (pin); `retry` while `loading` does not fetch again (pin); `retry` from `missing` fetches once (pin).
  - `reducedMotion.test.ts`: a fake `MediaQueryList` with only `addListener` flips the value on its listener; after `resetReducedMotionForTests()` the fake's listener was removed (`removeEventListener` or `removeListener` called once).
  - `e2e/layout.spec.ts` at 390x844: the "Show more" button's box is at least 24 by 24 px, and `.bottom-bar__footer` computes `font-size: 12px`; the existing overlap checks still pass.
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/ui/ControlPanel.test.tsx src/ui/Header.test.tsx src/ui/FactsDrawer.test.tsx src/ui/format.test.ts src/ui/imagery.test.ts src/state/detailsStore.test.ts src/state/reducedMotion.test.ts` → the guards FAIL; the pins pass.
- [x] **Step 3: Implement** the interfaces.
- [x] **Step 4: Run them to see them pass.** Same command → PASS. `npm test`, `npm run typecheck` → clean. `npx playwright test e2e/layout.spec.ts e2e/interface.spec.ts --workers=3` → all pass. Look at the 390x844 layout screenshots: the footer still fits on its line.
- [x] **Step 5: Commit** `fix(ui): Exhibit reachable as a disabled control, drawer focus, (F), rounding, small-screen sizes, details timeouts`.

### Task 5: Camera fixes
Spec §5.5. Rows 91, 94, 96, 251, 264. Program item 2 (the Fields turn).

**Files:**
- Modify: `src/camera/explore.ts`, `src/camera/explore.test.ts`, `src/camera/tour.ts`, `src/camera/tour.test.ts`, `src/camera/CameraSystem.tsx`

**Interfaces:**
- Produces:
  - `fieldsTurnKept(view: ExploreView, turnSeq: number): boolean` in `explore.ts`: false when `turnSeq === -1` (the Fields turn) and `view !== 'fields'`; true otherwise. `CameraSystem` sets `r.explore.turn = null` when it is false.
  - `chapterDriftRad`: a non-finite `deltaS` gives 0.
  - `tourDwellOffsetRad(phase: { phase: 'flight' | 'dwell'; t: number }, reducedMotion: boolean): number` in `tour.ts`: 0 under reduced motion or in flight; `phase.t * TOUR.dwellS * TOUR.orbitRadPerS` otherwise.
  - `tourExitStopIndex(index: number, phase: { phase: 'flight' | 'dwell'; t: number } | null): number`: in flight with `t < 0.5` and `index > 0`, `index - 1`; otherwise `index` (at least 0). `CameraSystem` keeps the last phase on `r.tour` and uses both.

- [x] **Step 1: Write the failing tests.**
  - `explore.test.ts` (Review Focus 3): `fieldsTurnKept('whole', -1)` false; `fieldsTurnKept('exploded', -1)` false; `fieldsTurnKept('fields', -1)` true; `fieldsTurnKept('whole', 3)` true. `chapterDriftRad(NaN, on)` and `chapterDriftRad(Infinity, on)` are 0.
  - `tour.test.ts`: `tourDwellOffsetRad({ phase: 'dwell', t: 0.5 }, true)` is 0; with `false` it is `0.5 * TOUR.dwellS * TOUR.orbitRadPerS`; a flight gives 0. `tourExitStopIndex(3, { phase: 'flight', t: 0.2 })` is 2; `t: 0.8` gives 3; `(0, { phase: 'flight', t: 0.2 })` gives 0; a dwell gives the index; `null` gives the index.
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/camera` → FAIL.
- [x] **Step 3: Implement** the interfaces.
- [x] **Step 4: Run them to see them pass.** Same command → PASS. `npm test`, `npm run typecheck` → clean. `npx playwright test e2e/fields.spec.ts e2e/app.spec.ts --workers=3` → all pass.
- [x] **Step 5: Commit** `fix(camera): stop the Fields turn off Fields; a reduced-motion tour that exits on the nearer stop`.

### Task 6: The chapter bar's room
Spec §5.6. Row 266. Program item 4.

**Files:**
- Modify: `src/state/exploreStore.ts`, `src/state/exploreStore.test.ts`, `src/ui/chapters/ChapterBar.tsx`, `src/ui/chapters/ChapterBar.test.tsx`, `src/camera/explore.ts`, `src/camera/explore.test.ts`, `src/camera/CameraSystem.tsx`, `e2e/chapters.spec.ts`

**Interfaces:**
- Produces:
  - `exploreStore`: `chapterInsetBottom: number` (0 in `IDLE`) and `setChapterInsetBottom(frac: number): void` (non-finite → 0; clamped to [0, 0.45]; no set when unchanged).
  - `ChapterBar`: while `active`, its `publish` also calls `setChapterInsetBottom((innerHeight - top) / innerHeight)`; when idle and on unmount it sets 0.
  - `exploreFitScale(halfHeightRadii: number, fovRad: number, aspect: number, insetFrac = 0): number`: as `fieldsFitScale` does, the inset (non-finite → 0, clamped to [0, 0.9)) divides inside the `max`: `Math.max(1, ((halfHeightRadii / EXPLORE_FIT_HALF_HEIGHT) * EXPLORE_CAMERA.frameRadii) / (entry * (1 - inset)))`.
  - `CameraSystem`: the inset target is `Math.max(onFields ? exploreState.insetBottom : 0, chapterStore.bodyId === id ? exploreState.chapterInsetBottom : 0)`; `r.explore.inset` approaches it with `approachInset` (reduced motion cuts to it). Every view applies `fieldsInsetOffset` with `inset * shown.progress` on Fields and `inset` elsewhere, and calls `exploreFitScale(…, inset)` off Fields.
  - A helper in `e2e/chapters.spec.ts`: `litBottomRow(png, column): number`, the lowest row of the canvas element's centre column that ends a run of at least 5 rows with grey `0.2126 R + 0.7152 G + 0.0722 B` over 40 (5 rows skip single stars).

- [x] **Step 1: Write the failing tests.**
  - `exploreStore.test.ts`: `setChapterInsetBottom(0.7)` stores 0.45; `NaN` stores 0; `leave()` resets it to 0.
  - `explore.test.ts` (fov `Math.PI / 4`, aspect `16 / 9`, where the entry distance is `EXPLORE_CAMERA.frameRadii`): `exploreFitScale(1.5, fov, a, 0.25)` equals `(1.5 / 1.05) / 0.75` to 1e-12; `exploreFitScale(0.9, fov, a, 0.25)` equals `(0.9 / 1.05) / 0.75` (about 1.143: the base need is under 1, so this case tells inside from outside the `max`); `exploreFitScale(0.9, fov, a, 0)` is 1, as the three-argument call.
  - `ChapterBar.test.tsx`: with the bar's top mocked at 540 of a 720 px window, an active bar sets `chapterInsetBottom` to 0.25; `stop()` sets 0.
  - `e2e/chapters.spec.ts`, at 1280x720 and at 390x844: `target=mars&chapter=surface`, played, then paused (the beat held with `e2e/holdTimers.ts`); `litBottomRow` of a canvas screenshot is above the bar's top edge (`.chapter-bar` `getBoundingClientRect().top`, in canvas pixels).
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/camera/explore.test.ts src/state/exploreStore.test.ts src/ui/chapters/ChapterBar.test.tsx` → FAIL; `npx playwright test e2e/chapters.spec.ts -g "clear of the bar"` → FAIL.
- [x] **Step 3: Implement** the interfaces.
- [x] **Step 4: Run them to see them pass.** Same commands → PASS. `npm test`, `npm run typecheck` → clean.
- [x] **Step 5: The end-to-end checks.** `npx playwright test e2e/chapters.spec.ts e2e/explore.spec.ts e2e/fields.spec.ts --workers=3` → all pass. `npx playwright test e2e/golden.spec.ts -g "10-|10b|10c|10d|9-|9d" --workers=3` → pass. Look at the four `10*` goldens against `Assets/m2b5/`: the body now sits higher, clear of the bar (intended); the Fields goldens `9*` are unchanged. Copy the new `10*` images to `Assets/h2/` and add one line to spec §10.
- [x] **Step 6: Commit** `fix(camera): leave room for the chapter bar in every Explore view`.

### Task 7: The probe measures the composer only, and the measuring tidied
Spec §5.7. Rows 279, 281, 284, 285, 291, 293, 297. Program item 7.

**Files:**
- Modify: `src/render/FrameCostProbe.tsx`, `src/render/frameCost.ts`, `src/render/frameCost.test.ts`, `src/render/frameStats.ts`, `src/render/frameStats.test.ts`, `src/render/gpuTimer.test.ts`, `src/render/autoQuality.ts` (comment only), `e2e-perf/perf.spec.ts`, `e2e-perf/perfViews.ts`, `e2e/quality.spec.ts`, `docs/SETUP.md`

**Interfaces:**
- Produces:
  - `medianOf(values: ArrayLike<number>): number` in `frameStats.ts` (the element at `n >> 1` of the sorted copy; 0 for none); `frameStats` and the log's per-pass medians use it.
  - `createFrameCostLog(capacity)`: a preallocated ring (typed arrays for `frame`, `gpuMs` with NaN for null, `cpuMs`, `programsAdded`, `texturesAdded`; a head index and a count). `setGpu(frame, ms)` reads the slot at `frame % capacity` and writes only if its stored frame equals `frame`. The `FrameCostLog` interface is unchanged.
  - `FrameCostProbe`: the `frame` query begins in a `useFrame` at priority 0.9 and ends in one at 1.1. The CPU span (-3 to 2) and the per-pass mode stay.
  - `perf.spec.ts`: each `frame time` test calls `__svFrameCost({ reset: true })` before `recordFrameTimes`; the chapters Auto test waits 1,500 ms before C; `VIEW` is `PERF_VIEWS[0].url`; `views`, `perPass` and `autos` are typed `Partial<Record<PerfViewId, …>>`.
  - `quality.spec.ts` leak loop: 12 iterations; Q is pressed every iteration (the mode cycle `auto, high, medium, low` as today); the wanted effects state is `i % 3 !== 0`, and E is pressed only when the current state (read from `data-fx`: `bloom,tonemap` means off) differs. This visits High with effects at i = 1 and 5 and Medium with effects at i = 2 and 10. It asserts `highWithEffectsVisits` 2 and `mediumWithEffectsVisits` 2; `peaks` are taken at both; `programsAfterCycle` is read at i = 3, 7, 11 and each later value is at most the first.

- [x] **Step 1: Write the tests.** Pins are marked.
  - `frameStats.test.ts`: `medianOf([3, 1, 2])` is 2; `medianOf([])` is 0 (guards: the function does not exist).
  - `frameCost.test.ts`: with capacity 4, push frames 0 to 9: `summary().cpu.frames` is 4, `setGpu(5, 7)` is ignored and `setGpu(9, 7)` sets it, `latestGpuMs()` is 7 (pins: today's array behaves the same). Push 10,000 frames into capacity 1,200: `summary().cpu.frames` is 1,200 (pin). A white-box check that guards the ring: `push` does not call `Array.prototype.shift` (spy on it during 2,000 pushes; 0 calls).
  - `gpuTimer.test.ts`: `dispose()` with a query open deletes it (the fake's `deleteQuery` count equals its `createQuery` count); three frames of `begin`, `end`, `nextFrame` with results ready give frames 0, 1, 2 in order; after `manageGpuTimer`'s context is lost and restored, `current` is a new working timer and the old one gets no `begin` (pins: cover only).
- [ ] **Step 2: Run them to see them fail.** `npx vitest run src/render/frameStats.test.ts src/render/frameCost.test.ts src/render/gpuTimer.test.ts` → the `medianOf` and no-`shift` tests FAIL; the pins pass.
- [x] **Step 3: Implement** the interfaces. Add the comment on the shared median scratch in `autoQuality.ts` (row 297).
- [x] **Step 4: Run them to see them pass.** Same command → PASS. `npm test`, `npm run typecheck` → clean. `npx playwright test e2e/quality.spec.ts --workers=3` → all pass (the new leak loop included; record its peaks).
- [x] **Step 5: Measure, with Auto.** `npm run perf -- -g "frame time|gpu per pass at medium|Auto settles"` (PowerShell). Record per view at Medium: the frame-query GPU median and the per-pass sum; expected, the frame query is within 0.5 ms of the pass sum (it read 1.0 to 1.6 ms above, spec §3.1). Record H1's T2 on the new reading for `explore-exploded` and `earth`. Record Auto per view: no view ends lower than after H1 (S4). The Medium `sun` and `overview` numbers here are Task 10's "before".
- [x] **Step 6: Update** `docs/SETUP.md` §5: the frame query spans the composer; the log is reset before each window.
- [x] **Step 7: Commit** `perf(probe): the frame query spans the composer; a ring buffer; the leak loop visits Medium`.

### Task 8: Frames in flight without the GPU timer
Spec §5.8 and §3.2. Row 289. Program item 5. Implementer on Opus (judgement on the measurements).

**Files:**
- Create: `src/render/timerAvailability.ts`, `src/render/timerAvailability.test.ts`, `src/render/framePacing.ts`, `src/render/framePacing.test.ts`
- Modify: `src/render/FrameCostProbe.tsx`, `src/render/EffectsStack.tsx`, `e2e-perf/perfViews.ts`, `e2e-perf/perf.spec.ts`, `docs/SETUP.md`

**Interfaces:**
- Consumes: `manageGpuTimer` (its `current` is null without the extension); the composer ref in `EffectsStack`.
- Produces:
  - `timerAvailability.ts`: `type TimerAvailability = 'unknown' | 'present' | 'missing'`; `getTimerAvailability(): TimerAvailability` (starts `'unknown'`); `setTimerAvailability(v: TimerAvailability): void` (notifies only on a change); `subscribeTimerAvailability(fn: () => void): () => void`. `FrameCostProbe` sets `'present'` or `'missing'` right after `manageGpuTimer` in its effect and again in the restore callback, and `'unknown'` in its cleanup.
  - `framePacing.ts`: `pacingWanted(a: TimerAvailability): boolean` (true only for `'missing'`); `interface FramePacer { shouldRender(): boolean; afterRender(): void; dispose(): void }`; `createFramePacer(gl: WebGL2RenderingContext, opts: { maxInFlight: 1 | 2 }): FramePacer`. `afterRender` pushes `gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)` and calls `gl.flush()`. `shouldRender` deletes every signalled fence from the front (`gl.getSyncParameter(f, gl.SYNC_STATUS) === gl.SIGNALED`), then returns `fences.length <= maxInFlight`. It never calls `clientWaitSync`. `dispose` deletes every fence. `installPacing(composer: { render(dt?: number): void }, pacer: FramePacer): () => void`: wraps `render` so a skipped frame does nothing (the canvas keeps its last image) and a rendered one calls `afterRender`; the returned function restores the original. `PACING = { maxInFlight: 1 | 2 }`, set in Step 4.
  - `EffectsStack`: `const timer = useSyncExternalStore(subscribeTimerAvailability, getTimerAvailability)`; an effect on `[timer, composer]` installs the pacer when `pacingWanted(timer)` and removes it (and disposes the pacer) on change or unmount. A composer rebuild (the `key` on the pass list) re-runs the effect.
  - `perfViews.ts`: `disableGpuTimer(page: Page): Promise<void>`, an `addInitScript` that wraps `HTMLCanvasElement.prototype.getContext` so every `webgl2` context's `getExtension('EXT_disjoint_timer_query_webgl2')` returns null (the method of spec §3.2). No flag in `src/`.
  - Perf tests `frame time <id> at <quality>, timer off` for `explore-surface`, `explore-exploded`, `explore-section`, `explore-fields` and `chapters`, at High and Medium: they call `disableGpuTimer` before `openView`, assert `cost.source === 'cpu'` and `over250 === 0` (S1), and record the frame stats.

- [x] **Step 1: Confirm the cause with the committed test, before any fix.** Add `disableGpuTimer` and the timer-off perf tests only. `npm run perf -- -g "timer off"` → they FAIL at High (spec §3.2 saw 4 frames over 250 ms in `explore-exploded` and `chapters`). Record every view.
- [x] **Step 2: Write the failing unit tests** (a fake WebGL2 context with `fenceSync`, `getSyncParameter`, `deleteSync`, `flush`, `clientWaitSync` as spies; the test marks fences signalled).
  - `timerAvailability.test.ts` (Review Focus 1): starts `'unknown'`; a subscriber registered first is called once when the value becomes `'missing'`, not when it is set to `'missing'` again; `getTimerAvailability()` then reads `'missing'`.
  - `framePacing.test.ts`: `pacingWanted` gives false, false, true for `'unknown'`, `'present'`, `'missing'`. `shouldRender()` is true with no fences. After three `afterRender()` with none signalled and `maxInFlight` 2 it is false; after the oldest is signalled it is true, and that fence was deleted. `clientWaitSync` was never called. `installPacing`: with `shouldRender` false the original `render` and `afterRender` are not called; with true both are, once, in that order; the restore function puts the original back.
- [ ] **Step 3: Run them to see them fail.** `npx vitest run src/render/timerAvailability.test.ts src/render/framePacing.test.ts` → FAIL (modules missing).
- [x] **Step 4: Measure the choices.** With a temporary edit of `PACING` and of the install (removed before the commit), run `npm run perf -- -g "timer off"` once each for a fence cap of 1, of 2, `gl.finish` after each render, and a 1x1 `readPixels` after each render. Keep the fence setting with the most frames and no frame over 250 ms at High and Medium; take `finish` or `readPixels` only if neither fence setting meets S1 (spec §9 call 4). Record the table in the Execution record and set `PACING.maxInFlight`.
- [x] **Step 5: Implement** the store, the pacer, its install and the probe's calls. `npx vitest run src/render` → PASS. `npm test`, `npm run typecheck` → clean.
- [x] **Step 6: Measure after.** `npm run perf -- -g "timer off|frame time explore|frame time chapters|Auto settles"` → the timer-off tests pass (S1); the timer-on numbers are within 1 ms GPU of Task 7's (the pacer is off there); Auto per view no lower than Task 7 (S4). Record all three.
- [x] **Step 7: Update** `docs/SETUP.md` §5 (the timer-off tests and `disableGpuTimer`). **Commit** `perf(render): cap the frames in flight when the GPU timer is missing`.

### Task 9: Render hygiene
Spec §5.9. Rows 37, 65, 288.

**Files:**
- Create: `src/render/useDevicePixelRatio.ts`, `src/render/useDevicePixelRatio.test.ts`
- Modify: `src/core/shadows/eclipse.ts`, `src/core/shadows/eclipse.test.ts`, `src/render/EffectsStack.tsx`, `src/scene/SceneRoot.tsx`, `e2e/quality.spec.ts`

**Interfaces:**
- Produces:
  - `sunVisibleFraction` clamps both `acos` arguments to [-1, 1] and the result to [0, 1].
  - The streak effect's `useMemo` returns null unless `activePasses(level, effects)` includes `'streaks'`; its dispose effect handles null.
  - `useDevicePixelRatio(): number`: the current `window.devicePixelRatio`, updated when `matchMedia('(resolution: <dpr>dppx)')` fires `change` (then re-armed on the new ratio's query). `SceneRoot` passes it to `canvasDpr`.

- [x] **Step 1: Write the failing tests.**
  - `eclipse.test.ts`: `sunVisibleFraction(1, 0.3, 1.2999999999999998)` is at most 1 (today 1.0000000028); a sweep of `d` over 10,000 steps from `|ro - rs|` to `rs + ro` for `(rs, ro)` = (1, 0.3), (1, 0.5) and (1, 2) stays in [0, 1].
  - `useDevicePixelRatio.test.ts`: with a fake `matchMedia`, the hook returns 1, then 2 after the fake fires `change` with `devicePixelRatio` set to 2, and it then listens on `(resolution: 2dppx)`.
  - `e2e/quality.spec.ts` "Medium assembles exactly the passes data-fx reports": `window.__svStreaks?.()` (a dev hook returning whether a streak effect object exists) is false at Medium and true at High.
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/core/shadows src/render/useDevicePixelRatio.test.ts` → FAIL.
- [x] **Step 3: Implement** the interfaces (and the `__svStreaks` dev hook, typed in `sv-debug.d.ts`).
- [x] **Step 4: Run them to see them pass.** Same command → PASS. `npm test`, `npm run typecheck` → clean. `npx playwright test e2e/quality.spec.ts --workers=3` → all pass.
- [x] **Step 5: Commit** `fix(render): clamp the Sun fraction, build streaks only when used, follow the pixel ratio`.

### Task 10: The Sun in view at Medium
Spec §5.10 and §3.1. Rows 290, 292. Program items 6 and 7. Implementer on Opus (look work).

**Files:**
- Create: `src/render/effects/lowResFlare.ts`, `src/render/effects/lowResFlare.test.ts`
- Modify: `src/render/EffectsStack.tsx`, `src/render/quality.ts`, `src/render/quality.test.ts`, `e2e/quality.spec.ts`, `e2e-perf/look.spec.ts`

**Interfaces:**
- Consumes: the `LensFlareEffect` built in `EffectsStack` (its fragment shader after `patchLensFlareEarlyOut`, and its `uniforms` Map, which `useSunFx` drives). Task 7's Medium `sun` and `overview` readings (the "before").
- Produces:
  - `QualityPreset.flareResolutionScale: number`: High 1 (today's in-pass flare), Medium 0.5 or 0.25 (chosen in Step 4), Low 1 (no flare mounted). `flareGhosts` and the per-frame `flare.secondaryGhosts = …` line are removed; High and Medium keep the library default (ghosts on).
  - `class LowResFlareEffect extends Effect` in `lowResFlare.ts`: `constructor(source: LensFlareEffect, scale: number)`. It owns a `WebGLRenderTarget` (half float, no depth) sized `Math.max(1, Math.round(w * scale))` by the same for h on `setSize(w, h)`, and a full-screen `ShaderMaterial` that runs the source's `mainImage` with `inputColor` 0 and reads **the same `Uniform` objects** as the source (no copies). `update(renderer, inputBuffer)` renders into the target while `source.uniforms.get('opacity').value < 0.999`; otherwise it clears the target once and skips. Its fragment is `outputColor = vec4(inputColor.rgb + texture2D(flareMap, uv).rgb, inputColor.a);` with `flareMap` the target's texture. The blend function and the fragment are fixed at construction.
  - `EffectsStack`: the `flare` element mounts the source flare when `preset.flareResolutionScale === 1`, else a memoised `LowResFlareEffect(flare, scale)`, disposed on change.

- [x] **Step 1: Write the failing tests.**
  - `lowResFlare.test.ts` (Review Focus 2; a fake renderer that records `setRenderTarget`, `clear` and `render`): `setSize(1600, 900)` at scale 0.25 gives a 400x225 target; with the source's opacity 0.4, `update` renders once into the target; at 1 it clears once and then does not render; the material's `uniforms.lensPosition` is the same object as `source.uniforms.get('lensPosition')`; `blendMode.blendFunction` and `getFragmentShader()` are equal before and after the opacity moves from 1 to 0.4 and back; the fragment contains `texture2D(flareMap, uv)`.
  - `e2e/quality.spec.ts` "Medium assembles exactly the passes data-fx reports": the flare pass's effect is named `LowResFlareEffect`; at High ("High with a focused body runs the full stack") it is `LensFlareEffect`.
- [ ] **Step 2: Run them to see them fail.** `npx vitest run src/render/effects/lowResFlare.test.ts` → FAIL (module missing).
- [x] **Step 3: Implement** the interfaces with Medium at 0.5. In `quality.test.ts` "match the spec table", assert `PRESETS.high.flareResolutionScale` 1 and no `flareGhosts` key now; the Medium value is asserted in Step 4.
- [x] **Step 4: Measure and choose.** `npm run perf -- -g "(frame time|gpu per pass at medium in) (sun|overview)|Auto settles in (sun|overview)"` at 0.5, then at 0.25. Record each next to Task 7's "before": GPU median, the flare pass, frame median, Auto's final level. Keep the larger scale that meets S2 and S3; if 0.25 misses S2, keep 0.25 and write spec §10 with the numbers (H1's T3, 30 ms, is then the bar). Then add `PRESETS.medium.flareResolutionScale` with the chosen value to `quality.test.ts`.
- [x] **Step 5: The look.** Extend `e2e-perf/look.spec.ts` with `sun-medium` and `overview-medium` (`quality=medium&fx=1`). Shoot them before the change (check out Task 9's commit of `EffectsStack.tsx` and `quality.ts` into a scratch copy, or run Step 4's first command on that commit) and after: `npx playwright test -c playwright.perf.config.ts e2e-perf/look.spec.ts`. The glare, halo and ghosts are in the same place and of similar strength; soft edges are fine. Fix and re-shoot until they read as the same flare. Copy both pairs to `Assets/h2/`.
- [x] **Step 6: The guards.** `npx playwright test e2e/quality.spec.ts e2e/golden.spec.ts -g "quality|golden 3|6d-solar|god rays|atmosphere" --workers=3` → all pass (High unchanged; record the night-patch mean, under 77.5). `npm test`, `npm run typecheck` → clean. `npm run perf -- -g "Auto settles"` → S3 as recorded, and no view lower than Task 8 (S4).
- [x] **Step 7: Commit** `perf(render): the flare at a lower resolution at Medium`.

### Task 11: The Fields leave flake, and test hygiene
Spec §5.11. Rows 41, 70 to 72, 175, 187, 248, 250, 295. Program item 8.

**Files:**
- Create: `e2e/consoleErrors.ts`
- Modify: `e2e/fields.spec.ts`, `e2e/explore.spec.ts`, `e2e/golden.spec.ts`, `src/scene/interior/exploreTransition.ts`, `src/scene/interior/exploreTransition.test.ts`, `src/ui/imagery.test.ts`, `src/render/autoQuality.ts`, `src/render/autoQuality.test.ts`

**Interfaces:**
- Produces:
  - `MAX_STEP_SECONDS = 0.1` in `exploreTransition.ts`; `stepTransition` uses `Math.min(dt, MAX_STEP_SECONDS)` for both rates (only if Step 1 confirms the cause).
  - `collectConsoleErrors(page: Page): { errors: string[] }` in `e2e/consoleErrors.ts` (the listener now copied in `golden.spec.ts:277-281`), used there and in `fields.spec.ts`.
  - `autoQuality.ts`: `longWithinWindowMs` is renamed `longRunTotalMs` (config, comment and every use).

- [x] **Step 1: Diagnose.** In the test "a leave while Fields opens …" (`fields.spec.ts:175`), add to each sample the animation-frame gap since the last sample. Run `npx playwright test e2e/fields.spec.ts -g "leave while Fields opens" --workers=3 --repeat-each=20` and keep the failing runs' samples. The cause is confirmed if a failing run shows a gap of 1.2 s or more (the whole open time) right after the Esc and the progress at 0 on the next sample. Record the samples in the Execution record. If the cause is something else, record it, fix that instead, and say so in spec §10.
- [x] **Step 2: Write the tests.** Pins are marked.
  - `exploreTransition.test.ts` (Review Focus 4, guards the fix): from a state with `view: 'fields'`, `t: 0.3`, `focus: 1`, a leave (`active: false`) with `dtSeconds` 2 gives `t` = `0.3 - MAX_STEP_SECONDS / OPEN_SECONDS` (to 1e-12) and `focus` = `1 - MAX_STEP_SECONDS / FOCUS_SECONDS`; with `dtSeconds` 0.05 it moves by `0.05 / OPEN_SECONDS`; reduced motion still cuts at once.
  - `imagery.test.ts` (pins): Mars' `illustrativeNotes` do not contain `'Cloud drift is illustrative.'`; `radarShown` is true for Venus with a radar layer and `venusRadar` true, false with `venusRadar` false, false for Mars with `true`.
  - `autoQuality.test.ts` (pins; `AUTO_QUALITY`: `warmupMs` 3000, `windowMs` 2000, `downAboveMs` 20, `cooldownMs` 5000, `ignoreAboveMs` 250, `longRunFrames` 3, `longWithinWindowMs` 1000): (a) frames of 16.7 ms from 0 s, then 40 ms frames from 3.5 s: the first `medium` comes after 4.5 s and by 5.5 s (the median rule once the 2 s window is mostly slow). (b) frames of 16.7 ms to 4.6 s, then three 300 ms frames ending at 4.9, 5.2 and 5.5 s, then 16.7 ms frames: assert the level and time Auto gives today and write the result in the Execution record (this pins a run that straddles the end of the 5 s start cooldown).
- [x] **Step 3: Run them to see them fail.** `npx vitest run src/scene/interior/exploreTransition.test.ts src/ui/imagery.test.ts src/render/autoQuality.test.ts` → the transition test FAILS; the pins pass.
- [x] **Step 4: Implement** the cap, the shared console helper (drop the always-true `aurora` branch in `golden.spec.ts:266-298`), and the rename. Remove the diagnostic gap field from the test if it is not needed for the assertion.
- [x] **Step 5: Run them to see them pass.** Same command → PASS. `npm test`, `npm run typecheck` → clean.
- [x] **Step 6: The flake is gone.** `npx playwright test e2e/fields.spec.ts -g "leave while Fields opens" --workers=3 --repeat-each=20` → 20 of 20 (S5). `npx playwright test e2e/explore.spec.ts -g "leave|mid-transition" --workers=3 --repeat-each=10` → all pass.
- [x] **Step 7: Commit** `fix(explore): cap the transition step; tidy the e2e helpers and Auto tests`.

### Task 12: Verification
Spec §5.12 and §6.

**Files:** none changed, unless a run finds a fault (then fix it in the task that owns it, re-run, and record it).

- [x] **Step 1: The focused set, in one run.** `npx playwright test e2e/quality.spec.ts e2e/golden.spec.ts e2e/layout.spec.ts e2e/explore.spec.ts e2e/fields.spec.ts e2e/chapters.spec.ts e2e/interface.spec.ts e2e/features.spec.ts --workers=3` → all pass. Record the count and time. Look at every golden against its copy in `Assets/`: only the `10*` chapter framing (Task 6) differs.
- [x] **Step 2: The full perf run.** `npm run perf` (PowerShell, about 25 min) → passes. Record per view and preset the frame and GPU medians, Auto per view (with `explore-fields`' reading, row 301), and S1 to S6 each met or not met with its number.
- [x] **Step 3: Unit and types.** `npm test`, `npm run typecheck` → clean. Record the totals.

### Task 13: Docs and the vault
Spec §2 and §4. Row 73.

**Files:**
- Modify: `docs/SETUP.md` (if anything is left), `README.md` only if a control changed (none expected)
- Vault: `Plans/2026-10-05-m2a1-carry-over.md` (rewritten), `Architecture/render.md` (the garbled sentence at line 150; the quality table's flare row; pacing; the probe; the new numbers), `Architecture/camera.md` and `Architecture/ui.md` (the chapter bar's room, the focus rules), [[Changelog]], [[Home]], [[Start here]] §5 (the GPU line) and §6, [[Code quality and requirements]] (the "Next" line), a new session note `Sessions/2026-11-28-session-h2-carry-over.md`, [[2026-11-27-next-ten-steps]] (the Step 2 row of its Execution record) and its per-step log in [[2026-11-27-session-ten-steps]]

- [x] **Step 1: Rewrite the carry-over note** as the triage table of spec §4.2, with the rows that changed while building updated (a "fix now" now fixed reads "done (H2 Task n, `<commit>`)"; a re-labelled one carries its new label and the §10 reason). Keep the groups by source as table sections. Put a short "Open for later" summary at the top: the M2c list and the M3 list, one line each, with row 90 (Earth hidden in the overview) and row 12 (the startup texture cost, for Step 8) first in the M3 list. Every row keeps a label.
- [x] **Step 2: Check the counts.** Count the labels in the rewritten note (a short script over the table) and in spec §4.1; they match, with "done" grown by the fixed items. Write the final counts in spec §4.1 and §10.
- [x] **Step 3: Write the other notes** in plain, short sentences: what was fixed, the numbers before and after (S1 to S6), and what moved to M2c and M3.
- [x] **Step 4: Check the vault links.** Every wiki link added resolves to a note (grep each name in `Space_visualizer/`).
- [ ] **Step 5: Commit** `docs(vault): H2 carry-over triage and fixes`.

---

## Plan check (2026-11-28)
A read-only check (`.superpowers/sdd/check-h2.md`) found one Blocking item, ten Should-fix items, four splits and twelve Minor items. All are addressed in this revision:
- **B1:** timer availability is a three-state store that `EffectsStack` subscribes to; `pacingWanted` takes it and lives in `framePacing.ts`; the timer-off case is a Playwright init script, not a flag in `src/` (Task 8).
- **S1 to S10:** a fake-timer-friendly details timeout (Task 4); a failing `sunVisibleFraction` case (Task 9); a consistent leak loop (Task 7); `exploreFitScale` divides inside the `max`, with a base-under-1 case (Task 6); the bar's room checked at 390x844 (Task 6); Auto runs in Tasks 7, 8 and 10; Task 10's "before" is Task 7's reading; row 12 moves to Step 8 (M3.2) with a reason (spec §4); pins are marked and the fetch fallback has a test (Tasks 1 to 4, 7, 11); row 262's Esc case is noted, the `closeSentence` test writes parts literally, and the M5 effect uses previous-value refs (Task 3).
- **Splits:** Task 1 into Tasks 1 and 2; the camera task into Tasks 5 and 6; the render task into Tasks 9 and 10; the final runs into Task 12. The state items joined Tasks 3 and 4, so the plan stays at 13 tasks.
- **Minor, fixed:** the blend and fragment assertion (Review Focus 2), four Explore views, the 1,250 boundary, the Uranus values from the fixture (58.6, 53.6, 0.352), the 9.96 min and 47.96 h roundings, the Auto constants, the grey formula and crop, the Medium scale asserted in Step 4, the `calibrateMask` wording, row 301 recorded in Task 12, row 90 first in the M3 list, row 204 says phones, and the line numbers of rows 212, 280 and 283. None is left.

## Execution record

### Task 1
The fetch layer. `npm run data:offline` wrote 10 bodies, 222 sources and 10 details files with no cache rejected by the URL check (no stale cache). Only the `generatedAt` stamp changed in 11 `public/data` files; those were restored with `git checkout`, so `git status --short public/data` is empty.

### Pre-flight scan (from the ledger)
| Pair / task | Shared file or interface | Found |
|---|---|---|
| T5/T6 | `src/camera/explore.ts`, `explore.test.ts`, `CameraSystem.tsx` | sequential; T6 adds the bar room on top of T5's fixes |
| T3/T6 | ChapterBar / ExploreOverlay area (T3 chapters; T6 bar height in `exploreStore`) | sequential, compatible |
| T7/T8 | `FrameCostProbe.tsx`; `perf.spec.ts` / `perfViews.ts` | T8 consumes `manageGpuTimer` and adds `timerAvailability`; compatible |
| T8/T9/T10 | `EffectsStack.tsx` | three sequential edits (pacer, DPR and hygiene, low-res flare); compatible |
| T9/T10 | `e2e/quality.spec.ts` | compatible |
| T7/T11 | `src/render/autoQuality.ts` | T7 comments and measurement; T11 test hygiene; compatible |
| T10 | consumes Task 7's Medium sun and overview readings as "before" | ordering holds (T7 before T10) |
| T12 | verification only | consistent |
| all tasks | checked by the plan checker and revised in 8eb363d | no open conflicts |

Scan clean; no rulings needed.

### Task lines (from the ledger)
- Task 1: dispatched (base 8eb363d, Sonnet); implemented in 9534dc9 (1,595 tests); review clean. Complete (commits 8eb363d..9534dc9). All 395 `pipeline/raw` metas carry a url (checked by the reviewer).
- Task 2: dispatched (base 9534dc9, Sonnet); implemented in 0096dfd (1,602 tests; `npm run data:offline` clean); added an optional `log` to `DetailsInputs`. Review was pending at the original pause. The resumed review is recorded below.
- **Stopped by the user (2026-11-29):** "do not implement the plans once the plans are finished add them to the vault and update with what youve reached so far implementation wise and stop implementation". The review package (`review-9534dc9..0096dfd.diff`) was kept in the ledger directory.

### Deferred minors (Task 1)
- A url-less meta gives the message "fetched from undefined".
- The `verifySources` `argv[1]` guard is missing.
- A `NaN` Content-Length passes.
- The online mismatch originally lacked an assertion on the metadata rewrite. The later regression in `720377b` checks that only the new URL can read the replaced page offline.

### Where the work stands
- Spec [[2026-11-28-h2-carry-over-design]]. Plan checked and revised in commit 8eb363d. The triage: 69 fix now, 48 done, 29 to M2c, 49 to M3 and 106 dropped.
- **Task 1, the fetch layer** (9534dc9): carry-over rows 15 to 20 and 151 are fixed. A cached file is used only when it came from the same URL.
- **Task 2, parser and build checks** (0096dfd, review fixes in 432442c). Independent re-review passed. Malformed dipole values are rejected on their own line. Reversed bounds are reported even without a source page. The texture budget is tested at 60 MiB and one byte over. All 391 pipeline tests passed. The offline rebuild reproduced 10 bodies, 10 details files and 222 sources. Only generated timestamps differed.
- **Tasks 3 to 5.** Chapter controls and focus (`b1ee369`), interface and details loading (`1bc0f5b`), and Fields and tour handoffs (`ee860e1`) passed review. The browser runs passed 8 chapter, 72 interface/layout and 15 Fields/app cases.
- **Tasks 6 to 8.** Chapter framing, the composer timing probe and the timer-off measurements are tracked in [[2026-11-28-session-h2-carry-over]]. Its table records all eight Auto outcomes and the pre-pacing baseline.
- Branch `h2-carry-over` (from `h1-performance`) is local only. Not pushed.
- Implementation resumed on 2026-11-29 at the user's request. See [[2026-11-28-session-h2-carry-over]] for the active task and verification.

### December 1 checkpoint

- Tasks 1–11 are implemented. The hardware comparison selected a Medium flare at quarter resolution (`7e06d5b`). In the targeted run S2 passed for overview and Sun. Auto reached Medium in overview and Low in Sun.
- The stalled-frame cap (`5ee5440`) passed 20 Fields repetitions and all 30 companion Explore cases. All 1,662 unit tests passed, typecheck passed and the production build passed.
- Task 13 reconciled every ID in [[2026-10-05-m2a1-carry-over]]. The 69 assigned items have implementation commits. Verification results and review status are in [[2026-11-28-session-h2-carry-over]].

### December 3 result

Tasks 12 and 13 recorded the reviewed fixes, measurements and final ledger counts. All 168 focused browser tests passed in 22.3 minutes. Two timer-off Fields cases passed on retry. Both effect breakdowns passed on resumption. In the corrected timer-off test, all ten six-second windows stayed within 250 ms between actual scene submissions, with a maximum gap of 85.5 ms. All eight Auto views settled at Medium. High Explore Exploded was 3.99 ms over the H1 median. The session gives all eight readings and the S4 comparison. [[2026-11-28-session-h2-carry-over]]

The independent review found three issues. The performance test now measures scene submissions, the composer receives skipped animation time, and cache readers retain the exact published body while another process refreshes the same name. The scoped re-review confirmed all three fixes. The reviewer reran 37 targeted tests. The final 1,671 unit cases, typecheck and production build passed. Program Step 3 is active on `m2c1-stylized-data`. [[2026-11-28-m2c1-stylized-data]]
