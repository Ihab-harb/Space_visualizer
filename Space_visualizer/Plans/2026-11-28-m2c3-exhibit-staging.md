---
title: M2c.3 Exhibit staging (Lab, Exploded, Studio) — Implementation Plan
date: 2026-11-28
status: complete locally (program Step 5)
milestone: M2c.3 (program Step 5)
tags: [plan, m2c, exhibit, render, explore]
---

# M2c.3 Exhibit staging (Lab, Exploded, Studio) Implementation Plan

Back to [[Home]] · Spec: [[2026-11-28-m2c-exhibit-design]] (§6, §7, §9) · Program: [[2026-11-27-next-ten-steps]] (Step 5) · Follows [[2026-11-28-m2c2-exhibit-style]] · Decision: [[0012-exhibit-staging-showroom]] · Architecture: [[scene]], [[render]], [[camera]], [[ui]], [[state]] · Handbook: [[Rules]], [[Methodology]], [[Code quality and requirements]]

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Explore in Exhibit becomes a showroom: Lab (the body on a stand with date and relief dials), Exploded (the M2b.3 cutaways on the stand) and a new Studio view, with studio light, shadow maps, a glass globe and strong depth of field, inside the perf budget. M2 is complete after this step.

**Architecture:** a pure `stageOf(style, explore)` names the stage. `ExploreView` gains `'studio'` (Exhibit only), which behaves like `'whole'` for the cut and the framing. An `ExhibitStage` group in `SceneRoot` mounts the studio parts while a stage is set: a backdrop, the studio lights (the key casts the shadow map), the stand with canvas-texture dials, the glass globe, the Studio floor and a room environment map. The stylized material switches from the Sun to the studio light directions. The sky, the other bodies, the orbits, the labels and the Sun's rays and flare hide. `EXHIBIT_PRESETS` sets the shadow map, the glass and the depth of field per level. The chapter player maps each beat to its staged view.

**Tech Stack:** the existing stack (TypeScript strict, React 19, React Three Fiber 9, three 0.186 with `MeshPhysicalMaterial` transmission, `ShadowMaterial` and `RoomEnvironment` from `three/examples/jsm/environments/RoomEnvironment.js`, postprocessing 6.39.5, Zustand, Vitest with globals off, Testing Library, Playwright; `npm run perf` on the real GPU). No new dependencies.

**Spec:** `Space_visualizer/Specs/2026-11-28-m2c-exhibit-design.md`, §6 and §7 (§9 for the look). Executors read both.

**Branch:** `m2c3-exhibit-staging`, created in place from `m2c2-exhibit-style`. Not pushed; no PR (program Ruling P3).

## Global Constraints
- Every rule in [[Rules]] holds. Staging adds no value; the plaque shows only cited values (with `[n]`) and the relief factor. The dials show the date and the relief factor only.
- Stage table (spec §6.1): `whole` → `lab` (stand, glass, pins), `exploded` and `section` → `exploded` (stand), `fields` → `fields` (backdrop only), `studio` → `studio` (glass, floor, no pins). Realistic, or Explore closed: no stage.
- `view=studio`, key **5** and the Studio tab exist only in Exhibit. Realistic with `view=studio` opens Surface; switching to Realistic on Studio goes to Surface. In Exhibit the Surface tab reads "Lab"; the URL stays `view=surface`. Kickers: "Exhibit · Lab", "Exhibit · Interior", "Exhibit · Fields", "Exhibit · Studio".
- Sizes in body equatorial radii (illustrative, `src/scene/exhibit/staging.ts`): glass globe 1.12; stand top 1.12 below the centre along Explore's up axis, pedestal height 0.55, top radius 0.5, base radius 0.85, cradle ring radius 0.62; Studio floor 1.6 below the centre; shadow frustum 2.2 either side, light 6 away, near 1, far 12.
- Light (illustrative): key from camera-left, 35° up and 40° to the side, intensity 1; fill from camera-right, 10° up, 0.35; rim from behind, 20° up, 0.6. They follow the camera.
- `EXHIBIT_PRESETS` (spec §7.1): High `{ shadowMapSize: 2048, glass: 'refract', dof: 'strong', transmissionScale: 0.5 }`; Medium `{ 1024, 'fresnel', 'off', 0 }`; Low `{ 0, 'fresnel', 'off', 0 }` (0 = the blob shadow). Glass IOR 1.45. Strong depth of field: bokeh scale `DOF_BOKEH.exhibit = 3`.
- Canvas `shadows="percentage"` (PCF). Never `PCFSoftShadowMap`: it is deprecated in three 0.186.1 and warns. The shadow map is then on in every view, with no casting light outside staging; E5 checks Realistic stays within 1 ms.
- Studio entry pose (spec §6.5): 35° of azimuth from the current view, 18° above Explore's up plane, 1.15 times the Surface framing distance, reached by a 0.8 s turn (at once under reduced motion).
- No new dependency: the repo has no R3F test renderer, so scene logic is tested through pure helpers and three objects built without a renderer; the mounted scene is checked end to end (Task 8).
- Studio turn: 6° a second (`STUDIO_TURN_RAD_PER_S`), none under reduced motion, during a turn or on an input frame; with chapters playing, the larger of the drift and the turn.
- Perf (spec §7.2, §7.3): E3 at Medium in `exhibit-lab`, `exhibit-exploded` and `exhibit-studio`: GPU median at most 14 ms, frame median 16.7 ms, p95 at most 33.4 ms, Auto settles at Medium; E4 no frame over 250 ms in the 6 s window starting 6 s after a staged view opens, at High and Medium; E5 Realistic within 1 ms. The Medium ladder, in order: shadow map 512; blob shadow; no glass.
- Copy, exactly: "Lab", "Studio", "Exhibit plaque", "Stylized model", "Lit by studio lights, not the Sun.", "DATE", "RELIEF", "none" (relief dial of a flat body), "Equatorial radius".
- Windows: `npm test` and `npm run typecheck` from PowerShell. Never two Playwright runs at once (the perf run included); `--workers=3` for the big sets. Never stop processes by name.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Stage files by name. The vault is updated in the same piece of work. Plain, short sentences.

## Review Focus
1. **Leaving staging in any way** (Esc, ✕, another body, S to Realistic, a chapter that ends Explore, `leave()` mid-transition). Expected: the sky, the other bodies, the orbits and the labels come back on the same frame; `scene.environment` is restored to what it was; the shadow light and its target are removed; nothing leaks. Pinned in Task 1 (`stageOf` is null after `leave()` and after `setStyle('realistic')`), Task 2 (`applyStageEnvironment` returns a restore that puts back the old `scene.environment` and disposes the PMREM target) and Task 8 (`quality.spec.ts`'s leak loop extended with Exhibit Lab entered and left five times: the renderer's geometry and texture counts return to the start).
2. **Realistic links and keys that meet the Studio view** (`?view=studio` without `style=exhibit`, key 5 in Realistic, S on Studio). Expected: Realistic never shows Studio; it opens or falls back to Surface, and the URL meaning of every old `view=` is unchanged. Pinned in Task 1 (URL and hotkey tests; the subscription moves `studio` to `whole` on `setStyle('realistic')`).
3. **A level change while staged** (Auto stepping in the Lab, key Q, `quality=`). Expected: the shadow map size, the glass and the depth of field follow the new level without a page error, a stale shadow map or a recompile storm; the composer pass list still matches `data-fx`. Pinned in Task 4 (`shadowSettings` per level; the light's `shadow.map` is disposed when the size changes) and Task 8 (e2e: Lab at High, press Q three times, no page error, `data-fx` matches).
4. **The camera and the stand on a phone and in Exploded** (390x844, the exploded layers lifted high). Expected: the body and the stand fit the frame in the Lab; the exploded stack stays above the stand; the plaque line and the chapter bar do not overlap the title or the switch. Pinned in Task 3 (`stageFraming('lab', …)` shifts the centre down by half the stand and grows the half height; in Exploded the stand sits under the lowest drawn layer) and Task 8 (phone golden and `layout.spec.ts`).
5. **Reduced motion and input in Studio and in staged chapters.** Expected: no Studio turn under reduced motion; input stops the turn that frame; with chapters playing the camera moves by the larger of the drift and the turn, never their sum. Pinned in Task 6 (`studioTurnRad` and `stagedDriftRad` tests).

---

## File Structure
| File | Responsibility |
|---|---|
| `src/state/exploreStore.ts`, `src/state/exhibitStage.ts` (new), `src/state/urlParams.ts`, `src/ui/hotkeys.ts` | `'studio'`, `stageOf`, the Realistic fallback, `view=studio`, key 5 |
| `src/scene/exhibit/staging.ts` (new) | Sizes, light directions, framing, shadow frustum, presets, the Medium ladder (pure) |
| `src/scene/exhibit/ExhibitStage.tsx` (new), `StudioBackdrop.tsx`, `StudioLights.tsx`, `ExhibitStand.tsx`, `GlassGlobe.tsx`, `StudioFloor.tsx` (new) | The studio parts |
| `src/scene/exhibit/dialFace.ts` (new) | Dial faces drawn on a canvas |
| `src/scene/SceneRoot.tsx`, `BodyMesh.tsx`, `OrbitLine.tsx`, `SatelliteOrbitLine.tsx`, `BodyLabel.tsx`, `sky/SkyBackground.tsx`, `materials/StylizedMaterial.tsx`, `materials/BodyMaterial.tsx`, `interior/useExploreTransition.ts`, `interior/exploreFrame.ts` | Mount the stage; hide what staging hides; studio light in the shader; framing |
| `src/render/sunFx.ts`, `src/render/EffectsStack.tsx`, `src/render/dof.ts`, `src/render/quality.ts` | Rays and flare off while staged; strong depth of field; `EXHIBIT_PRESETS` |
| `src/camera/explore.ts`, `src/camera/CameraSystem.tsx` | The Studio turn |
| `src/ui/explore/ExploreOverlay.tsx`, `src/ui/explore/ExhibitPlaque.tsx` (new), `src/styles/explore.css` | Tabs, kickers, the plaque |
| `src/ui/chapters/useChapterPlayer.ts`, `src/ui/chapters/chapterModel.ts` | Staged beats |
| `e2e/exhibit-staging.spec.ts` (new), `e2e/golden.spec.ts`, `e2e/layout.spec.ts`, `e2e/quality.spec.ts`, `e2e-perf/perfViews.ts` | End-to-end, goldens, layout, leak test, perf views |
| `README.md`, vault notes | Keys, URL, architecture, history; M2 closed |

---

## Refresh check (before Task 1)
- [x] M2c.2's Execution record: the final `EXHIBIT_LOOK` values, the names `StylizedMaterial`, `createStylizedMaterial`, `useExhibitModel`, `StylizedTag`, `BodyStyle`, and any look ruling. Adjust the Interfaces below if they differ.
- [x] M2c.2's perf numbers (the E1, E2 and E5 results) and H2's Medium numbers: the baseline for E3 and E5.
- [x] The chapter-bar camera inset from H2 (program Step 2 item 4): `stageFraming` must compose with it, not replace it.
- [x] `ExploreView` comparisons today: run `grep -rn "'whole'\|'exploded'\|'section'\|'fields'" src --include=*.ts --include=*.tsx | grep -v "\.test\."` and check every hit against Task 1's rule table (drafted on 2026-11-28 from the same grep). A new site gets a row in the table before Task 1 starts; record it in the Execution record.
- [x] The carry-over after H2's triage: items labelled "move to M2c" that touch staging, chapters in Exhibit (the M2b.5 out-of-scope line) or the look (for example the Jupiter Half-section tones). Fold each into the owning task or record why not.
- [x] Record `npm test` and the focused end-to-end count at the start.

### Task 1: The Studio view, the stage and the links

**Files:**
- Create: `src/state/exhibitStage.ts`, `exhibitStage.test.ts`
- Modify: `src/state/exploreStore.ts` (+ test), `src/state/urlParams.ts` (+ test), `src/ui/hotkeys.ts` (+ test), `src/scene/interior/exploreTransition.ts` (+ test), `src/render/QualityGovernor.tsx`, `src/core/interior/geometry.ts` (+ test), `src/scene/surface/pinAnchors.ts` (+ test), `src/scene/materials/useBodyUniforms.ts`, `src/state/viewStore.ts` (+ test)

**Interfaces:**
- Consumes: `BodyStyle`, `useViewStore` (M2c.2).
- Produces:
  - `ExploreView = 'whole' | 'exploded' | 'section' | 'fields' | 'studio'`; `ExploreTab` gains `'studio'`; `tabOf('studio')` is `'studio'`.
  - `type GeometryView = Exclude<ExploreView, 'studio'>`; `geometryView(view: ExploreView): GeometryView` (`'studio'` gives `'whole'`), in `exploreStore.ts`.
  - **Rule table for `'studio'`** (every site of the grep, 2026-11-28):

    | Site | Rule for `'studio'` |
    |---|---|
    | `exploreTransition.ts:70`, `:78`, `:86` (`stepTransition`) | The input view goes through `geometryView` first, so Studio opens nothing (`t` stays 0) and `frame.explore.view` is `'whole'` |
    | `QualityGovernor.tsx:63` (the transition gate) | `geometryView(ex.view) !== 'whole'`: Studio is not a transition |
    | `core/interior/geometry.ts:100` (`sectionVisible`) | Takes `GeometryView`; callers pass `geometryView(view)` |
    | `cutAmounts`, `exploreHalfHeight`, `interiorOpen`, `ringsVisible`, `mapCoverage` | Read `frame.explore.view`, which is already a `GeometryView`: no change (Studio acts as Surface; Saturn's rings show) |
    | `useBodyUniforms.ts:38`, `:54` (the feature light) | Strict `=== 'whole'`: no feature light in Studio |
    | `pinAnchors.ts:100` (`pinLayerShown`, the store view) | Strict `=== 'whole'`: no pins in Studio |
    | `viewStore.ts:59` (`useRadarShown`) | Strict `=== 'whole'`: no radar in Studio |
    | `exploreStore.ts:79` (`setView`) | A `'studio'` branch: clears the feature, the list and the layer, keeps `lastInteriorView`, does not touch the Fields card |
    | `exploreStore.ts:88` (`setTab`) | `'studio'` sets `'studio'` |
    | `exploreStore.ts:90` (`selectFeature`), `:101` (`toggleFeatureList`) | Unchanged: picking a feature or opening the list goes to `'whole'` (the Lab) |
    | `urlParams.ts:71` | `view=studio` parses to `'studio'` (applied as below) |
    | `hotkeys.ts:80` and `EXPLORE_KEYS` | Add `'5'` (below); 1 to 4 unchanged |
    | `chapterModel.ts:53`, `IDLE`, `CLOSED` | Unchanged (Task 7 maps beats) |
  - `type Stage = 'lab' | 'exploded' | 'fields' | 'studio'`; `stageOf(style: BodyStyle, explore: { active: boolean; view: ExploreView }): Stage | null` (spec §6.1); `useStage(): Stage | null` (reads both stores).
  - A subscription in `exhibitStage.ts`: when the style becomes `'realistic'` while Explore's view is `'studio'`, `setView('whole')`. `viewStore.ts` and `exploreStore.ts` do not import `exhibitStage.ts` (no cycle).
  - URL: `view=studio` parses to `exploreView: 'studio'`; `applyUrlOverrides` applies it only when the style is `'exhibit'` (applied first), else `'whole'`.
  - Hotkeys: `EXPLORE_KEYS['5'] = 'exploreView5'`; it sets `'studio'` only in Exhibit and does nothing in Realistic.

- [x] **Step 1: Write the failing tests.**
  - `stageOf` for each row of the stage table, and null for Realistic or `active: false`.
  - Review Focus 2: `?target=mars&explore=1&view=studio` gives view `'whole'`; with `&style=exhibit` it gives `'studio'`. Key 5 in Realistic leaves the view; in Exhibit it sets `'studio'`. On `'studio'`, `setStyle('realistic')` makes the view `'whole'`.
  - `setView('studio')` after a feature was selected clears `selectedFeatureId` and `featureListOpen`.
  - Review Focus 1 (state half): after `leave()`, `stageOf` is null.
  - `geometryView('studio')` is `'whole'`; `stepTransition` with input view `'studio'` keeps `t` at 0 and its view `'whole'`; `sectionVisible(geometryView('studio'), 1)` equals the `'whole'` result.
  - Venus in Explore on `'studio'`: `useRadarShown` is false (a store test reading the selector's logic); `pinLayerShown` with store view `'studio'` is false; the feature-light helper at `useBodyUniforms.ts:38` returns null on `'studio'`.
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/state src/ui/hotkeys.test.ts src/scene/interior src/core/interior src/scene/surface` → FAIL.
- [x] **Step 3: Implement** the view, `geometryView`, the stage, the subscription, the URL and the key, and apply the rule table site by site.
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm test` and `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(explore): the Studio view and the Exhibit stage`.

### Task 2: The studio: backdrop, lights, environment and what hides

**Files:**
- Create: `src/scene/exhibit/staging.ts`, `staging.test.ts`, `src/scene/exhibit/ExhibitStage.tsx`, `StudioBackdrop.tsx`, `StudioLights.tsx`
- Modify: `src/scene/SceneRoot.tsx`, `src/scene/BodyMesh.tsx`, `src/scene/OrbitLine.tsx`, `src/scene/SatelliteOrbitLine.tsx`, `src/scene/BodyLabel.tsx`, `src/scene/sky/SkyBackground.tsx`, `src/scene/materials/BodyMaterial.tsx`, `src/scene/materials/StylizedMaterial.tsx`, `src/render/sunFx.ts` (+ `sunFx.test.ts`)

**Interfaces:**
- Consumes: `useStage` (Task 1); `frame.explore` (`upWorld`, the camera); `createStylizedMaterial`.
- Produces:
  - In `staging.ts`: `STAGE_SIZES` (the Global Constraints sizes), `STUDIO_LIGHTS` (directions as yaw and pitch from the camera, and intensities), `studioLightDirs(toCameraWorld: Vec3, upWorld: Vec3): { key: Vec3; fill: Vec3; rim: Vec3 }` (unit vectors, world), `BACKDROP = { top: '#2a2622', bottom: '#07070a' }` (illustrative).
  - `stagedHides(stage: Stage | null, bodyId: string, exploredId: string | null): boolean` (true for every body but the explored one while a stage is set); the sky, orbit lines, other labels and the atmosphere shells (`BodyExtras`) hide while a stage is set.
  - `StylizedMaterial` gains `uStudio` (0 or 1) and `uKeyDirObj`, `uFillDirObj`, `uRimDirObj` (body frame), with the key, fill and rim intensities; when `uStudio` is 1 the shader lights with them and skips `eclipseLight`. A hook `useStudioUniforms(material, body)` writes them each frame from `studioLightDirs` and the body's frozen orientation.
  - `sunFx`: `stagedSunHidden(stage: Stage | null): boolean`; while it is true, the flare's opacity is 1 and the rays' 0 (the H1 skip paths), so they cost nothing.
  - `createStudioRig(): { key: DirectionalLight; fill: DirectionalLight; rim: DirectionalLight; group: Group }` (three objects, no renderer needed; only `key.castShadow` is true; the key's target is a child of the group) and `placeStudioRig(rig, bodyRelKm: Vec3, dirs: { key; fill; rim }, radiusKm: number): void` (each light 6 radii from the body along its direction, the target on the body).
  - `applyStageEnvironment(scene: { environment: Texture | null }, make: () => { texture: Texture; dispose(): void }): () => void`: sets `scene.environment` to the made texture and returns a restore that puts the old value back and calls `dispose`. `ExhibitStage` passes a `make` that builds a PMREM of `RoomEnvironment`.
  - `<ExhibitStage catalog />` in `SceneRoot` after the bodies: while a stage is set it mounts `StudioBackdrop` (an inverted sphere around the camera, `depthWrite` false, drawn first) and the rig from `createStudioRig`, placed each frame with `placeStudioRig`, and calls `applyStageEnvironment` in an effect whose cleanup is the restore.

- [x] **Step 1: Write the failing tests.**
  - `studioLightDirs` with the camera on +X and up +Z: `key` has a positive Z part and points toward the camera side (dot with +X above 0.5); `fill` and `key` lie on opposite sides of the camera plane; all three are unit (1e-12).
  - `stagedHides('lab', 'earth', 'mars')` is true; `('lab', 'mars', 'mars')` false; `(null, 'earth', 'mars')` false.
  - `stagedSunHidden('studio')` true, `(null)` false.
  - `createStudioRig()` has three directional lights and only the key casts shadows; `placeStudioRig` puts the key 6 radii from the body along `dirs.key` (1e-9) and its target on the body.
  - Review Focus 1: `applyStageEnvironment` on a plain object whose `environment` is `t0` sets it to the made texture; the restore puts back `t0` and calls `dispose` once; calling the restore twice does not dispose twice.
  - `createStylizedMaterial('lit')` has `uStudio` and the three direction uniforms, and its fragment guards `eclipseLight` with `uStudio`.
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/scene src/render/sunFx.test.ts` → FAIL.
- [x] **Step 3: Implement** the studio parts and the hide rules.
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm test` and `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(scene): the Exhibit studio: backdrop, studio light and the hidden scene`.

### Task 3: The stand, the dials and the plaque

**Files:**
- Create: `src/scene/exhibit/ExhibitStand.tsx`, `src/scene/exhibit/dialFace.ts`, `dialFace.test.ts`, `src/ui/explore/ExhibitPlaque.tsx`, `ExhibitPlaque.test.tsx`
- Modify: `src/scene/exhibit/staging.ts` (+ test), `src/scene/interior/useExploreTransition.ts`, `src/ui/explore/ExploreOverlay.tsx` (+ test), `src/styles/explore.css`

**Interfaces:**
- Consumes: Tasks 1 and 2; `Cite`, `citationModel`; `formatKm` (`src/ui/format.ts`: values of 1,000 km or more are whole numbers, so Mars reads "3,396 km"); `tdbToUtc` (`src/core/time/timescales.ts`) and `jdToCalendar` (`src/core/time/julian.ts`); `useTimeStore` (the date); the ref's `reliefExaggeration`.
- Produces:
  - `stageFraming(stage: Stage | null, extent: { bottom: number; top: number }): { bottom: number; top: number }`. Lab and Exploded put the stand top at `min(extent.bottom, −1) − 0.12` and return the bottom 0.55 below that (the pedestal's base); other stages return `extent`. `useExploreTransition` applies it to `drawnExtent`'s result before it computes `shiftRadii` ((bottom + top) / 2) and the half height, and before H2's chapter-bar inset.
  - `standParts(): { pedestal: Array<[number, number]> /* lathe profile, radius and height */; cradle: { radius: number; tube: number }; dialSlots: Array<{ angleRad: number; heightFrac: number }> }`.
  - `isoDateUtc(jdTdb: number): string` (new in `dialFace.ts`: `jdToCalendar(tdbToUtc(jdTdb))` written as `YYYY-MM-DD`; `formatUtc` writes "4 Oct 2026, …", so it is not used).
  - `interface DialFace { title: 'DATE' | 'RELIEF'; value: string; needle: number /* 0..1 */ }`; `dateDial(jdTdb: number): DialFace` (`isoDateUtc`, needle at the UTC time since 1 January 00:00 of that year, in days, over 365.25); `reliefDial(k: number | null): DialFace` (`×k` or `none`, needle `min(k, 40) / 40`, 0 for none); `drawDialFace(ctx: CanvasRenderingContext2D, face: DialFace, sizePx: number): void` (the app's monospace face for the value, Inter for the title).
  - `<ExhibitStand body />`: the lathe pedestal, the cradle ring and the two dial discs (`CanvasTexture`s redrawn when the date or k changes), `MeshStandardMaterial` brushed dark metal, `receiveShadow`, no raycast.
  - `<ExhibitPlaque catalog body />`: a `section` with `aria-label="Exhibit plaque"` and `data-explore-reserved="plaque"` (so the layout checks and the label layout avoid it; the Stylized tag in the kicker carries `data-explore-reserved="stylized"`): the name; "Stylized model"; "Equatorial radius <formatKm(shape.equatorialRadiusKm)>" with a `Cite` of `shape.sourceId`; "Relief ×k" with a `Cite` of the elevation source (when k is not null); "Lit by studio lights, not the Sun." On a narrow screen it is one line: "Stylized model · Relief ×k · studio light".
  - `ExploreOverlay`: in Exhibit the Surface tab name is "Lab", a fourth tab "Studio" (key 5) is added after Fields, the kicker reads "Exhibit · <Lab | Interior | Fields | Studio>", and the plaque shows while a stage is `lab` or `studio`.

- [x] **Step 1: Write the failing tests.**
  - Review Focus 4: `stageFraming('lab', { bottom: -1, top: 1 })` is `{ bottom: -1.67, top: 1 }` (1e-12), which gives `shiftRadii` −0.335 and a half height of 1.335; `stageFraming('exploded', { bottom: -1.4, top: 2.0 })` is `{ bottom: -2.07, top: 2.0 }` (the stand top at −1.52); `stageFraming('studio', e)` and `stageFraming(null, e)` return `e`.
  - `isoDateUtc(2461317.5)` is `'2026-10-03'` (2026-10-04 00:00 TDB is 69 s before midnight UTC) and `isoDateUtc(2461318.0)` is `'2026-10-04'`; `dateDial(2461318.0)` has the value `'2026-10-04'` and a needle of 276.5 / 365.25 ≈ 0.757 (within 0.001); `reliefDial(4)` gives `'×4'` and 0.1; `reliefDial(null)` gives `'none'` and 0.
  - `drawDialFace` on a stub context calls `fillText` with the title and the value.
  - Plaque: for Mars it shows "Equatorial radius 3,396 km" (`formatKm(3396.19)`) with an `[n]` whose number matches `citationModel`, and "Relief ×" with the committed k; for Jupiter no relief line; narrow shows one line.
  - Overlay in Exhibit: the tab names are Lab, Interior, Fields, Studio; in Realistic they are Surface, Interior, Fields (unchanged).
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/scene/exhibit src/ui/explore` → FAIL.
- [x] **Step 3: Implement** the stand, the dials, the plaque, the tabs and the framing.
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm test` and `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(exhibit): the stand with date and relief dials, and the plaque`.

### Task 4: Shadow maps and the Exhibit presets

**Files:**
- Modify: `src/render/quality.ts` (+ `quality.test.ts`), `src/scene/exhibit/staging.ts` (+ test), `src/scene/exhibit/StudioLights.tsx`, `src/scene/BodyMesh.tsx`, `src/scene/SceneRoot.tsx`
- Create: `src/scene/exhibit/StudioFloor.tsx`, `src/scene/exhibit/BlobShadow.tsx`

**Interfaces:**
- Consumes: Tasks 2 and 3.
- Produces:
  - `interface ExhibitPreset { shadowMapSize: 0 | 512 | 1024 | 2048; glass: 'refract' | 'fresnel' | 'off'; dof: 'strong' | 'off'; transmissionScale: number }`; `EXHIBIT_PRESETS: Record<QualityLevel, ExhibitPreset>` (Global Constraints).
  - `MEDIUM_LADDER: readonly Partial<ExhibitPreset>[] = [{ shadowMapSize: 512 }, { shadowMapSize: 0 }, { glass: 'off' }]` and `exhibitPresetFor(level: QualityLevel, ladderStep: number): ExhibitPreset` (steps apply in order and add up; only Medium uses the ladder). `EXHIBIT_MEDIUM_STEP` is a constant set by Task 9 (0 until then).
  - `shadowFrustum(radiusKm: number): { halfSizeKm: number; distanceKm: number; nearKm: number; farKm: number }` (2.2 R, 6 R, 1 R, 12 R).
  - The Canvas gets `shadows="percentage"`. The key light's shadow camera is orthographic with `shadowFrustum`; its map size follows the preset; when the size changes, `shadow.map` is disposed and set to null so three rebuilds it. In staging the explored body's mesh has `castShadow`; the stand receives. Size 0 mounts `BlobShadow` (a soft radial-gradient disc on the stand top or the floor) and no shadow-casting light.
  - `<StudioFloor />`: in Studio, a large disc 1.6 radii below the centre with `ShadowMaterial` (opacity 0.35), or the blob at size 0.

- [x] **Step 1: Write the failing tests.**
  - `EXHIBIT_PRESETS.medium` is `{ shadowMapSize: 1024, glass: 'fresnel', dof: 'off', transmissionScale: 0 }`; `exhibitPresetFor('medium', 2)` has `shadowMapSize` 0 and glass `'fresnel'`; `exhibitPresetFor('medium', 3)` has glass `'off'`; `exhibitPresetFor('high', 3)` equals `EXHIBIT_PRESETS.high`.
  - `shadowFrustum(6378.1366)` gives `halfSizeKm` 14,031.9 (1e-6) and `distanceKm` 38,268.8.
  - Review Focus 3: a test of the `StudioLights` update helper (`applyShadowSize(light, size)`) shows a size change from 2048 to 1024 calls `dispose` on the old map and sets `map` to null; the same size does nothing.
  - No `PCFSoftShadowMap` anywhere in `src/` (a grep test, as other string guards do).
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/render/quality.test.ts src/scene/exhibit` → FAIL.
- [x] **Step 3: Implement** the presets, the frustum, the shadow wiring, the floor and the blob.
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm test` and `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(exhibit): shadow maps at local scale, the Studio floor and the Exhibit presets`.

### Task 5: The glass globe

**Files:**
- Create: `src/scene/exhibit/GlassGlobe.tsx`, `src/scene/exhibit/glass.ts`, `glass.test.ts`
- Modify: `src/scene/exhibit/ExhibitStage.tsx`

**Interfaces:**
- Consumes: `exhibitPresetFor` (Task 4); the stage (Task 1).
- Produces (`glass.ts`, pure or three objects only):
  - `glassMaterialParams(glass: 'refract' | 'fresnel'): MeshPhysicalMaterialParameters`: refract `{ transmission: 1, ior: 1.45, thickness: 0.04, roughness: 0.04, metalness: 0, transparent: false }`; fresnel `{ transmission: 0, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0, clearcoat: 1, depthWrite: false }`. (Illustrative; the look loop may tune them, recorded in the Execution record.)
  - `createGlassMesh(glass: 'refract' | 'fresnel', segments: number): Mesh` (a unit sphere scaled to 1.12, `MeshPhysicalMaterial` from the params, `raycast` a no-op).
  - `glassShown(stage: Stage | null, preset: ExhibitPreset): boolean` (`lab` or `studio`, and glass not `'off'`).
  - `applyTransmissionScale(gl: { transmissionResolutionScale: number }, scale: number): () => void` (sets it and returns a restore of the old value).
  - `<GlassGlobe body />` uses them; the mount is checked end to end (Task 8).

- [x] **Step 1: Write the failing tests.**
  - `glassMaterialParams('refract').ior` is 1.45 and `transmission` 1; `('fresnel').transmission` is 0 and `depthWrite` false.
  - A three `Raycaster` aimed through `createGlassMesh('fresnel', 32)` at the origin gets no hit from it, so a click reaches the body or the pins.
  - `glassShown` is false for `exploded`, `fields` and `null`, and for any stage when the glass is `'off'`; true for `lab` and `studio` otherwise.
  - `applyTransmissionScale({ transmissionResolutionScale: 1 }, 0.5)` sets 0.5, and its restore sets 1.
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/scene/exhibit/glass.test.ts` → FAIL.
- [x] **Step 3: Implement** the globe.
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(exhibit): a glass globe with Fresnel, and refraction at High`.

### Task 6: Strong depth of field, the Studio framing and the Studio turn

**Files:**
- Modify: `src/render/dof.ts` (+ `dof.test.ts`), `src/render/EffectsStack.tsx`, `src/camera/explore.ts` (+ `explore.test.ts`), `src/camera/CameraSystem.tsx`

**Interfaces:**
- Consumes: `useStage`, `exhibitPresetFor`, `chapterDriftRad`.
- Produces:
  - `DOF_BOKEH.exhibit = 3`; `dofSettings(distanceKm, detail: 'full' | 'light' | 'exhibit', bodyRadiusKm)` with `'exhibit'` giving the strong bokeh and half the focus range of `'full'`. `EffectsStack` passes `'exhibit'` while a stage is set and the Exhibit preset's `dof` is `'strong'` (High only; Medium mounts no depth of field, as today).
  - `STUDIO_TURN_RAD_PER_S = 6 * DEG`; `studioTurnRad(deltaS: number, o: { studio: boolean; turning: boolean; input: boolean; reducedMotion: boolean }): number` (0 unless in Studio with no turn, no input and no reduced motion; else the rate × `clamp(deltaS, 0, 0.1)`).
  - `stagedDriftRad(chapterDrift: number, studioTurn: number): number` = `Math.max(chapterDrift, studioTurn)`. `CameraSystem` adds `stagedDriftRad(...)` to the orbit azimuth where it adds the chapter drift today.
  - `STUDIO_CAMERA = { azimuthOffsetRad: 35 * DEG, elevationRad: 18 * DEG, distanceFactor: 1.15 } as const`; `studioEntryView(current: OrbitAngles): OrbitAngles` (azimuth + 35°, elevation 18°). `CameraSystem`, on a change of the store view to `'studio'`, starts a `FeatureTurn` (the existing `advanceTurn` path, `FEATURE_TURN_SECONDS`, cut at once under reduced motion) to `studioEntryView`, and scales the orbit distance by `distanceFactor`; leaving Studio scales it back.

- [x] **Step 1: Write the failing tests.**
  - `dofSettings(30000, 'exhibit', 6378).bokehScale` is 3 times the `'full'` value, and its `focusRange` half.
  - Review Focus 5: `studioTurnRad(0.016, studio)` is `6° × 0.016` in radians (1e-12); 0 under reduced motion, on input, during a turn, or outside Studio; a delta of 2 s gives the 0.1 s value.
  - `stagedDriftRad(a, b)` is the larger, never `a + b`.
  - `studioEntryView({ azimuthRad: 0.2, elevationRad: 0.5 })` is `{ azimuthRad: 0.2 + 35°, elevationRad: 18° }` in radians (1e-12). `advanceTurn` with the reduced-motion flag reaches the Studio pose on the first frame (the existing behaviour, asserted for this pose).
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/render/dof.test.ts src/camera/explore.test.ts` → FAIL.
- [x] **Step 3: Implement** the settings, the turn and the wiring.
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm test` and `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(exhibit): strong depth of field at High and the Studio turn`.

### Task 7: Chapters in Exhibit

**Files:**
- Modify: `src/ui/chapters/chapterModel.ts` (+ `chapterModel.test.ts`), `src/ui/chapters/useChapterPlayer.ts` (+ `useChapterPlayer.test.tsx`), `src/ui/chapters/ChapterBar.tsx` (+ test)

**Interfaces:**
- Consumes: `BeatScene`, `ChapterId`, `applyBeatScene`, `beatDurationS`; `useViewStore` style.
- Produces:
  - `stagedBeatScene(scene: BeatScene, chapterId: ChapterId, style: BodyStyle): BeatScene`: Realistic returns `scene`; Exhibit returns `{ ...scene, view: 'studio' }` for the `overview` chapter, and `scene` otherwise (the stage table then makes `whole` a Lab beat).
  - `useChapterPlayer` applies `stagedBeatScene(beat.scene, pos.chapterId, style)` and computes `viewChanged` on the staged views. A style change while playing re-applies the current beat's staged scene without restarting its timer.
  - The chapter bar shows `<StylizedTag>` in Exhibit (from M2c.2) and no other change.

- [x] **Step 1: Write the failing tests.**
  - `stagedBeatScene(overviewBeat.scene, 'overview', 'exhibit').view` is `'studio'`; a Surface beat stays `'whole'` with its feature; any beat in Realistic is unchanged.
  - Player (fake timers): in Exhibit, starting Earth's chapters sets Explore's view to `'studio'`; after the Overview beats, the Surface beat sets `'whole'` and selects the landmark. Switching to Realistic mid-beat sets `'whole'` and the remaining time of the beat is unchanged (± 1 ms).
  - Every caption of every committed details file is the same in both styles (the caption rule test runs once per style).
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/ui/chapters` → FAIL.
- [x] **Step 3: Implement** the mapping and the player change.
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm test` and `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(chapters): chapters play staged in Exhibit, the Overview in Studio`.

### Task 8: End-to-end tests, goldens and the look (opus)

**Files:**
- Create: `e2e/exhibit-staging.spec.ts`
- Modify: `e2e/golden.spec.ts`, `e2e/layout.spec.ts`, `e2e/quality.spec.ts`; `src/scene/exhibit/staging.ts`, `GlassGlobe.tsx` and `src/styles/explore.css` (look tuning only)
- Assets: `Space_visualizer/Assets/m2c3/`

**Interfaces:**
- Consumes: everything above; the guards and helpers of `fields.spec.ts` and `e2e/holdTimers.ts`.

- [x] **Step 1: Write `e2e/exhibit-staging.spec.ts`** (`jd=2461317.5&pause=1&quality=low`, page-error and shader-error guards):
  1. `?target=mars&explore=1&style=exhibit`: the kicker reads "Exhibit · Lab"; the tabs read Lab, Interior, Fields, Studio; the "Exhibit plaque" region shows "Equatorial radius" with an `[n]` link and "Lit by studio lights, not the Sun."; at least 5 pins show.
  2. Press 5: the kicker reads "Exhibit · Studio"; no pins; the plaque stays. Press S: the kicker reads "Explore · Surface" (Realistic, Review Focus 2).
  3. `?target=mars&explore=1&view=studio`: the Surface tab is checked (Realistic fallback).
  4. `?target=earth&explore=1&view=exploded&style=exhibit`: the kicker reads "Exhibit · Interior" and the layer labels show (4, as the Realistic golden).
  5. `?target=earth&chapter=overview&style=exhibit`, press C: the kicker reads "Exhibit · Studio" while the Overview beat plays.
  6. Reduced motion (`page.emulateMedia({ reducedMotion: 'reduce' })`) in Studio: two canvas screenshots 1 s apart have the same body silhouette (no turn; compare the body's bounding box within 1 px).
  7. Leave with Esc from the Lab: the star sky and the other bodies' labels return.
- [x] **Step 2: The leak test and the level change.** In `quality.spec.ts`, extend the leak loop: enter and leave `?target=earth&explore=1&style=exhibit` at High five times; geometry and texture counts return to the start (Review Focus 1). Add: in the Lab at High press Q three times; no page error; `data-fx` matches the mounted passes (Review Focus 3).
- [x] **Step 3: Run them.** `npx playwright test e2e/exhibit-staging.spec.ts e2e/quality.spec.ts` → all pass. Fix the code, not the assertion, unless it contradicts the spec.
- [x] **Step 4: Goldens.** Add `STAGING_VIEWS` to `golden.spec.ts` (`quality=high&fx=1`, `style=exhibit`, reduced motion): `12-lab-earth`, `12b-lab-mars-pins` (with its pin count), `12c-exploded-earth` (4 labels), `12d-section-jupiter`, `12e-studio-saturn`, `12f-studio-sun`, `12g-fields-earth`, `12h-chapter-earth-overview` (Studio, with the bar), `12i-phone-lab-mars` (390x844). In `layout.spec.ts`, at 390x844: the plaque line, the switch with four tabs and the chapter bar do not overlap each other or the title; at 1280x720 the plaque does not overlap the card. Extend the existing test "three tabs would fit on a phone" to the four Exhibit tabs.
- [x] **Step 5: Screenshot-and-refine loop.** `npx playwright test e2e/golden.spec.ts -g "12"`. Look at each image against the Exhibit look checklist (spec §9, items 1 to 8) and the sael.net bar: the stand as a physical object, the shadow on it, legible dials, the glass rim, the backdrop gradient, the Studio hero framing. Tune the sizes, light intensities, glass and backdrop colours, and repeat. Record each round in the Execution record. Copy the reviewed images to `Assets/m2c3/`.
- [x] **Step 6: A real-GPU look.** Shoot `12-lab-earth`, `12e-studio-saturn` and `12h-chapter-earth-overview` on the dev machine's GPU at High (strong depth of field and refraction are on) with `e2e-perf/look.spec.ts`; copy them to `Assets/m2c3/` with a `-gpu` suffix and check them against items 5 and 6 of the checklist.
- [x] **Step 7: The focused set, in one run.** `npx playwright test e2e/exhibit-staging.spec.ts e2e/exhibit.spec.ts e2e/golden.spec.ts e2e/layout.spec.ts e2e/explore.spec.ts e2e/fields.spec.ts e2e/chapters.spec.ts e2e/quality.spec.ts --workers=3` → all pass. Record the count and the time.
- [x] **Step 8: Commit** `test(e2e): Exhibit staging, nine goldens, layout and the leak test`.

### Task 9: The perf check and the Medium ladder

**Files:**
- Modify: `e2e-perf/perfViews.ts`, `e2e-perf/perf.spec.ts`, `src/render/quality.ts` (`EXHIBIT_MEDIUM_STEP`)

**Interfaces:**
- Produces: `PerfViewId` gains `'exhibit-lab' | 'exhibit-exploded' | 'exhibit-studio'` (`target=earth&explore=1&style=exhibit` with `view=surface`, `view=exploded`, `view=studio`). `t4Applies` (M2c.2, `e2e-perf/perfViews.ts`) becomes `/^(exhibit-)?(explore|chapters)|^exhibit-(lab|exploded|studio)$/`, so T4's 250 ms check in `perf.spec.ts` covers them at High and Medium. `EXHIBIT_MEDIUM_STEP` holds the measured ladder step.

- [x] **Step 0: The T4 rule.** In `e2e-perf/perfViews.test.ts`, add: `t4Applies` is true for `exhibit-lab`, `exhibit-exploded`, `exhibit-studio`, and still false for `exhibit-earth` and `overview`. `npx vitest run e2e-perf` → FAIL, then extend the pattern → PASS.
- [x] **Step 1: Measure.** `npm run perf -- -g "exhibit-lab|exhibit-exploded|exhibit-studio"` on the dev machine (real GPU; nothing else using the browser). Record the frame median and p95, the GPU median, the per-pass medians (and the shadow pass: the `RenderPass` grows by its cost), and the Auto trace.
- [x] **Step 2: E3.** If any view misses E3 at Medium, set `EXHIBIT_MEDIUM_STEP` to 1, measure again, and so on up to 3 (spec §7.3). Keep the first step that meets E3 in all three views. If step 3 still misses, keep 3, record the per-pass numbers and the reason in spec §13, and note that Auto may settle at Low in the Lab.
- [x] **Step 3: E4 and E5.** E4: no frame over 250 ms in the window at High and Medium in the three views. E5: `npm run perf -- -g "earth at medium|explore-surface at medium|chapters at medium|exhibit-earth at medium"`, GPU within 1 ms of the baseline (Refresh check).
- [x] **Step 4: Record** every number in the Execution record and the result in spec §13.
- [x] **Step 5: Commit** `test(perf): Exhibit staging views; Medium keeps ladder step <n>`.

### Task 10: Docs and the vault (M2 closed)

**Files:**
- Modify: `README.md` (keys 5 and S in Explore; `view=studio`; what Lab, Exploded and Studio are)
- Vault: `Architecture/scene.md` (the studio parts, shadows at local scale, the glass), `Architecture/render.md` (`EXHIBIT_PRESETS`, the ladder, the perf numbers), `Architecture/camera.md` (the Studio turn, the stage framing), `Architecture/ui.md` (tabs, kickers, the plaque), `Architecture/state.md` (`'studio'`, `stageOf`), `Handbook/Decision register.md` (0012), [[Changelog]], [[Home]] (spec, plans, assets), [[Start here]] §6 (M2 complete), [[Code quality and requirements]] (the goldens row "Golden views pass the look checklist in both styles" is met; close the M2 line; the "Next" line points to Step 6, the M3 design), [[2026-10-05-m2a1-carry-over]] ("From M2c.3"; mark "chapters in Exhibit mode" done), the program plan's Execution record is left to the controller, and a session note `Sessions/<start date>-session-m2c3.md`.

- [x] **Step 1: Write the notes** in plain, short sentences, with the numbers from Tasks 8 and 9.
- [x] **Step 2: Check the vault links.** Every `[[...]]` added resolves (grep for each name in `Space_visualizer/`).
- [x] **Step 3: Final checks.** `npm test`, `npm run typecheck` → clean. Record the totals.
- [x] **Step 4: Commit** `docs(vault): M2c.3 Exhibit staging; M2 complete`.

---

## Notes from the plan check (2026-11-28)
- Fixed in this plan: the `dateDial` date and its `isoDateUtc` formatter; the plaque radius as `formatKm` writes it ("3,396 km"); no R3F test renderer (pure helpers `createStudioRig`, `placeStudioRig`, `applyStageEnvironment`, `createGlassMesh`, `glassShown`, `applyTransmissionScale`, with the mounts checked end to end); the full `'studio'` rule table; `stageFraming` numbers; the Studio entry pose (Task 6); T4 for the staged views; four tabs, not five; `data-explore-reserved` values; "deprecated, warns" for `PCFSoftShadowMap`.
- The Overview caption "Earth circles the Sun" plays in Studio, where the Sun is hidden: kept, as captions state cited facts (spec §6.6 and §12, call 15).
- Left open: none.

## Execution record

### December 6, 2026

The branch stacks on the reviewed M2c.2 commit `2a313bd`. Its baseline is 1,791 unit tests, 170 focused Chromium cases and the hardware table in [[2026-11-28-m2c2-exhibit-style]]. Tasks 1 to 7 are implemented. The plaque and the relief dial report a measured factor only when the model has loaded. The shape citation is available even if the body details did not load. S preserves the current beat deadline during playback. A reduced-motion Studio entry cuts directly to the pose.

The first seven browser cases passed in 37.8 seconds. Vite excluded fonts in the sibling checkout because its dependencies were linked from the main checkout. Visual and layout verification runs from the main checkout, on the restacked branch with its local assets.

The main checkout passed 42 selected browser cases in 8.6 minutes, including all nine staging captures, Lab quality switching and five-visit resource cleanup. The first Intel UHD run passed six cases. At fixed Medium, Lab, Exploded and Studio measured 11.12, 12.13 and 11.26 ms median GPU time. The 16.7 ms frame medians met the target in all three views. Auto and the full High/Medium sweep remain open. Full-suite checkboxes remain open where the task also requires the final staging unit run.

Continue Task 8 with the High glass glare, cutaway shadow geometry and Saturn ring lighting. Review the separate phone camera changes before recording final images. [[2026-12-06-session-m2c3]]

### December 7 visual review

Reviewed the nine Chromium captures and three Intel UHD captures in `Assets/m2c3/`. The staged captures and the phone Saturn framing test passed together (10 cases in 4.1 minutes). The stand and dials are visible in Lab, the exploded layers and Jupiter section clear the stand, and the Studio chapter bar clears Earth. Saturn’s ring fits the frame on both renderers. The Earth Lab view faces the dark Pacific hemisphere, where most land contrast is near the top of the globe. The Americas are visible in the Studio chapter.

### December 8 verification

Before the context-restoration fix, the branch passed 1,846 unit tests in 37.59 seconds, typecheck and the production build. The eight-file Chromium run passed all 185 cases in 32.0 minutes. It covers staged views, layout, camera framing, resource cleanup, chapters, fields and the earlier goldens.

**Intel UHD, Direct3D 11.** Each fixed-quality sample covers six seconds after a six-second warm-up. All three Medium views met E3 at ladder step 0, with the 1,024-pixel shadow map and Fresnel glass. The table reports actual scene submissions as well as animation callbacks. On High, GPU work takes several refresh intervals per scene frame.

| View | Level | GPU median (ms) | Callback median / p95 (ms) | Longest scene submission gap (ms) | Timer disabled, longest gap (ms) |
|---|---|---:|---:|---:|---:|
| Lab | High | 72.94 | 16.7 / 57.2 | 120.0 | 99.6 |
| Lab | Medium | 11.92 | 16.7 / 18.0 | 22.3 | 19.0 |
| Exploded | High | 81.40 | 16.7 / 71.1 | 133.4 | 85.0 |
| Exploded | Medium | 13.79 | 16.6 / 18.0 | 18.8 | 21.3 |
| Studio | High | 70.32 | 16.6 / 58.6 | 148.5 | 85.0 |
| Studio | Medium | 12.63 | 16.7 / 18.0 | 18.8 | 18.5 |

Before pacing, Lab and Studio High had eight and nine animation callbacks above 250 ms. The GPU timer recorded median work of 68.54 and 66.56 ms. High staging now fences submitted work when the timer is available as well as when it is missing. Skipped draws contribute no GPU sample. The repeat had zero callbacks and zero submission gaps above 250 ms in all six High and Medium cases (E4). Low GPU medians were 7.90, 8.39 and 8.57 ms for Lab, Exploded and Studio.

**Median GPU time by pass, in milliseconds.** Scene time includes shadows. Medium combines the rays, flare, exposure and tone mapping into one pass.

| View | Level | Scene | Bloom | Rays and flare | Streak | DOF, exposure and tone mapping | Colour and grain | Copy |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Lab | High | 12.83 | 9.47 | 6.95 | 17.10 | 23.16 | 7.46 | 0.95 |
| Lab | Medium | 4.62 | 2.47 | 1.31 | — | — | 1.15 | 0.62 |
| Exploded | High | 21.08 | 7.81 | 5.80 | 14.88 | 20.11 | 6.30 | 0.87 |
| Exploded | Medium | 6.44 | 2.51 | 1.27 | — | — | 1.12 | 0.59 |
| Studio | High | 11.53 | 7.55 | 5.64 | 14.75 | 19.18 | 6.01 | 0.87 |
| Studio | Medium | 4.90 | 2.53 | 1.30 | — | — | 1.17 | 0.60 |

Auto finished at Medium in every 45-second trace (samples every 0.5 s). Lab held High for 5 samples, Medium for 29, High for 10 and Medium for 46. Exploded held High for 5 and Medium for 85. Studio held High for 5, Medium for 45, High for 10 and Medium for 30.

E5 controls at Medium measured 13.88 ms GPU for Realistic Earth, 12.89 ms for Explore Surface and 12.21 ms for Chapters. The differences from H2 were −0.18, +0.28 and +0.24 ms, within the 1 ms tolerance. Exhibit Earth measured 13.69 ms, compared with 14.21 ms in the M2c.2 repeat.

The final resource review found that a WebGL context restore discarded the room environment pixels. Staging now regenerates the reflection map and disposes the old target. A real context-loss/restore test passed in Chromium (7.2 seconds). The final unit run passed 1,847 tests across 176 files in 29.34 seconds. The production build and typecheck passed.

The final refresh audit confirmed the M2c.2 material and model-loading interfaces, the chapter inset in stage framing, and the style-specific view routing. Exhibit chapters are closed in the carry-over register. Browser coverage includes entering and leaving the stage, switching styles, cutaways, field routing and mobile chapter framing.
