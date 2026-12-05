---
title: M2c.2 Exhibit style in the app — Implementation Plan
date: 2026-11-28
status: implemented and verified locally (program Step 4)
milestone: M2c.2 (program Step 4)
tags: [plan, m2c, exhibit, render, ui]
---

# M2c.2 Exhibit style in the app Implementation Plan

Back to [[Home]] · Spec: [[2026-11-28-m2c-exhibit-design]] (§5, §7, §8, §9) · Program: [[2026-11-27-next-ten-steps]] (Step 4) · Follows [[2026-11-28-m2c1-stylized-data]] · Decisions: [[0011-exhibit-stylized-models]], [[0012-exhibit-staging-showroom]] · Architecture: [[scene]], [[state]], [[ui]], [[render]] · Handbook: [[Rules]], [[Methodology]]

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the Exhibit button comes alive: `style=exhibit`, key S or the control switch every body to its faceted, palette-coloured model from M2c.1, labelled **Stylized**, with Explore, pins, Fields, chapters and the Tour still working, and old links still opening in Realistic.

**Architecture:** `viewStore.style` holds the style. An `exhibitStore` loads each body's model file once (like `detailsStore`). A pure `src/core/exhibit/mesh.ts` turns a decoded model into non-indexed position and colour arrays, and gives the model's radius at a latitude and longitude for the pins. `BodyMesh` swaps its geometry and material when the style is Exhibit; `StylizedMaterial` is built with `createBodyMaterial`, so the Explore cut, dimming, eclipse light and log depth come for free. The UI adds a Stylized tag, an "Exhibit model (stylized)" list in the drawer (always present, so citation numbers never move), and the Style buttons.

**Tech Stack:** the existing stack (TypeScript strict, React 19, React Three Fiber 9, three 0.186, postprocessing 6.39.5, Zustand, Zod 4, Vitest with globals off, Testing Library, Playwright on SwiftShader; `npm run perf` on the real GPU). No new dependencies.

**Spec:** `Space_visualizer/Specs/2026-11-28-m2c-exhibit-design.md`, §5 (with §7.2 E1, E2, E5, §8 and §9). Executors read both.

**Branch:** `m2c2-exhibit-style`, created in place from `m2c1-stylized-data`. Not pushed; no PR (program Ruling P3).

## Global Constraints
- Every rule in [[Rules]] holds. **No value is read from a stylized model.** Every number shown keeps its citation; the relief factor is shown as "Relief ×k" and is ours.
- URL: `style=exhibit` sets Exhibit; `style=realistic`, no `style` or any other value gives Realistic. Every other parameter keeps its meaning (program Review Focus 3).
- Key **S** (and `s`) toggles the style anywhere, also in Explore; it follows the existing key rules (not while typing, not with Ctrl, Cmd or Alt, not on auto-repeat) and, like every key, it pauses playing chapters and stops the Tour.
- Look constants (illustrative, in `src/scene/materials/illustrative.ts`): `EXHIBIT_LOOK = { rimStrength: 0.35, rimPower: 3, rimLift: 0.3 }`; the rim term is `rimStrength × (1 − n·v)^rimPower × max(n·l + rimLift, 0)`. The look loop (Task 8) may tune the numbers; changes go in the Execution record and spec §13.
- In Exhibit: Earth's cloud shell hidden; Venus's cloud deck and atmosphere shell hidden; Earth's and Mars's atmosphere shells, the rings and the Sun's corona kept.
- Copy, exactly (spec §8): "Realistic", "Exhibit", "Stylized", "Exhibit model (stylized)", "Stylized relief", "Stylized colours", "No stylized model", "Exhibit style: a stylized model built from official data. No value is read from it." Tag title: "Stylized model built from official data. Shapes and colours are simplified; relief ×k." (the relief clause only when k is not null). Button titles: "Official NASA/USGS/STScI imagery (key S)" and "Stylized models built from official elevation and colour data (key S)". Hint line gains "S style".
- Perf (spec §7.2): E1 Auto settles at Medium in `exhibit-earth`, `exhibit-explore-surface`, `exhibit-chapters`; E2 GPU median at most 14 ms and frame median 16.7 ms at Medium in `exhibit-earth` and `exhibit-explore-surface`; E5 Realistic views within 1 ms GPU of the H2 numbers.
- Windows: `npm test` and `npm run typecheck` from PowerShell. Never two Playwright runs at once (the perf run included); `--workers=3` for the big sets. Never stop processes by name.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Stage files by name. The vault is updated in the same piece of work. Plain, short sentences.

## Review Focus
1. **The style changes while a model is loading, or a model file fails** (a fast S S, a slow network, a 404 on one file). Expected: the body shows the flat placeholder icosphere until its model is ready; a late response never swaps a body back after the style returned to Realistic; a failed body keeps the placeholder and its drawer says "No stylized model"; no page error. Pinned in Task 2 (store: `load` twice runs one fetch; a 404 gives `missing`; a non-JSON 200 gives `error`), Task 4 (`bodyGeometryChoice`: Realistic with a loading entry gives the sphere; a `missing` entry in Exhibit gives the placeholder), Task 6 (`exhibitListState` gives "No stylized model" for `missing` and `error`) and Task 8 (e2e 7).
2. **Switching style in Explore mid-transition, mid-chapter or with a pin card open.** Expected: the view, the selected feature, the chapter position and the camera stay; only the body's look changes; S pauses playing chapters like any key. Pinned in Task 1 (hotkey test: S while chapters play pauses them and toggles the style; S in Explore keeps `exploreStore.view` and `selectedFeatureId`) and Task 8 (e2e: S on Mars Surface with a card open keeps the card).
3. **Pins on raised or sunken terrain** (Olympus Mons, Hellas, Mauna Loa with Earth's large k). Expected: each dot sits on the stylized surface, not under it or floating far above; its facing still fades at the limb. Pinned in Task 2 (`exhibitRadiusAt` at a vertex equals 1 + k·h/R within 1e-9, and inside a face it lies between the face's vertex radii) and Task 5 (`pinPoints` with `radiusAt` returning 1.05 scales `offsetWorld` by 1.05; `pinRadiusAt` is undefined in Realistic).
4. **Citation numbers across the style switch** (a header chip's `[n]`, a Sources item, a chapter caption). Expected: every number is the same in both styles, and the drawer's Exhibit lines cite the elevation and colour sources. Pinned in Task 6 (`citationModel` for Venus is equal in Realistic and Exhibit; its order holds `usgs-venus-magellan-topography` after the rings ids and before the live source; the chapter caption numbers for Mars are unchanged).
5. **Phone and keyboard** (390x844). Expected: the Stylized tag fits under the headline without overlapping the chips or the control panel; the Style buttons are reachable by Tab and show `aria-pressed`; the golden `11i-phone-exhibit-mars` and a `layout.spec.ts` overlap check pass. Pinned in Task 7 (ControlPanel test) and Task 8 (layout and golden).

---

## File Structure
| File | Responsibility |
|---|---|
| `src/state/viewStore.ts`, `src/state/urlParams.ts`, `src/ui/hotkeys.ts` | `style`, `style=`, key S |
| `src/state/exhibitStore.ts` (new) | Load and decode model files; `useExhibitModel` |
| `src/core/exhibit/mesh.ts` (new) | Mesh arrays, the placeholder, `exhibitRadiusAt` |
| `src/scene/materials/StylizedMaterial.tsx` (new), `chunks.ts`, `illustrative.ts` | The flat-shaded shader; the documented header contract; `EXHIBIT_LOOK` |
| `src/scene/BodyMesh.tsx`, `src/scene/materials/BodyMaterial.tsx` | Geometry and material swap; what Exhibit hides |
| `src/scene/surface/pinAnchors.ts`, `FeaturePins.tsx` | Pins on the stylized surface |
| `src/ui/StylizedTag.tsx` (new), `Header.tsx`, `explore/ExploreOverlay.tsx`, `FactsDrawer.tsx`, `imagery.ts`, `citations.ts` | The tag, the drawer lists, the notes, the citation order |
| `src/ui/ControlPanel.tsx`, `src/styles/app.css` | The Style buttons |
| `e2e/exhibit.spec.ts` (new), `e2e/golden.spec.ts`, `e2e/layout.spec.ts`, `e2e-perf/perfViews.ts`, `e2e-perf/perf.spec.ts` | End-to-end, goldens, layout, perf views |
| `README.md`, vault notes | Controls, URL, architecture, history |

---

## Refresh check (before Task 1)
- [x] M2c.1's Execution record: the final names in `src/core/exhibit/` (`exhibitSphere`, `decodeInt16`, `decodeUint8`, `ExhibitModelSchema`, `ExhibitRefSchema`) and the committed `exhibit` refs in `bodies.json`. Adjust the Interfaces below if they differ.
- [x] H2's changes to `src/ui/ControlPanel.tsx` (the interim `aria-disabled` Exhibit button and its test) and `src/ui/hotkeys.ts` (now UTF-8, and any change to the pause rule). Task 7 replaces the interim button; Task 1 adds S to the converted file.
- [x] H2's changes to `src/scene/BodyMesh.tsx`, `useSunFx`, the presets in `src/render/quality.ts` (the Sun-in-view work) and `e2e-perf/perfViews.ts` (new views or a composer-only GPU measure). Use H2's measure for E2 and E5.
- [x] The carry-over after H2's triage: fold every item labelled "move to M2c" that touches the files above into the owning task, and list them in the Execution record. Known: the Control panel item (Realistic has no handler; the Exhibit title is hidden) → Task 7; the `FRAG_HEADER` contract is undocumented → Task 3.
- [x] Record `npm test` and the focused end-to-end count at the start, and the H2 `npm run perf` numbers for `earth`, `explore-surface` and `chapters` at Medium (the E5 baseline).

### Task 1: The style in the state, the URL and key S

**Files:**
- Modify: `src/state/viewStore.ts` (+ `viewStore.test.ts`), `src/state/urlParams.ts` (+ `urlParams.test.ts`), `src/ui/hotkeys.ts` (+ `hotkeys.test.ts`)

**Interfaces:**
- Produces:
  - `export type BodyStyle = 'realistic' | 'exhibit'`; `ViewState.style: BodyStyle` (default `'realistic'`), `setStyle(style: BodyStyle): void`, `toggleStyle(): void`.
  - `parseBodyStyle(s: string | null): BodyStyle | undefined` (only the two values).
  - `UrlOverrides.style?: BodyStyle`; `applyUrlOverrides` calls `setStyle` before the target and Explore are applied.
  - `HotkeyAction` gains `'style'`; `KEYS` maps `s` and `S` to it; it is allowed in Explore; `useHotkeys` calls `toggleStyle()`.

- [x] **Step 1: Write the failing tests.**
  - `toggleStyle()` twice returns to `'realistic'`.
  - `parseUrlOverrides('?style=exhibit').style` is `'exhibit'`; `?style=Exhibit` and `?style=foo` give `undefined`; `?target=mars&explore=1&view=exploded` gives no `style` and, applied, leaves `style` `'realistic'` (old link).
  - `hotkeyAction({ key: 's', … })` is `'style'` in and out of Explore; with `ctrlKey` it is null.
  - Review Focus 2: with Mars chapters playing in Explore on Surface with a feature selected, pressing S pauses the chapters, sets `style` to `'exhibit'`, and keeps `view` `'whole'` and `selectedFeatureId`.
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/state/viewStore.test.ts src/state/urlParams.test.ts src/ui/hotkeys.test.ts` → FAIL.
- [x] **Step 3: Implement** the store fields, the parser and the key.
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(state): the Exhibit style in the store, style= links and key S`.

### Task 2: The model store and the mesh arrays

**Files:**
- Create: `src/state/exhibitStore.ts`, `exhibitStore.test.ts`, `src/core/exhibit/mesh.ts`, `mesh.test.ts`

**Interfaces:**
- Consumes: `exhibitSphere`, `faceAt`, `EXHIBIT_VERTEX_COUNT`, `EXHIBIT_FACE_COUNT`, `decodeInt16`, `decodeUint8`, `ExhibitModelSchema` (M2c.1 Task 1); `Body.exhibit`; `formatIssues`.
- Produces:
  - `interface ExhibitModel { bodyId: string; heightsM: Int16Array | null; faces: Uint8Array; palette: readonly string[]; noDataIndex: number | null; reliefExaggeration: number | null }`; `decodeExhibitModel(file: ExhibitModelFile): ExhibitModel`.
  - `type ExhibitEntry = { status: 'loading' } | { status: 'ready'; model: ExhibitModel } | { status: 'missing' } | { status: 'error'; message: string }`.
  - `useExhibitStore` with `entries: Record<string, ExhibitEntry>` and `load(body: Body, fetchImpl?: typeof fetch): Promise<void>` (one fetch per body; no `body.exhibit` gives `missing`; URL `${import.meta.env.BASE_URL}data/${body.exhibit.file}`; 404 `missing`; other HTTP errors, a parse failure or a `bodyId` mismatch give `error` naming the body).
  - `useExhibitModel(body: Body, enabled: boolean): ExhibitEntry | undefined` (starts the load only when `enabled`).
  - In `mesh.ts`: `interface MeshArrays { positions: Float32Array /* 9 per face, equatorial radii, poles on +Z */; colours: Float32Array /* linear RGB, 9 per face */ }`; `exhibitMeshArrays(model: ExhibitModel, radiusKm: number): MeshArrays` (vertex radius 1 + k × h / (radiusKm × 1000); k = 1 when null); `placeholderMeshArrays(colourHex: string): MeshArrays` (the undisplaced sphere in one colour); `exhibitRadiusAt(model: ExhibitModel, radiusKm: number, latDeg: number, lonDegE: number): number` (`faceAt` on the level-5 sphere, then the barycentric radius).

- [x] **Step 1: Write the failing tests.**
  - Store (stubbed `fetch`): `load` twice while loading calls `fetch` once; 404 gives `missing`; a body without `exhibit` gives `missing` without a fetch; a 200 with `"x"` gives `error` with the body id in the message; a valid fixture gives `ready` with 20,480 faces.
  - Mesh: `exhibitMeshArrays` on a model with all heights 0 gives every position at length 1 (1e-6) and 184,320 floats (20,480 × 9); with all heights 1,000 m, k = 2 and R = 1,000 km, every length is 1.002; a face with palette index 3 has the three vertex colours of `palette[3]` in linear RGB.
  - `exhibitRadiusAt` at vertex 0 (the north pole) equals 1 + k·h0/R (1e-9); at a face centroid it lies between the face's smallest and largest vertex radius; for 200 random directions it never returns NaN.
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/state/exhibitStore.test.ts src/core/exhibit/mesh.test.ts` → FAIL.
- [x] **Step 3: Implement** the store (the `detailsStore` pattern) and the mesh helpers.
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(exhibit): load the model files and build their mesh arrays`.

### Task 3: The stylized material

**Files:**
- Create: `src/scene/materials/StylizedMaterial.tsx`, `stylizedMaterial.test.ts`
- Modify: `src/scene/materials/chunks.ts` (document the header contract), `src/scene/materials/illustrative.ts` (`EXHIBIT_LOOK`)

**Interfaces:**
- Consumes: `createBodyMaterial`, `useBodyUniforms`, `FRAG_OUTRO`, `FRAG_OUTRO_NO_TONEMAP`, `cinematicFill`, `eclipseLight`, `surfacePoint`, `surfaceNormal`.
- Produces:
  - A comment block above `FRAG_HEADER` in `chunks.ts` that states the contract: a custom vertex shader must write `vUnit` (the object-space point in equatorial radii before flattening), `vUv` and `vPlane`, and include the log-depth chunks.
  - `STYLIZED_VERTEX` (a custom attribute **`aColor`** → `varying vec3 vColor`, plus the contract varyings; the material leaves `vertexColors` off, so three never declares `color` and there is no clash), `STYLIZED_FRAGMENT` (face normal `normalize(cross(dFdx(p), dFdy(p)))` with `p = surfacePoint(vUnit)`, flipped to face outward; Lambert × `eclipseLight(p)` × `uSunIntensity`; `cinematicFill`; the rim term of `EXHIBIT_LOOK` on the geometric normal `surfaceNormal(normalize(vUnit))`), `STYLIZED_SUN_FRAGMENT` (unlit `vColor × 2.2`, `FRAG_OUTRO_NO_TONEMAP`).
  - `createStylizedMaterial(kind: 'lit' | 'sun'): ShaderMaterial`; `<StylizedMaterial body bodies />` (calls `useBodyUniforms`).

- [x] **Step 1: Write the failing tests** (string and construction checks, as `createBodyMaterial.test.ts` does).
  - `createStylizedMaterial('lit')` has `vertexColors` false, a vertex shader that declares `attribute vec3 aColor` and writes `vUnit`, `vUv` and `vPlane`, and a fragment shader that wraps `main` for Explore (it contains `svBodyMain` and `uClip`) and uses `dFdx` and `eclipseLight`.
  - The rim constants in the fragment equal `EXHIBIT_LOOK` (`0.350`, `3.0`, `0.300`).
  - `createStylizedMaterial('sun')` is not tone mapped (`toneMapped` false) and has no `eclipseLight`.
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/scene/materials/stylizedMaterial.test.ts` → FAIL.
- [x] **Step 3: Implement** the material and the documentation comment.
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(scene): a flat-shaded stylized body material with a soft rim light`.

### Task 4: Bodies in Exhibit

**Files:**
- Create: `src/scene/exhibitBody.ts`, `exhibitBody.test.ts`
- Modify: `src/scene/BodyMesh.tsx`, `src/scene/materials/BodyMaterial.tsx`

**Interfaces:**
- Consumes: Tasks 1 to 3.
- Produces:
  - `exhibitGeometry(arrays: MeshArrays): BufferGeometry` (non-indexed, `position` and `aColor` attributes, a bounding sphere of radius 1 + max lift).
  - `bodyGeometryChoice(style: BodyStyle, entry: ExhibitEntry | undefined): 'sphere' | 'placeholder' | 'model'` (pure, in `src/scene/exhibitBody.ts`): Realistic gives `'sphere'`; Exhibit gives `'model'` for a `ready` entry and `'placeholder'` otherwise.
  - `BodyMesh`: `const style = useViewStore((s) => s.style)`; `const entry = useExhibitModel(body, style === 'exhibit')`; it switches on `bodyGeometryChoice(style, entry)`: the sphere and the body's own material, or the placeholder (one per display colour, memoised) or the model's geometry with `<StylizedMaterial>`. The geometry is disposed when it is replaced.
  - `exhibitHides(body: Body, style: BodyStyle): { clouds: boolean; atmosphere: boolean }` in `BodyMaterial.tsx`: Exhibit hides Earth's clouds and Venus's atmosphere; Realistic hides nothing (Venus's radar rule stays). `BodyExtras` reads it.

- [x] **Step 1: Write the failing tests.**
  - `exhibitHides(earth, 'exhibit')` is `{ clouds: true, atmosphere: false }`; `(venus, 'exhibit')` `{ clouds: false, atmosphere: true }`; `(mars, 'exhibit')` `{ false, false }`; any body in Realistic `{ false, false }`.
  - `exhibitGeometry` has 61,440 vertices and an `aColor` attribute of item size 3.
  - Review Focus 1: `bodyGeometryChoice('realistic', e)` is `'sphere'` for every entry kind; `('exhibit', undefined | loading | missing | error)` is `'placeholder'`; `('exhibit', ready)` is `'model'`. The mounted swap itself is checked end to end (Task 8, tests 1, 3 and 7), because the repo has no R3F test renderer and this plan adds no dependency.
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/scene/exhibitBody.test.ts src/scene/materials` → FAIL.
- [x] **Step 3: Implement** the swap and the hide rules.
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm test` and `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(scene): bodies draw their stylized model in Exhibit`.

### Task 5: Pins on the stylized surface, and Explore in Exhibit

**Files:**
- Modify: `src/scene/surface/pinAnchors.ts` (+ `pinAnchors.test.ts`), `src/scene/surface/FeaturePins.tsx` (+ `FeaturePins.test.tsx`), `src/ui/explore/ExploreOverlay.test.tsx`

**Interfaces:**
- Consumes: `exhibitRadiusAt` (Task 2), `useExhibitStore`, `useViewStore`.
- Produces:
  - `pinPoints(pins, orientation, flattening, toCameraWorld, distanceRadii, radiusAt?: (latDeg: number, lonDegE: number) => number)`: `offsetWorld` is scaled by `radiusAt(lat, lon)` (default 1); the facing normal is unchanged.
  - `pinRadiusAt(style: BodyStyle, entry: ExhibitEntry | undefined, body: Body): ((latDeg: number, lonDegE: number) => number) | undefined` (pure, in `pinAnchors.ts`): `undefined` in Realistic or without a ready model; else `(lat, lon) => exhibitRadiusAt(model, body.shape.equatorialRadiusKm, lat, lon)`.
  - `FeaturePinProjector` passes `pinRadiusAt(style, entry, body)` as the sixth argument. The wiring is checked end to end (Task 8, test 5).

- [x] **Step 1: Write the failing tests.**
  - Review Focus 3: `pinPoints` with `radiusAt = () => 1.05` gives `offsetWorld` 1.05 times the default for three pins (1e-12) and the same `facing` values.
  - `pinRadiusAt('realistic', ready, mars)` and `pinRadiusAt('exhibit', loading, mars)` are `undefined`; `pinRadiusAt('exhibit', ready, mars)` returns a function whose value at a vertex equals `exhibitRadiusAt` there.
  - `ExploreOverlay` in Exhibit on Mars shows the same tabs, the strip and the Surface pins list as in Realistic (Explore needs no special case).
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/scene/surface src/ui/explore/ExploreOverlay.test.tsx` → FAIL.
- [x] **Step 3: Implement** the parameter and the wiring.
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(explore): pins sit on the stylized surface`.

### Task 6: The Stylized tag, the drawer and the citation order

**Files:**
- Create: `src/ui/StylizedTag.tsx`, `StylizedTag.test.tsx`
- Modify: `src/ui/imagery.ts` (+ `imagery.test.ts`), `src/ui/citations.ts` (+ `citations.test.ts`), `src/ui/FactsDrawer.tsx` (+ `FactsDrawer.test.tsx`), `src/ui/Header.tsx` (+ test), `src/ui/explore/ExploreOverlay.tsx`, `src/ui/chapters/ChapterBar.tsx`, `src/styles/app.css`

**Interfaces:**
- Consumes: `Body.exhibit`; `useViewStore` style.
- Produces:
  - `ImageryLine` is unchanged. A new type `interface ExhibitLine { label: 'Stylized relief' | 'Stylized colours'; sourceId: string | null; derivation: string; illustrative: boolean }` (only the Sun's colour line has `sourceId: null` and `illustrative: true`).
  - `exhibitLines(body: Body): ExhibitLine[]`: "Stylized relief" (when the ref has an elevation citation) and "Stylized colours", with the ref's derivation sentences; `[]` without a ref.
  - `exhibitListState(body: Body, style: BodyStyle, entry: ExhibitEntry | undefined): 'lines' | 'none'`: `'none'` when the body has no ref, or in Exhibit when the entry is `missing` or `error` (spec §5.2, §5.4); `'lines'` otherwise (Realistic never loads the files, so it shows the ref's lines).
  - `radarShown(body, venusRadar, style?: BodyStyle)`: false in Exhibit. So in Exhibit the header hides "Radar view · not visible light", the drawer hides the radar toggle, and `illustrativeNotes` does not return the radar note early.
  - `illustrativeNotes(body, { venusRadar?, parent?, style? })`: with `style: 'exhibit'` it starts with "Exhibit style: a stylized model built from official data. No value is read from it.", then the ref's `noData` sentence when present, then (unchanged) the other notes; Venus's cloud-deck note is left out in Exhibit (the deck is hidden).
  - `citationOrder(body)` adds `body.exhibit?.elevation?.sourceId` and `body.exhibit?.colour.sourceId ?? undefined` right after the rings ids (both styles).
  - `<StylizedTag body />`: renders nothing in Realistic; in Exhibit a `<p className="stylized-tag">Stylized</p>` with the title of the Global Constraints. Used under the header headline, beside the Explore kicker, and in the chapter bar.
  - Drawer: under the Imagery list, a sub-heading "Exhibit model (stylized)" and, by `exhibitListState` (the entry read from `useExhibitStore`), either the list of `exhibitLines(body)`, each with a "stylized" tag (the markup of the "illustrative" tag) and a `cite(sourceId)` only when `sourceId` is not null, or the line "No stylized model".

- [x] **Step 1: Write the failing tests.**
  - `exhibitLines(mars)` (real catalogue) has two lines with the MOLA and Viking source ids and "relief ×" followed by the committed k; `exhibitLines(sun)` has one line with `sourceId` null.
  - Review Focus 4: `citationModel(realCatalog(), venus).numbers` is the same map whichever style the store holds; the order has `usgs-venus-magellan-topography` after the rings ids and before the live source; the Mars chapter captions' `[n]` numbers (from `chapterModel.test.ts`'s data) are unchanged.
  - `StylizedTag`: nothing in Realistic; in Exhibit the text "Stylized" and a title containing "relief ×" for Mars and not for Jupiter.
  - Drawer: in Realistic the "Exhibit model (stylized)" list shows for Mars with two `[n]` links; in Exhibit the notes start with "Exhibit style: a stylized model…"; Uranus in Exhibit shows "Grey: latitudes Hubble could not see."; the Sun's colour line has no `[n]` and an "illustrative" tag.
  - `exhibitListState`: a body without a ref gives `'none'`; Mars in Exhibit with a `missing` or `error` entry gives `'none'` and the drawer shows "No stylized model"; Mars in Realistic with no entry gives `'lines'`.
  - Venus in Exhibit with `venusRadar` true: `radarShown` is false, the drawer has no radar toggle, the header has no radar tag, and the notes start with the Exhibit note.
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/ui` → FAIL. Then grep the tests and e2e specs for Venus citation numbers (`grep -rn "venus" src e2e | grep -E "\[[0-9]+\]|numbers"`): every hard-coded number after the rings moves up by one; list each assertion changed in the Execution record.
- [x] **Step 3: Implement** the helpers, the component, the drawer list and the CSS (`.stylized-tag`: a hairline pill in the cyan interaction colour, small caps, monospace; it must not change the header's height in Realistic).
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm test` and `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(ui): the Stylized tag and the Exhibit model lines in the drawer`.

### Task 7: The Style control

**Files:**
- Modify: `src/ui/ControlPanel.tsx` (+ `ControlPanel.test.tsx`), `README.md` (controls: S; URL: `style=`)

**Interfaces:**
- Consumes: `style`, `setStyle` (Task 1).
- Produces: the Style group's two buttons, `aria-pressed={style === 'realistic'}` and `aria-pressed={style === 'exhibit'}`, `onClick` to `setStyle`, the titles of the Global Constraints; the hint line ends with "· S style". The H2 interim `aria-disabled` and its test are removed.

- [x] **Step 1: Write the failing tests.** Clicking "Exhibit" sets the style and flips both `aria-pressed` values; clicking "Realistic" sets it back; neither button is disabled or `aria-disabled`; both titles end with "(key S)"; the hint contains "S style"; Tab reaches both buttons.
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/ui/ControlPanel.test.tsx` → FAIL.
- [x] **Step 3: Implement** the buttons and the README lines.
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(ui): the Style control switches Realistic and Exhibit`.

### Task 8: End-to-end tests, goldens and the look (opus)

**Files:**
- Create: `e2e/exhibit.spec.ts`
- Modify: `e2e/golden.spec.ts`, `e2e/layout.spec.ts`, `src/scene/materials/illustrative.ts` and `src/styles/app.css` (look tuning only)
- Assets: `Space_visualizer/Assets/m2c2/`

**Interfaces:**
- Consumes: everything above; the page-error and shader-error guards of `fields.spec.ts`; `e2e/holdTimers.ts`.

- [x] **Step 1: Write `e2e/exhibit.spec.ts`** (`jd=2461317.5&pause=1&quality=low`):
  1. `?target=mars&style=exhibit`: the "Exhibit" button has `aria-pressed="true"`; the header shows "Stylized"; no page or shader error.
  2. `?target=mars`: Realistic is pressed and there is no "Stylized" text (old link).
  3. Press S: Exhibit is pressed; press S again: Realistic.
  4. `?target=mars&style=exhibit`, press F: the drawer shows "Exhibit model (stylized)" with two `[n]` links, and the note "Exhibit style: a stylized model built from official data. No value is read from it."
  5. `?target=mars&explore=1&style=exhibit`: at least 5 pins show; click one, the card opens; press S: the card stays open and Realistic is pressed (Review Focus 2).
  6. `?target=earth&chapter=overview&style=exhibit`: press C; the bar plays and shows "Stylized".
  7. `?target=venus&style=exhibit` with the Venus model route answering 404: no page error, and the drawer says "No stylized model" (Review Focus 1).
- [x] **Step 2: Run it.** `npx playwright test e2e/exhibit.spec.ts` → all pass. If a step fails, fix the code, not the assertion, unless the assertion contradicts the spec.
- [x] **Step 3: Goldens.** Add `EXHIBIT_VIEWS` to `golden.spec.ts`, each the matching Realistic golden URL plus `&style=exhibit`, at `quality=high&fx=1` with reduced motion: `11-exhibit-mars` (from `0-mars`), `11b-exhibit-earth` (from `1-earth-terminator`), `11c-exhibit-moon` (from `6-moon-quarter`), `11d-exhibit-venus` (`target=venus&dist=30000&azSun=60&el=10`), `11e-exhibit-jupiter` (`target=jupiter&dist=400000&azSun=50&el=10`), `11f-exhibit-saturn` (from `2b-saturn-equinox`), `11g-exhibit-sun` (from `3-sun`), `11h-exhibit-overview` (from `4-overview`), `11i-phone-exhibit-mars` (390x844), `11j-exhibit-mars-surface` (from `8-mars-surface`, with its pin count). Each asserts the "Stylized" tag is visible. In `layout.spec.ts`, at 390x844 and 1280x720, the Stylized tag does not overlap the chips, the control panel or the drawer.
- [x] **Step 4: Screenshot-and-refine loop.** `npx playwright test e2e/golden.spec.ts -g "11"`. Look at each image against the Exhibit look checklist (spec §9, items 1 to 4 and 8) and the sael.net bar. Tune `EXHIBIT_LOOK` and the tag's CSS, then repeat. Record each round's change in the Execution record. Copy the reviewed images to `Assets/m2c2/`.
- [x] **Step 5: Realistic is unchanged.** `npx playwright test e2e/golden.spec.ts --grep-invert "exhibit"` → pass (this leaves out the new `11…-exhibit-…` goldens); compare the images with the copies in `Assets/` by eye.
- [x] **Step 6: The focused set, in one run.** `npx playwright test e2e/exhibit.spec.ts e2e/golden.spec.ts e2e/layout.spec.ts e2e/explore.spec.ts e2e/features.spec.ts e2e/chapters.spec.ts e2e/quality.spec.ts --workers=3` → all pass. Record the count and the time.
- [x] **Step 7: Commit** `test(e2e): Exhibit style, ten goldens and the layout check`.

### Task 9: The perf check

**Files:**
- Create: `e2e-perf/perfViews.test.ts`
- Modify: `e2e-perf/perfViews.ts`, `e2e-perf/perf.spec.ts`, `vite.config.ts` (Vitest `include` gains `'e2e-perf/**/*.test.ts'`)

**Interfaces:**
- Produces:
  - `PerfViewId` gains `'exhibit-earth' | 'exhibit-overview' | 'exhibit-explore-surface' | 'exhibit-chapters'`, with the URLs of `earth`, `overview`, `explore-surface` and `chapters` plus `&style=exhibit`.
  - `t4Applies(id: PerfViewId): boolean` = `/^(exhibit-)?(explore|chapters)/.test(id)` (M2c.3 extends it); `autoRecordedOnly(id: PerfViewId): boolean` = `id` is `sun`, `overview` or `exhibit-overview`. `perf.spec.ts:47` uses `t4Applies(view.id)` in place of `view.id.startsWith('explore') || view.id === 'chapters'`, and `perf.spec.ts:172` uses `!autoRecordedOnly(view.id)` in place of `view.id !== 'sun' && view.id !== 'overview'`.

- [x] **Step 1: Add the views and the rules.** `perfViews.test.ts`: `t4Applies` is true for `explore-surface`, `chapters`, `exhibit-explore-surface`, `exhibit-chapters`, and false for `earth`, `overview`, `exhibit-earth`; `autoRecordedOnly` is true for `sun`, `overview`, `exhibit-overview` only. `npx vitest run e2e-perf` → FAIL, then implement → PASS. Then `npm run perf -- -g "exhibit"` on the dev machine (real GPU; nothing else using the browser). Expected: E1 Auto ends at `medium` (or `high`) in `exhibit-earth`, `exhibit-explore-surface` and `exhibit-chapters`; E2 GPU median at most 14 ms and frame median 16.7 ms at Medium in `exhibit-earth` and `exhibit-explore-surface`.
- [x] **Step 2: E5.** `npm run perf -- -g "earth at medium|explore-surface at medium|chapters at medium"` (the pattern also matches the `exhibit-…` views; that is harmless, read only the Realistic rows). Expected: GPU within 1 ms of the H2 baseline (Refresh check).
- [x] **Step 3: Record** every number (frame median and p95, GPU median, per-pass medians, Auto trace) in the Execution record. If E1 or E2 is missed, find the pass that grew with the frame-cost probe, fix it, and measure again; if it cannot be met, write the per-pass numbers and the reason in spec §13.
- [x] **Step 4: Commit** `test(perf): Exhibit views in npm run perf`.

### Task 10: Docs and the vault

**Files:**
- Modify: `README.md` (controls and URL, if Task 7 missed any), `docs/SETUP.md` only if a script changed (none expected)
- Vault: `Architecture/scene.md` (the stylized material, the geometry swap, what Exhibit hides), `Architecture/state.md` (`style`, `exhibitStore`), `Architecture/ui.md` (the tag, the drawer list, the control, key S), `Architecture/render.md` (the perf numbers), [[Changelog]], [[Home]] (spec, plan, assets), [[Start here]] §6, [[Code quality and requirements]] ("Next" line; the goldens row: Exhibit style shot, staging in M2c.3), [[2026-10-05-m2a1-carry-over]] ("From M2c.2"; mark the Control panel and `FRAG_HEADER` items done), and a session note `Sessions/<start date>-session-m2c2.md`.

- [x] **Step 1: Write the notes** in plain, short sentences, with the numbers from Tasks 8 and 9.
- [x] **Step 2: Check the vault links.** Every added wiki link resolves (grep for each name in `Space_visualizer/`).
- [x] **Step 3: Final checks.** `npm test`, `npm run typecheck` → clean. Record the totals.
- [x] **Step 4: Commit** `docs(vault): M2c.2 the Exhibit style`.

---

## Notes from the plan check (2026-11-28)
- Fixed in this plan: no R3F test renderer (pure helpers `bodyGeometryChoice` and `pinRadiusAt`, with the mounts checked end to end); "No stylized model" read from the store (Task 6, matching spec §5.2 and e2e 7); `ExhibitLine` with a nullable source; the `aColor` attribute; radar hidden in Exhibit; the Venus number grep; the golden `--grep-invert`; the T4 and Auto rules as tested helpers.
- Left open: none.

## Execution record

### December 3 — implementation and baseline

M2c.1 delivered all ten refs on `b2da1ed`. The shared sphere, codec and schemas match the planned interfaces. Its baseline is 1,750 passing unit tests. H2 passed 168 focused browser cases. H2 Medium GPU medians for the E5 comparison are 14.06 ms for Earth, 12.61 ms for Explore Surface and 11.97 ms for Chapters. All three had a 16.7 ms frame median. [[2026-11-28-session-h2-carry-over]]

H2 made Realistic Sun and overview strict Auto checks. These stay strict in the expanded harness. Exhibit overview is the only view whose final level is recorded without a minimum. Exhibit comparisons wait until the ten model files have loaded.

The carry-over assigns shader contract 32 to Task 3, Earth’s pre-texture fallback 33 to Task 4 and style control 79 to Task 7. The Sun palette from item 13 ships with M2c.1. The look pass examines 10, 47, 48, 54, 61, 162, 171, 178, 180, 186, 253, 276 and 277 where a golden exercises the relevant view. Items 168, 169, 174, 181, 182, 184, 185, 210, 211, 220 and 275 remain in the Explore layout and staging work. [[2026-10-05-m2a1-carry-over]]

Tasks 1–7 shipped locally. Both style controls and the URL switch use the same state. Task 8’s seven Exhibit scenarios and two tag layout cases passed in 23.3 seconds. The compiler and production build passed. The initial GPU measurements are in [[2026-12-03-session-m2c2]].

## December 5 verification

Reviewed all ten new images at desktop and phone sizes. Mars and the quarter Moon show the facet boundaries most clearly. Jupiter retains its broad belts, Saturn its rings and ring shadow, and the Sun its discrete granule palette. The phone header shows the Stylized tag above the disc. The Mars Explore view keeps the leaders attached to their landmarks. The Earth terminator image faces the Pacific. It does not independently verify the Tibetan plateau. The geographic checks remain in [[2026-11-28-m2c1-stylized-data]]. No look adjustment was needed for this set. The ten screenshots are in `Assets/m2c2/`.

Compared all 40 Realistic screenshots against H2 at matching sizes. The desktop control and citation changes are visible. The camera, shadows, rings, interiors, pins, chapters and Fields cards keep their framing. The largest difference above 10 mean RGB levels per pixel was 1.56% of an image, in the 2024 solar eclipse.

The whole-branch review found that the drawer described some hidden effects and that the tag and drawer could describe measured relief on a placeholder. Both now follow the rendered model. Commit `7390294` covers loading, missing and ready states.

### Intel UHD hardware measurements

31 Playwright hardware checks passed in 9.9 minutes on Intel UHD, ANGLE D3D11. The manual E2 and E5 budgets also use the recorded GPU medians. Times below are milliseconds.

| View | Quality | Frame median | Frame p95 | GPU median |
|---|---|---:|---:|---:|
| earth | medium | 16.7 | 33.3 | 13.95 |
| explore-surface | medium | 16.7 | 16.8 | 13.19 |
| chapters | medium | 16.7 | 16.8 | 13.11 |
| exhibit-earth | high | 66.7 | 100.0 | 68.32 |
| exhibit-earth | medium | 16.8 | 33.5 | 18.75 |
| exhibit-earth | low | 16.7 | 33.3 | 10.20 |
| exhibit-overview | high | 116.7 | 150.0 | 116.34 |
| exhibit-overview | medium | 16.7 | 33.4 | 13.93 |
| exhibit-overview | low | 16.7 | 16.7 | 8.07 |
| exhibit-explore-surface | high | 66.6 | 116.7 | 61.53 |
| exhibit-explore-surface | medium | 16.7 | 16.8 | 11.94 |
| exhibit-explore-surface | low | 16.7 | 16.8 | 9.71 |
| exhibit-chapters | high | 66.7 | 116.7 | 60.84 |
| exhibit-chapters | medium | 16.7 | 16.7 | 10.99 |
| exhibit-chapters | low | 16.7 | 16.8 | 8.68 |

High pass order is scene, bloom, rays and flare, streak, depth of field with exposure and tone mapping, chromatic with vignette and noise, copy. Medium combines rays, low-resolution flare, exposure and tone mapping in one pass and omits streak and depth of field.

| View | Quality | Per-pass GPU medians in order (ms) |
|---|---|---|
| exhibit-earth | high | 8.64, 6.98, 8.73, 13.66, 17.17, 5.73, 0.82 |
| exhibit-earth | medium | 4.05, 2.50, 4.07, 1.22, 0.63 |
| exhibit-overview | high | 6.89, 6.98, 32.64, 13.58, 17.14, 5.74, 0.83 |
| exhibit-overview | medium | 3.18, 2.50, 4.08, 1.16, 0.63 |
| exhibit-explore-surface | high | 10.61, 7.00, 5.72, 13.66, 17.12, 5.75, 0.83 |
| exhibit-explore-surface | medium | 5.40, 2.51, 1.31, 1.15, 0.64 |
| exhibit-chapters | high | 9.46, 7.01, 5.57, 13.66, 17.09, 5.73, 0.82 |
| exhibit-chapters | medium | 4.54, 2.52, 1.30, 1.16, 0.61 |

| Auto view | Consecutive samples at each level | Probes | Final GPU median (ms) |
|---|---|---:|---:|
| exhibit-earth | high ×5 → medium ×85 | 0 | 13.51 |
| exhibit-overview | high ×5 → medium ×85 | 0 | 12.69 |
| exhibit-explore-surface | high ×5 → medium ×29 → high ×10 → medium ×46 | 1 | 11.87 |
| exhibit-chapters | high ×2 → medium ×29 → high ×10 → medium ×49 | 1 | 12.96 |

E1 passed in all four views. E2 passed consistently for Explore Surface. Exhibit Earth measured 13.86 ms in isolation and 18.75 ms in the sweep, missing the 14 ms budget there. The separate per-pass Earth sample measured 12.48 ms total, with 4.05 ms for the scene and 4.07 ms for the combined effects. No single pass reproduced the spike. E5 differences from H2 were −0.11 ms for Earth, +0.58 ms for Explore Surface and +1.14 ms for Chapters. Chapters exceeded its 1 ms tolerance by 0.14 ms. The cause of either miss has not been established.

With the GPU timer disabled, the longest gaps between actual scene submissions were exhibit-explore-surface high 84.4 ms, exhibit-explore-surface medium 19.3 ms, exhibit-chapters high 85.5 ms, exhibit-chapters medium 18.5 ms.


On December 5 the complete focused set passed in one run with three workers. All 170 Chromium cases passed in 30.3 minutes. The final unit run passed 1,791 tests across 169 files. TypeScript and the production build passed.

December 6 repeat, same Intel UHD and Medium preset. chapters 12.41 ms GPU, 16.7 ms frame median and 16.7 ms frame p95. exhibit-earth 14.21 ms GPU, 16.7 ms frame median and 33.3 ms frame p95. The per-pass medians in the Medium order above were chapters (5.60, 2.72, 1.40, 1.27, 0.69 ms), exhibit-earth (5.20, 3.54, 5.44, 1.30, 0.74 ms).

The repeat brought Realistic Chapters within its 1 ms tolerance. Exhibit Earth remained 0.21 ms over E2. Its scene, bloom and combined effects all cost more than in the first per-pass window. A single growing pass could not explain the change. E2 remains an open performance target.
