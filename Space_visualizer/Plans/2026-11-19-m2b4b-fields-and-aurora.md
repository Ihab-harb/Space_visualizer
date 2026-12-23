---
title: M2b.4b Magnetic fields and aurora — Implementation Plan
date: 2026-11-19
status: complete (2026-11-20); eight tasks, the whole-branch review, its fix wave and the scoped re-review are done; not pushed
milestone: M2b.4b
tags: [plan, m2b, explore, fields]
---

# M2b.4b Magnetic fields and aurora Implementation Plan

Back to [[Home]] · Spec: [[2026-11-19-m2b4b-fields-and-aurora-design]] · Follows [[2026-11-15-m2b4a-feature-pins]] · Handbook: [[Rules]], [[Methodology]]

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A third Explore tab, **Fields**, that draws each planet's magnetic field from its cited tilt, a magnetopause at its quoted distance, flowing particles and aurora ovals, with a Fields card in which every number is cited and every illustrative element is labelled.

**Architecture:** Pure geometry in a new `src/core/fields/` (dipole axis from the cited data, field-line points, auroral ovals, an illustrative magnetopause surface), all in the body frame (unit = the body's equatorial radius, +z = the IAU north pole, as `surfaceDirection` uses). The scene draws them as children of the explored body so they turn with it; the magnetopause and tail are oriented to the Sun each frame. A new quote-checked curated file `pipeline/reference/fields.json` supplies the magnetopause distances, aurora sentences and auroral latitudes, built into a new `fields` block in each details file. The Explore store, URL, keys, transition, camera framing and overlay gain a `'fields'` view.

**Tech Stack:** the existing stack (TypeScript strict, React 19, React Three Fiber, three 0.186, Zustand, Zod 4, Vitest, Playwright). No new dependencies.

**Spec:** `Space_visualizer/Specs/2026-11-19-m2b4b-fields-and-aurora-design.md`. Executors read both.

**Branch:** `m2b4b-fields`, created in place from `m2b4a-pins` (PR #9 is not merged). The PR targets `m2b4a-pins` until #9 merges, then `main`.

## Global Constraints
- Every rule in [[Rules]] holds. In particular: official sources only (`OFFICIAL_HOSTS`); every displayed number cited; curated values keep the exact sentence (at least 6 words, copied by script from the fetched page, never retyped or reworded); no research papers for field sentences; no value derived from a drawing.
- Illustrative elements are labelled on screen: "Field lines · illustrative shape" whenever lines show; "Aurora · illustrative" whenever ovals show. The card carries the fixed line: "The field's shape, the particles and the aurora are drawn for illustration. Only the numbers above are data."
- The field is drawn **centred**; the offset is a number on the card only (its direction is not stated by the source).
- Earth's axis is its cited geocentric dipole pole (80.65° N, 72.68° W = 287.32° E). Other bodies use the cited tilt and longitude of tilt.
- A magnetopause range is drawn at its upper value; the card shows the range as quoted.
- All motion (particles, shimmer, transitions) stops or cuts under `prefers-reduced-motion`.
- `src/core` stays pure (no React, three.js or stores). Shaders: `ShaderMaterial` with log-depth chunks, ASCII-only, NaN-safe; materials and geometries made in `useMemo` are disposed.
- Keys: **1** Surface, **2** Exploded, **3** Half-section, **4** Fields. URL `view=fields`.
- `schemaVersion` stays 1.
- Windows: run `npm test`, `npm run typecheck`, `npm run data`, `npm run data:offline` from PowerShell, not Git Bash. Never two Playwright runs at once. Never stop processes by name.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Stage files by name.
- The vault is updated in the same piece of work as the code; plain, short sentences.

## Review Focus
1. **Longitude convention of the tilt.** *(Task 1 branch review: Neptune is the doubtful one; see Task 2 Step 1.)* The fact sheets give "Longitude of tilt" (Jupiter 200.1°, Uranus 53.6°, Neptune 288°) in each planet's own magnetic-model system, which may be west-positive (Jupiter System III is traditionally west longitude). Drawn east-positive by mistake, the axis leans the wrong way. Pinned in Task 1 (`tiltLongitudeToEast` with an explicit per-body convention table and tests) and Task 2 (research step: find the official statement of each convention, or record a ruling with its cost).
2. **A body with tilt 0 or no tilt longitude** (Saturn, Mercury: tilt 0, longitude null): the axis must be the spin axis, never `NaN`. A nonzero tilt with no stated longitude draws no axis (`null`), and the card still shows the tilt. Pinned in Task 1.
3. **Leaving Fields mid-transition, or switching body while Fields is open:** no stray lines, shell or ovals left on screen, labels gone, camera returns. Pinned in Task 4 (transition test) and Task 7 (end-to-end).
4. **Details not loaded, failed or missing on Fields:** the tab shows the existing loading or error line with Retry, and draws nothing. Pinned in Task 6.
5. **Readable scale versus true scale:** the field is drawn in body radii of the *render* radius, so lines and shell scale with the inflated planet and never cut through it. Pinned in Task 5 (a test that the geometry is built in unit radii and scaled by the render radius).

---

## File Structure
| File | Responsibility |
|---|---|
| `src/core/fields/dipole.ts` (new) | Magnetic axis from cited data; tilt-longitude convention; field-line points; auroral ovals |
| `src/core/fields/magnetopause.ts` (new) | Illustrative magnetopause surface and day-side clipping |
| `src/core/details/schema.ts` | `FieldsSchema` and `BodyDetails.fields` |
| `pipeline/sources/fields.ts` (new) | `FieldsFile` type and `verifyFields` quote checks |
| `pipeline/reference/fields.json` (new) | Curated, quoted magnetopause, aurora and note sentences |
| `pipeline/build/buildDetails.ts`, `pipeline/run.ts` | Fetch the pages, verify, build `fields` |
| `src/state/exploreStore.ts`, `src/state/urlParams.ts`, `src/ui/hotkeys.ts` | The `'fields'` view and tab, key 4, `view=fields` |
| `src/scene/interior/exploreTransition.ts`, `useExploreTransition.ts` | Fields opens like Surface, with its own framing extent |
| `src/camera/explore.ts` | `fieldsHalfHeightRadii` |
| `src/scene/fields/` (new): `FieldLines.tsx`, `FieldParticles.tsx`, `Magnetopause.tsx`, `AuroraOvals.tsx`, `FieldsModel.tsx`, `fieldsLook.ts` | Drawing; illustrative look constants |
| `src/ui/explore/FieldsCard.tsx` (new), `fieldsModel.ts` (new), `ExploreOverlay.tsx`, `src/ui/citations.ts` | The card, the labels, the tab, source order |
| `e2e/fields.spec.ts` (new), `e2e/golden.spec.ts`, `e2e/layout.spec.ts` | End-to-end and goldens |

---

### Task 1: Field geometry in core

**Files:**
- Create: `src/core/fields/dipole.ts`, `src/core/fields/dipole.test.ts`, `src/core/fields/magnetopause.ts`, `src/core/fields/magnetopause.test.ts`

**Interfaces:**
- Consumes: `Magnetosphere` from `src/core/details/schema.ts`; `surfaceDirection(latDeg, lonDegE): Vec3` from `src/core/frames/surfacePoint.ts`; `Vec3` helpers from `src/core/math/vec3.ts`.
- Produces:
  - `type LongitudeSense = 'east' | 'west'`; `const TILT_LONGITUDE_SENSE: Record<string, LongitudeSense>` (per body id; filled by Task 2's research, `'west'` for Jupiter until then).
  - `tiltLongitudeToEast(lonDeg: number, sense: LongitudeSense): number` (0 ≤ result < 360).
  - `magneticAxis(bodyId: string, m: Magnetosphere): Vec3 | null` — unit vector in the body frame; `null` for `kind !== 'dipole'`; from `dipolePole` when one is cited (Earth); otherwise `(sinθ·cosφ, sinθ·sinφ, cosθ)` with θ = tilt and φ = east tilt longitude; tilt 0 or null gives `[0, 0, 1]`. *(Review fix:)* a nonzero tilt with no stated longitude, or a body missing from `TILT_LONGITUDE_SENSE`, gives `null`, not a guessed direction.
  - `fieldLine(axis: Vec3, shellL: number, magLonRad: number, steps: number, flattening = 1): Vec3[]` — points of r = L·cos²λ from the southern foot to the northern foot, in body radii, in the frame where `axis` is magnetic north. The feet sit on the surface: r = 1, or the flattened shape (polar over equatorial radius) when `flattening` < 1. `shellL` ≤ 1 gives `[]`.
  - `auroralOval(axis: Vec3, magLatDeg: number, steps: number, hemisphere: 1 | -1, flattening = 1): Vec3[]` — a ring on the surface (unit sphere or flattened shape) at that magnetic latitude.
  - `magnetopauseRadius(noseRadii: number, angleFromSunRad: number): number` — illustrative shape r = r0·(2 / (1 + cos θ))^0.6 (the flaring form used in space-physics diagrams; exponent illustrative, named `MAGNETOPAUSE_FLARE = 0.6`). Symmetric in the sign of θ; Infinity from |θ| ≥ π.
  - *(Review fix:)* `magnetopauseAngleAt(noseRadii: number, radius: number): number` — the inverse; 0 inside the nose, NaN for bad input. Meshes stop the tail with it.
  - `insideMagnetopause(point: Vec3, sunDir: Vec3, noseRadii: number): boolean`.
  - `FIELD_SHELLS = [1.5, 2, 3, 5, 8, 12, 20, 40, 80]` (body radii, illustrative) and `drawnShells(noseRadii: number | null): number[]`: the shells below the nose, at least the first three; with no nose, the first three.

- [x] **Step 1: Write the failing tests** (`dipole.test.ts`, `magnetopause.test.ts`)
  - `magneticAxis('earth', earthMag)` is within 1e-9 of `surfaceDirection(80.65, 287.32)`.
  - `magneticAxis('uranus', {tilt 58.6, lon 53.6, …})`: angle to `[0,0,1]` is 58.6° (1e-9), and its longitude is `tiltLongitudeToEast(53.6, TILT_LONGITUDE_SENSE.uranus)`.
  - `magneticAxis('saturn', {tilt 0, lon null})` and `magneticAxis('mercury', …)` equal `[0,0,1]`; `magneticAxis('venus', {kind:'none'})` is `null`; no component is `NaN` for any committed details file (loop over `realDetails` for all ten bodies).
  - `tiltLongitudeToEast(200.1, 'west')` is `159.9`; `tiltLongitudeToEast(53.6, 'east')` is `53.6`; `tiltLongitudeToEast(0, 'west')` is `0`.
  - Every point of `fieldLine(axis, 3, 0.7, 64)` satisfies |r − 3·cos²λ| < 1e-9 (λ measured from the magnetic equator about `axis`); its ends have r = 1 (1e-9); its farthest point is at r = 3 on the magnetic equator.
  - `auroralOval(axis, 67, 96, 1)`: every point is on the unit sphere and 23° (90 − 67) from `axis`; with `-1`, 23° from `−axis`.
  - `magnetopauseRadius(10, 0)` is 10; `magnetopauseRadius(10, π/2)` is 10·2^0.6; increases monotonically with the angle.
  - `insideMagnetopause([9,0,0], [1,0,0], 10)` true; `[11,0,0]` false; `[-30,0,0]` true (tail).
  - `drawnShells(10)` is `[1.5, 2, 3, 5, 8]`; `drawnShells(1.8)` is `[1.5, 2, 3]`; `drawnShells(null)` is `[1.5, 2, 3]`.
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/core/fields` → FAIL (module not found).
- [x] **Step 3: Implement** the functions above in the two files, pure TypeScript.
- [x] **Step 4: Run them to see them pass.** Same command → PASS. Then `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(core): dipole field geometry, auroral ovals and an illustrative magnetopause`.

### Task 2: Curated field sentences, schema and build

**Files:**
- Create: `pipeline/sources/fields.ts`, `pipeline/sources/fields.test.ts`, `pipeline/reference/fields.json`, fixtures under `pipeline/fixtures/` as needed
- Modify: `src/core/details/schema.ts` (+ test), `src/core/details/checks.ts` (+ test), `pipeline/build/buildDetails.ts` (+ test), `pipeline/run.ts`, `pipeline/reference/README.md`, `pipeline/sources/quotedReference.ts` (+ test: number words and "million"), `src/core/fields/dipole.ts` (+ test: the tilt convention table from the research)

**Interfaces:**
- Consumes: `checkSources`, `checkQuote`, `pageFor`, `includesText`-style helpers in `pipeline/sources/quotedReference.ts`; the existing curated-page fetch loop in `pipeline/run.ts`.
- Produces:
  - `interface FieldsFile { sources: CuratedSource[]; bodies: Record<string, CuratedFields> }` with `CuratedFields = { magnetopause?: { sourceId; quote; from: number; to?: number; unit: 'radii' | 'km' }; aurora?: { sourceId; quote }; auroraLatitude?: { sourceId; quote; from: number; to?: number }; note?: { sourceId; quote } }`.
  - `verifyFields(file: FieldsFile, pages: Map<string, string>): string[]` — official hosts, quotes on page and ≥ 6 words, `from`/`to` present in the quote (km: in km form, as `quotedReference` already checks; radii: the number in the quote next to "radii" or the planet's radius word; degrees: next to "degree"), `to ≥ from`, no papers.
  - Details schema: `FieldsSchema = z.object({ magnetopause: z.object({ from: z.number().positive(), to: z.number().positive().nullable(), unit: z.enum(['radii','km']), noseRadii: z.number().positive(), sourceId }).nullable(), aurora: z.object({ text: z.string(), sourceId }).nullable(), auroraLatitude: z.object({ from, to: nullable, sourceId }).nullable(), note: z.object({ text, sourceId }).nullable() })`; `BodyDetails.fields: FieldsSchema` (required; every body gets one, all-null where nothing is known).
  - `noseRadii` = the upper value in radii (km ÷ the body's cited equatorial radius from `bodies.json`; for Jupiter the fact sheet's model radius 71,398 km when the quote is in km and the card cites it).
  - `checkDetails` rules: `auroraLatitude` within (0, 90]; `noseRadii` > 1; `aurora` null ⇒ `auroraLatitude` null.
  - *(From the Step 1 research:)* `TILT_LONGITUDE_SENSE` becomes `TILT_CONVENTION: Record<string, { sense: LongitudeSense; pole: 'north' | 'south' }>`. `pole` says which end of the axis the sheet's longitude names: the end in the IAU northern or southern hemisphere. Jupiter `{ west, north }`, Neptune `{ east, north }`, Uranus `{ east, south }`. `magneticAxis` puts a `'south'` end at latitude −(90 − tilt) and returns the opposite direction, so the axis still points into the IAU northern hemisphere.
  - *(From the Step 1 research:)* the quote checks read number words (one to twenty) and a "million" multiplier, so "three to seven million kilometers" gives 3,000,000 and 7,000,000 km. A `radii` value is read from "N to M times the radius of …" as well as "N radii".

- [x] **Step 1: Research, with a log in the Execution record.** *(Done 2026-11-19; see "Task 2 — Step 1 research" below, with the user's rulings at its end.)* For Mercury, Earth, Jupiter, Saturn, Uranus, Neptune: a NASA, USGS or ESA sentence stating the magnetopause (or magnetosphere's sunward) distance; a sentence stating the planet has aurora (none expected for Mercury); a sentence stating the auroral latitude where one exists. For Mars, a sentence on its crustal magnetism if one meets the quality bar. For each: the page, the exact sentence (copied by script), and each candidate dropped and why. Leads already found: NASA heliophysics "Magnetospheres" page ("six to 10 Earth radii"); NASA Voyager fact sheet (Jupiter "three to seven million kilometers toward the Sun"); ESA Cluster "Origin of high-latitude auroras revealed" (Earth oval 65–70°). Also find, for Jupiter, Uranus and Neptune, an official statement of the sense (east or west) of the fact sheets' "Longitude of tilt"; set `TILT_LONGITUDE_SENSE` from it, or record a ruling with its cost if none exists. *(From the Task 1 branch review:)* Neptune is the most doubtful. Its sheet says "288 degrees (IAU convention)", which does not say east or west, and Neptune spins the same way as Jupiter, whose value is read as west. If the sense is wrong, the axis is about 144° of longitude off. Uranus spins the other way, which may change its sense too.
- [x] **Step 2: Write the failing tests.** `dipole.test.ts`: Uranus's axis passes through latitude −31.4°, longitude 53.6° E (either sign of the vector); Jupiter and Neptune unchanged; a body missing from `TILT_CONVENTION` gives `null`. `quotedReference.test.ts`: "three to seven million kilometers" gives 3e6 and 7e6 km; "6 to 10 times the radius of the Earth" gives 6 and 10 radii. `fields.test.ts`: a valid file passes; a quote not on the page, a 5-word quote, a `from` not in its quote, a paper source, an unofficial host, `to < from` each fail with a message naming the body. Schema test: a details file without `fields` fails `BodyDetailsSchema`. `buildDetails.test.ts`: Earth's built `fields.magnetopause` has `from 6, to 10, unit 'radii', noseRadii 10` from a fixture page; a km quote converts with the cited radius.
- [x] **Step 3: Run them to see them fail.** `npx vitest run pipeline/sources/fields.test.ts pipeline/build/buildDetails.test.ts src/core/details` → FAIL.
- [x] **Step 4: Implement** `verifyFields`, the schema, the checks, the build of `fields` for all ten bodies, and the fetch of `fields.json` sources in `run.ts` beside the other curated files. Write `fields.json` from Step 1. Document the file in `pipeline/reference/README.md` (a "Fields" section).
- [x] **Step 5: Run.** The tests → PASS; `npm run data` then `npm run data:offline` → "Wrote 10 bodies and … sources and 10 details files", no errors; `npm test`, `npm run typecheck` → clean.
- [x] **Step 6: Commit** `feat(data): quoted magnetopause distances and aurora sentences`.

### Task 3: The Fields view in the store, URL and keys

**Files:**
- Modify: `src/state/exploreStore.ts`, `src/state/urlParams.ts`, `src/ui/hotkeys.ts` and their tests

**Interfaces:**
- Produces: `ExploreView = 'whole' | 'exploded' | 'section' | 'fields'`; `ExploreTab = 'surface' | 'interior' | 'fields'`; `tabOf('fields') === 'fields'`; `setTab('fields')` sets view `'fields'`; `setView('fields')` clears `selectedFeatureId`, `featureListOpen` and `selectedLayerId` and leaves `lastInteriorView` unchanged; `HotkeyAction` gains `'exploreView4'` on key `'4'` (Explore only); `parseUrl` maps `view=fields` to `exploreView: 'fields'`; the URL writer emits `view=fields`. *(Ruling while building: there is no URL writer; `view=fields` is parsed only. See the Task 3 entry in the Execution record.)*

- [x] **Step 1: Write the failing tests:** each line above as an assertion; `toggleFeatureList(true)` from Fields switches to Surface (existing rule); key 4 outside Explore does nothing.
- [x] **Step 2: Run to see them fail.** `npx vitest run src/state src/ui/hotkeys` → FAIL.
- [x] **Step 3: Implement.** Audit every `view === 'whole'` and `view !== 'whole'` in `src/` (list in the commit message) and decide per site: pins, the feature light and the radar tag stay Surface-only; interior labels and the cutaway stay Interior-only.
- [x] **Step 4: Run.** → PASS; `npm test`, `npm run typecheck` clean.
- [x] **Step 5: Commit** `feat(explore): a Fields view, key 4 and view=fields`.

### Task 4: Transition and camera framing for Fields

**Files:**
- Modify: `src/scene/interior/exploreTransition.ts`, `src/scene/interior/useExploreTransition.ts`, `src/scene/interior/exploreFrame.ts`, `src/camera/explore.ts` and their tests

**Interfaces:**
- Consumes: `BodyDetails.fields` and `magnetosphere` (Task 2); `magneticAxis`, `fieldLine` (Task 1).
- Produces:
  - `fieldsHalfHeightRadii(details: BodyDetails | null): number` in `src/camera/explore.ts`: for a dipole body, `max(outermost drawn shell, noseRadii ?? 0) × FIELDS_FRAME_MARGIN` (1.15); 1 otherwise. The outermost drawn shell is the last of `drawnShells(noseRadii)` (Task 1).
  - In the transition, `'fields'` opens like Surface (no cut, no explode, `planeOffset` 2) and `frame.explore.halfHeightRadii` eases from 1 to `fieldsHalfHeightRadii` with the progress; `shiftRadii` 0.

- [x] **Step 1: Write the failing tests:** `fieldsHalfHeightRadii` for Earth equals 10 × 1.15 with the built data; for Venus equals 1; the transition from `'whole'` to `'fields'` closes nothing and reaches progress 1; leaving Explore while Fields is half open reaches `CLOSED`; switching body while on Fields opens the new body on Surface (existing rule).
- [x] **Step 2: Run to see them fail.** `npx vitest run src/scene/interior src/camera` → FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run.** → PASS; `npm test`, `npm run typecheck` clean.
- [x] **Step 5: Commit** `feat(explore): Fields opens like Surface and frames the magnetosphere`.

### Task 5: Drawing the field, the magnetopause, the particles and the aurora

**Files:**
- Create: `src/scene/fields/fieldsLook.ts` (+ test), `src/scene/fields/fieldsGeometry.ts` (+ test), `FieldLines.tsx`, `FieldParticles.tsx`, `Magnetopause.tsx`, `AuroraOvals.tsx`, `FieldsModel.tsx`
- Modify: `src/scene/BodyMesh.tsx` (mount `FieldsModel` beside `InteriorModel` when explored), `src/render/quality.ts` (per-level counts)

**Interfaces:**
- Consumes: Task 1 geometry; Task 2 data; `frame.explore` (Task 4); the body's render radius and orientation (as `InteriorModel` uses); the Sun direction in the body frame (as `computeBodyFrameUniforms` computes `sunDirObj`).
- Produces:
  - `fieldsLook.ts`: `FIELD_LONGITUDES = 8`, `TAIL_STRETCH`, line and particle colours and opacities, `AURORA_LOOK` (Earth green `#5cff9a` with red fringe `#ff5a5a`, giants `#c9a6ff`), `AURORA_DEFAULT_LAT_DEG = 70` (used only when no latitude is quoted; the card then says "position illustrative"), shimmer speed. All marked illustrative.
  - `fieldsGeometry.ts`: `buildFieldLines(axis, noseRadii | null, sunDirObj, quality, flattening): Float32Array` (line-segment pairs in unit radii; feet on the flattened surface; day-side points beyond the magnetopause dropped; night-side shells ≥ `TAIL_SHELL` stretched by `TAIL_STRETCH` away from the Sun). `flattening` is the body's polar over equatorial radius from `bodies.json`, as the pins use.
  - The ovals are built with the same `flattening`. The magnetopause mesh stops its tail at a set length with `magnetopauseAngleAt`; it never samples up to π.
  - Quality: High and Medium draw all `FIELD_LONGITUDES` and particles; Low draws 4 longitudes and no particles.
  - `FieldsModel` shows only when `frame.explore.view === 'fields'`, opacity = progress; hides at once on leaving.

- [x] **Step 1: Write the failing tests** (pure parts): `buildFieldLines` for Earth with nose 10 keeps no day-side point beyond the magnetopause; output length is even and has no `NaN`; Low gives half the segments of High; geometry is in unit radii (largest |p| ≤ the largest drawn shell × `TAIL_STRETCH`) so the mesh's scale is the render radius; with `noseRadii` null all closed shells up to the third are drawn and no tail.
- [x] **Step 2: Run to see them fail.** `npx vitest run src/scene/fields` → FAIL.
- [x] **Step 3: Implement** the components: lines as one `LineSegments` with a soft additive `ShaderMaterial` (brightness falls with distance); particles as one `Points` with positions advanced along the precomputed lines in the shader by a time uniform (stopped under reduced motion); the magnetopause as a translucent Fresnel-edged shell built from `magnetopauseRadius` up to `magnetopauseAngleAt(nose, TAIL_LENGTH)`, oriented to the Sun each frame; the ovals as soft emissive bands lifted 1 % off the flattened surface with a slow shimmer. All children of the explored body (they turn with it), scaled by its render radius. Dispose on change and unmount.
- [x] **Step 4: Run.** → PASS; `npm test`, `npm run typecheck` clean. Look at Earth, Jupiter and Uranus with a throwaway screenshot spec (`/?target=earth&explore=1&view=fields&quality=high&fx=1&pause=1`), saved to the ledger's `shots/task-5/`: lines tilt with the cited axis, the nose faces the Sun, ovals ring the magnetic poles. Delete the throwaway spec.
- [x] **Step 5: Commit** `feat(scene): field lines, particles, magnetopause and aurora in Explore`.

### Task 6: The Fields tab, card and labels

**Files:**
- Create: `src/ui/explore/fieldsModel.ts` (+ test), `src/ui/explore/FieldsCard.tsx` (+ test)
- Modify: `src/ui/explore/ExploreOverlay.tsx` (+ test), `src/ui/citations.ts` (+ test), `src/styles/explore.css`

**Interfaces:**
- Consumes: `BodyDetails.magnetosphere` and `fields`; `citationModel`; `SourcesList`; the Surface notes row.
- Produces:
  - `fieldsRows(details): Array<{ label: string; value: string; sourceId: string }>`: "Dipole strength" (`0.306 G·R³`), "Tilt" (`9.4° toward 200.1°` as the sheet writes it; Earth: "Dipole pole 80.65° N, 72.68° W"; Uranus and Neptune add "direction as at the Voyager 2 flyby", ruling 3 of the Task 2 research), "Offset" (`0.076 R · not drawn`: the field is drawn centred, so the card says the offset is not in the drawing; Uranus 0.352 R and Neptune 0.485 R are large), "Surface field" (`0.24–0.66 G`), "Magnetopause" (the quoted form: `6–10 Earth radii` or `3–7 million km`), "Aurora latitude" (`65–70°` or "position illustrative"). Rows with no data are left out.
  - A body with `magnetosphere.kind === 'none'` shows "No global magnetic field" cited to its `magnetosphere.sourceId` (the Planetary Fact Sheet row); `kind === 'other'` shows its existing `note` with its citation; a `fields.note` (Mars crustal magnetism) is shown below, cited.
  - `FIELDS_NOTE = "The field's shape, the particles and the aurora are drawn for illustration. Only the numbers above are data."`
  - Tab switch: three segments, "Surface", "Interior", "Fields". Notes row on Fields: "Field lines · illustrative shape" (dipole bodies) and "Aurora · illustrative" (bodies with aurora); the loading and error lines with Retry as on Surface.
  - `detailsSourceOrder` appends the `fields` sources last (no existing number moves).
  - Esc on Fields: card, then leave.

- [x] **Step 1: Write the failing tests:** Earth's card shows each row with its `[n]` and the aurora sentence; Venus's card shows the "no global field" sentence and no rows; Jupiter's tilt row reads the sheet's wording; the two labels show only on Fields; the third tab is a radio named "Fields" and is checked when `view === 'fields'`; a failed details load on Fields shows "Could not load the field data." with Retry; existing citation numbers are unchanged for all ten bodies (snapshot of the order before and after).
- [x] **Step 2: Run to see them fail.** `npx vitest run src/ui` → FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run.** → PASS; `npm test`, `npm run typecheck` clean.
- [x] **Step 5: Commit** `feat(explore): the Fields tab, its card and the illustrative labels`.

### Task 7: End-to-end, goldens and the visual loop

**Files:**
- Create: `e2e/fields.spec.ts`
- Modify: `e2e/golden.spec.ts`, `e2e/layout.spec.ts`, `src/scene/fields/fieldsLook.ts` (tuning only)

- [x] **Step 1: Write the end-to-end tests:** `/?target=earth&explore=1&view=fields` shows the Fields radio checked, the card with "Magnetopause", both labels, and a canvas with no page or shader errors; key 4 from Surface opens Fields, key 1 returns and the labels go; Venus on Fields shows its note and no labels; Esc closes the card, then leaves Explore; leaving mid-transition restores the scene (as the interior test does). Layout: the card and the tab switch do not overlap at the five viewports.
- [x] **Step 2: Add goldens** `9-earth-fields`, `9b-jupiter-fields`, `9c-uranus-fields`, `9d-phone-earth-fields` (`quality=high&fx=1`, reduced motion, fixed `jd`).
- [x] **Step 3: Visual loop.** Screenshot all six dipole bodies and the four without at 1280×720 and 390×844; tune `fieldsLook.ts` until the look checklist holds (lines readable but not cluttered; nose faces the Sun; ovals ring the magnetic poles; nothing hides the card). Record each tuned value with its reason in the Execution record.
- [x] **Step 4: Run** `npx playwright test e2e/fields.spec.ts e2e/golden.spec.ts e2e/layout.spec.ts e2e/explore.spec.ts e2e/features.spec.ts --reporter=line` (one run) → all pass. Copy the goldens to `Space_visualizer/Assets/m2b4b/`.
- [x] **Step 5: Commit** `test(e2e): Fields tab, goldens and tuned look`.

### Task 8: Documentation

**Files:**
- Modify: `Space_visualizer/Architecture/scene.md`, `ui.md`, `state.md`, `core.md`, `pipeline.md`; `Space_visualizer/Data Sources/` (a new note "Magnetosphere and aurora sentences (curated)"); the spec's "Amended while building"; this plan's Execution record; the session note; `Start here.md` §6; `Home.md`; `Changelog.md`; the carry-over note; `Handbook/Rules.md` (field rules), `Handbook/Decision register.md` (this section's calls and rulings), `Code quality and requirements.md` (requirements and test counts); `README.md` (Fields tab, key 4, `view=fields`).
- Regenerate `Space_visualizer/Handbook/Sources register.md` with `node scripts/sources-register.mjs`.

- [x] **Step 1: Update** each note above in plain, short sentences.
- [x] **Step 2: Verify** `npm test`, `npm run typecheck`, `npm run data:offline` clean; every vault link resolves.
- [x] **Step 3: Commit** `docs(vault): M2b.4b fields and aurora`.

## Execution record

### Task 1 — Field geometry (2026-11-19)

- The work started on `m2b4b-fields`, branched from `m2b4a-pins` at `db60f88`.
- Jupiter uses west longitude provisionally. Uranus and Neptune use east longitude provisionally. Task 2 checks these against official sources. A wrong convention mirrors the tilt longitude across the prime meridian.
- A nonzero tilt with no stated longitude keeps its magnitude and uses the prime meridian. If a later source supplies the longitude, it replaces the fallback. Each line includes the magnetic equator even with an odd segment count. Each oval repeats its first vertex to close the ring.
- The focused tests first failed because the geometry modules were missing. The spec review passed. The code review added a direct test that Jupiter's axis uses its west-positive tilt longitude. The scoped re-review passed.
- All 24 focused tests and 1,277 unit tests passed. Typecheck passed on Node 24. The Task 1 commit is `3042ea3`.

### Task 1 — branch review fixes (2026-11-19)

The user asked for a review of the branch's own work, then: "make all the necessary fixes for the changed code". The review found six points. Rulings and fixes:

- **Flattened surfaces (fixed).** `fieldLine` and `auroralOval` take an optional `flattening` (polar over equatorial radius). The feet and ovals now sit on the flattened surface. On Saturn the unit sphere put a 75° oval about 0.08 radii (about 5,000 km) above the cloud tops. The feet are found by a 64-step poleward scan and 60 bisections. With no flattening the old exact formula is kept.
- **Guessed direction (fixed).** A nonzero tilt with no stated longitude used to tilt toward 0°. It now gives `null`, so nothing is drawn; the card still shows the tilt. A body missing from `TILT_LONGITUDE_SENSE` used to default to east; it now gives `null` too. A cited `dipolePole` is used for any body, not only when the id is `earth`. No committed body changes: only Earth has a pole, and Jupiter, Uranus and Neptune are in the table.
- **Tail at π (fixed).** `magnetopauseRadius` takes the absolute angle, so −π is Infinity too. The new `magnetopauseAngleAt` inverts it; Task 5 stops the tail with it.
- **L = 1 (fixed).** `fieldLine` returns `[]` for L ≤ 1. A line at L = 1 never leaves the surface.
- **Neptune's convention (left for Task 2).** The sheet says "288 degrees (IAU convention)". That does not say east or west, so no official statement settles it yet. The provisional east sense stays. Task 2 Step 1 now names this as its main question.
- **Centred dipole (no code change).** The spec draws the field centred because the sheets give the offset's size, not its direction (Mercury's sheet too: "Dipole Offset: 0.17 Rh"). Task 6's Offset row now says "not drawn", so the card does not suggest the drawing includes it.
- 10 tests were added and failed first. 33 focused tests and 1,286 unit tests pass; typecheck is clean.
- **Windows note:** from Git Bash, `npx vitest` failed in every file ("Vitest failed to find the current suite"). The shell passes the folder as `C:/` while npm uses `c:\`, and the setup file's `vitest` import loads twice. From PowerShell everything passes, as the Global Constraints say.

### Task 2 — Step 1 research (2026-11-19)

The user asked to "start the planning for the next task" and chose Task 2. Pages were fetched by script and the sentences copied from the fetched text. Task 2 Step 4 fetches them again through the pipeline cache and checks each quote there.

**Tilt longitude conventions**
- **Jupiter: west, confirmed.** NASA SPDF's Voyager magnetometer page (https://spdf.gsfc.nasa.gov/pub/data/voyager/documents/vgrmag_website/planetary.html): "Longitude for standard System III is measured west." The GSFC-O6 model is in System III, the frame the IAU rotation for Jupiter uses. Note: the fact sheet's "* System III (1965.0) coordinates" footnote belongs to the rotation period row, not the field block.
- **Neptune: east, confirmed.** The NTRS abstract of the O8 model paper, "The magnetic field of Neptune" (https://ntrs.nasa.gov/citations/19920029286): "The model yields a dipole of magnitude 0.14 G R(N) exp 3, tilted by 47 deg toward 72 deg west longitude." 72° west is 288° east, so the sheet's "288 degrees (IAU convention)" is an east longitude. The O8 coefficients in JPL Publication 17-2 (NTRS 20170006886, Table 2: g11 0.0322, h11 −0.0989) give the same 288°. Caveat: that report adds 12° to SPICE west longitudes to match the Voyager frame, so the IAU and Voyager meridians differ by about 12°.
- **Uranus: the sheet's 53.6° names the southern end. The current code is wrong.** No page states it in words. It follows from the model's own numbers.
  - JPL Publication 15-7 (NTRS 20160009378), Table 3, gives the Q3 dipole terms: g10 0.11893, g11 0.11579, h11 −0.15684. In the model's right-handed frame the dipole points 58.6° from +Z, at longitude atan2(h11, g11) = 306.4°.
  - That frame's +Z is the rotation pole by the right-hand rule. SPDF says it is "positive in the southern hemisphere in ecliptic (orbital) coordinates". That is the IAU south pole, so the IAU frame flips z, and east longitude becomes 360° − 306.4° = 53.6°.
  - So the pole the sheet names is at IAU latitude −31.4°, longitude 53.6° E. The current code draws the axis through +31.4°, 53.6° E, mirrored across the equator.
  - JPL 15-7 also records that the PDS labels for Uranus mix up east and west, so this needs care. **Ruling:** use `{ east, south }` from the coefficients. Its cost: if the sheet meant something else, the axis is mirrored, the same risk as now. The derivation is written here so it can be checked.
- **Today's tilt direction is not known for Uranus and Neptune (open for the user).** The longitudes are fixed in Voyager-era frames. The sheets give rotation periods of 17.24 h and 16.11 h. An error of 0.01 h adds up to about 12 turns since 1986 and 1989, so the drawn azimuth at today's date is illustrative. Jupiter's System III is precise enough. Option: the card says "tilt direction as at the Voyager 2 flyby".

**Magnetopause distances**
- **Earth: used.** NASA image article "Earth's Magnetosphere" (https://www.nasa.gov/image-article/earths-magnetosphere/): "The solar wind compresses its sunward side to a distance of only 6 to 10 times the radius of the Earth." `from 6, to 10, unit radii`, nose 10. Dropped: NASA Science "Magnetospheres" (https://science.nasa.gov/heliophysics/focus-areas/magnetosphere-ionosphere/), "about six to 10 times the radius of the Earth": the same values, but in words. It is kept as a second choice.
- **Jupiter: two NASA pages disagree (open for the user).** The Voyager fact sheet (https://science.nasa.gov/mission/voyager/fact-sheet/): "These particles and fields comprise the jovian magnetosphere, or magnetic environment, which extends three to seven million kilometers toward the Sun, and stretches in a windsock shape at least as far as Saturn's orbit -- a distance of 750 million kilometers (460 million miles)." NASA Science Jupiter facts (already a source): "It balloons 600,000 to 2 million miles (1 to 3 million kilometers) toward the Sun (seven to 21 times the diameter of Jupiter itself) …". **Recommendation:** the Voyager sheet, about 42 to 98 radii, with a nose of 98 radii. It is the spec's lead and the measuring mission's own page. The two ranges do not overlap, so the card shows the one used.
- **Saturn, Uranus, Neptune, Mercury: no sentence (gap; open for the user).** No NASA or ESA web page found states a magnetopause distance.
  - Saturn: NASA's "Saturn's Magnetosphere" resource (https://science.nasa.gov/resource/saturns-magnetosphere/) gives the bow shock "between 20 and 35 times Saturn's radius". Dropped: the bow shock is not the magnetopause.
  - Uranus: the NTRS abstract "Magnetic fields at Uranus" (https://ntrs.nasa.gov/citations/19860059520) states "a magnetopause at 18.0 UR". Dropped: a research paper.
  - Mercury and Neptune: only NASA technical reports and papers (for example NASA TM 86114, Mercury 1.45 R). Dropped.
  - Under the spec these four bodies get no magnetopause, and the card says "not stated". Option for the user: allow NASA Technical Memoranda and NTRS abstracts for these distances. That is a rule change (Rules: no research papers for field sentences).

**Aurora sentences**
- Earth: NASA Science Earth facts (already a source): "These air molecules then begin to glow and cause aurorae, or the northern and southern lights."
- Earth latitude: ESA "Origin of high-latitude auroras revealed" (https://www.esa.int/Science_Exploration/Space_Science/Cluster/Origin_of_high-latitude_auroras_revealed): "Normally, the main region for this impressive display is the 'auroral oval', which lies at around 65–70 degrees north or south of the equator, encircling the polar caps." `from 65, to 70`. **Ruling:** the sentence says "north or south of the equator". The oval is drawn at that latitude about the magnetic pole, which is what "encircling the polar caps" describes. The card quotes the sentence as written.
- Jupiter: NASA Science Jupiter facts: "Jupiter's magnetic field also causes some of the solar system's most spectacular aurorae at the planet's poles."
- Saturn: NASA Science Saturn facts (already a source): "Cassini showed that at least some of Saturn's aurorae are like Jupiter's and are largely unaffected by the solar wind." Second choice: NASA Cassini "Saturn's Magnetosphere" (https://science.nasa.gov/mission/cassini/science/magnetosphere/): "For example, Cassini's cameras took images of auroras formed by charged particles slamming into the planet's upper atmosphere."
- Uranus: NASA Science Uranus facts (already a source): "Uranus has auroras, but they are not in line with the poles like they are on Earth, Jupiter, and Saturn."
- Neptune: NASA "NASA's Webb Captures Neptune's Auroras For First Time" (https://science.nasa.gov/missions/webb/nasas-webb-captures-neptunes-auroras-for-first-time/): "For the first time, NASA's James Webb Space Telescope has captured bright auroral activity on Neptune." The same page: "Instead of being confined to the planet's northern and southern poles, Neptune's auroras are located at the planet's geographic mid-latitudes". That agrees with ovals about a 47° tilted axis. Dropped: the Voyager sheet's "The spacecraft also detected auroras, but much weaker than those on Earth and other planets." Its subject is unclear on its own.
- Mercury: none, as the spec expected. ESA's BepiColombo MIXS page describes an "auroral zone" it aims to confirm. Dropped: an aim, not a finding.
- Uranus, Neptune, Jupiter and Saturn state no auroral latitude, so their ovals are "position illustrative".

**Mars note**
- ESA Mars Express "Crustal fields on Mars" (https://sci.esa.int/web/mars-express/-/58555-crustal-fields-on-mars): "Mars has no global magnetic field, but does have many pockets of strong magnetism locked up in its crust, as indicated in this map, based on measurements made with NASA's Mars Global Surveyor (MGS)." Two JPL pages on the same topic refused the script (HTTP 403) and were not used.

**Numbers in quotes.** Earth's distance and latitude use digits. Jupiter's "three to seven million kilometers" needs number words and "million" in the quote checks. That is added to Task 2's interfaces and tests.

**Rulings on the open questions (2026-11-19, the user: "go with your recommendation on these and continue")**
1. **Jupiter's distance:** the Voyager fact sheet, "three to seven million kilometers". The NASA Science "1 to 3 million kilometers" sentence is not used.
2. **Missing distances:** the rule stays. Saturn, Uranus, Neptune and Mercury get no magnetopause, and the card says "not stated". NASA technical reports and paper abstracts are not used for field sentences.
3. **Today's tilt direction:** for Uranus and Neptune, the card's tilt row adds "direction as at the Voyager 2 flyby". Task 6 adds this to `fieldsRows`, with a test.

### Commits by task
| Task | Commits | What |
|---|---|---|
| 1 | `3042ea3`, `a6da946` | dipole geometry, ovals and magnetopause; branch review fixes (flattened feet, no guessed tilt) |
| 2 | `9e83518` | `fields.json`, quote checks with number words, the `fields` block in every details file, the tilt convention table |
| 3 | `43401c5`, `3805063` | the `'fields'` view, key 4, `view=fields`; fix round: Surface-only lines stay off Fields |
| 4 | `42b5a3a` | Fields opens like Surface; the camera frames the magnetosphere |
| 5 | `a6499ee`, `9dbd79b` | field lines, particles, magnetopause and aurora; fix round: no rebuild every frame at fast time |
| 6 | `86932e8` | the Fields tab, its card and the two illustrative labels |
| 7 | `d5b707a` | end-to-end tests, four goldens, the tuned look |
| 8 | `9bb284b` | these notes |
| Final fix wave | `7586f61`, `8f2c217`, `9cbeee9`, the `docs(vault)` commit | the Sources list; the minors; the Fields framing; these notes |

### Task 2 — Curated field sentences, schema and build (2026-11-19)
- **Built:** `pipeline/sources/fields.ts` (`verifyFields`), `pipeline/reference/fields.json`, the `fields` block in every details file (`FieldsSchema`, required), the `checkDetails` rules, and the fetch of the `fields.json` pages in `run.ts`. `quotedReference.ts` reads number words one to twenty and a "million" multiplier (shared across a range: "three to seven million"), "N radii", "N to M times the radius of …" and degrees. `TILT_LONGITUDE_SENSE` became `TILT_CONVENTION`: Jupiter `{ west, north }`, Neptune `{ east, north }`, Uranus `{ east, south }`.
- **Data:** Earth gets a magnetopause (6 to 10 radii), an aurora sentence and an oval latitude (65 to 70 degrees). Jupiter gets a magnetopause (3,000,000 to 7,000,000 km, nose 98.041962 radii) and an aurora sentence. Saturn, Uranus and Neptune get an aurora sentence only. Mars gets its crustal-field note. Mercury, Venus, the Moon and the Sun have no entry, so their `fields` is all null. Five new sources; the four NASA Science facts pages reuse their `interiors.json` entries.
- **Ruling (pre-flight):** `noseRadii` for a km quote is the km divided by `magnetosphere.referenceRadiusKm` (the fact sheet's cited model radius; Jupiter 71,398 km) when the body has a dipole, else by its cited equatorial radius. It is the radius the field data itself uses. Cost if wrong: 0.13 % on Jupiter's nose.
- **Online build:** "Wrote 10 bodies and 222 sources and 10 details files". The first try failed validation, because the four reused NASA Science pages had titles that differed from `interiors.json` ("Jupiter: Facts" against "Jupiter Facts"). The entries were copied exactly, and it passed. `npm run data:offline` gives the same line.
- **Tests:** the implementer's full run showed jsdom worker errors from their environment. The controller reran `npm test`: 127 files, 1,310 tests pass. Typecheck is clean. Honest gap: the dipole, `fields.ts`, schema and checks tests were written with their code, so no separate failing run was captured for them.
- **Review:** approved, spec compliant. The controller checked that the Jupiter and Earth quotes are on the cached pages (`ref-nasa-voyager-fact-sheet.html`, `ref-nasa-image-earths-magnetosphere.html`).
- **The card needs no divisor note:** Task 2's report asked for a card note on Jupiter's km divisor. The card shows the quote's own form ("3–7 million km"), never the radii, so none was added.
- **Deferred minors:** (a) `buildDetails.test.ts` does not test the "only when" half of a rule; (b) the 5-word case in `fields.test.ts` accepts either error; (c) the `fields.json` id `nasa-science-earth-facts` aliases the `interiors.json` id `nasa-science-earth` (resolved by URL; reuse the id); (d) `DEGREE_UNIT` also matches "degrees Celsius" (add a comment).

### Task 3 — The Fields view in the store, URL and keys (2026-11-19)
- **Built:** `ExploreView` and `ExploreTab` gain `'fields'`; `setTab('fields')` and `setView('fields')` drop the feature, the list and the layer and keep `lastInteriorView`; key 4 (Explore only); `view=fields` parsed. Every `view === 'whole'` and `view !== 'whole'` site was audited (the list is in the commit message of `43401c5`). Pins, the feature light and the radar tag stay Surface-only. Interior labels, layer anchors and layer picking now need Exploded or Half-section, so Fields is never read as an interior.
- **Ruling:** no URL writer exists in `src/` (only `parseUrlOverrides`), so `view=fields` is parsed, not emitted. The plan's "writer" line assumed one. Cost if wrong: none; the app never writes `view=` for the other views either.
- **Review: needs fixes, 1 Important.** `ExploreOverlay.tsx` used `!onInterior` to mean Surface, so Fields showed the radar tag, the feature-light tag and "No named surface features". Fix round 1 (`3805063`): a new `onSurface = tab === 'surface'` replaces every `!onInterior`; the kicker reads "Explore · Fields". A new test failed first and then passed.
- **Carried to Task 4:** `exploreTransition.ts:76` (`settled && view !== 'whole'`) would raise the interior open on Fields. Fixed in Task 4 with `interiorOpen`.
- **Carried to Task 6:** Fields had no details loading or error line (those lines were Surface-only). Task 6 added them.
- **Deferred minor:** `sectionVisible` and `featureTurnPlan` repeat a literal view union instead of a shared type.
- **Tests:** 127 files, 1,316 tests; typecheck clean. `hotkeys.test.ts` is not valid UTF-8 (older bytes); it was edited by a byte-safe script with CRLF kept.

### Task 4 — Transition and camera framing for Fields (2026-11-19)
- **Built:** `fieldsHalfHeightRadii(details)` and `FIELDS_FRAME_MARGIN` 1.15 in `src/camera/explore.ts`; `interiorOpen` and `exploreHalfHeight` in `exploreFrame.ts`. On Fields, `frame.explore.halfHeightRadii` eases from 1 to the Fields extent with the progress; `shiftRadii` 0, `planeOffset` 2, no explode. Values: Earth 10 × 1.15 = 11.5; Jupiter about 98.04 × 1.15; Saturn 3 × 1.15 (no magnetopause, so the last drawn shell); Venus and a missing details file 1.
- **The carried fix:** `stepTransition` still raises the progress to 1 on Fields (the camera ease needs it). So every consumer that read "progress above 0" as "interior open" now uses `interiorOpen`: `InteriorModel` (visibility and picking), `bodyPickable` and `ringsVisible` (and the `mapGaps` types). Fields keeps the rings and body clicks, as Surface does.
- **Tests:** 9 failed first (functions missing; `bodyPickable` and `ringsVisible` false on Fields). The three new transition tests (Fields from Whole, leaving half open reaches `CLOSED`, a body switch opens on Surface) passed before the change, because `stepTransition` handles any view; they stay as regression guards. 127 files, 1,329 tests; typecheck clean.
- **Review:** approved, spec compliant. The controller checked that `CameraSystem.tsx:236` applies `exploreFitScale(shown.halfHeightRadii)`, so the Fields framing reaches the camera.
- **Deferred minors:** the Fields transition tests are regression guards only, with no test of the hook wiring; `rings.ts` imports `interiorOpen` from `scene/interior/exploreFrame` (a cross-folder import; it could live somewhere neutral); the import order in `exploreFrame.test.ts`; `explore.test.ts` hardcodes Jupiter's 98.04 from the built data.

### Task 5 — Drawing the field, the magnetopause, the particles and the aurora (2026-11-20)
- **Built:** `src/scene/fields/` with `fieldsLook.ts`, `fieldsGeometry.ts` (pure), `fieldsUniforms.ts`, `FieldLines.tsx`, `FieldParticles.tsx`, `Magnetopause.tsx`, `AuroraOvals.tsx` and `FieldsModel.tsx`, mounted by `BodyMesh` beside `InteriorModel`. `quality.ts` gains `fieldLongitudes` (8, 8, 4) and `fieldParticles` per track (3, 2, 0) for High, Medium and Low.
- **Ruling:** an aurora oval with a quoted range (Earth 65 to 70 degrees) is drawn as a soft band from `from` to `to` magnetic latitude. With no quoted latitude it sits at `AURORA_DEFAULT_LAT_DEG` 70 with an illustrative width of 5 degrees. The spec says "at the quoted auroral latitude"; a range has two ends. Cost if wrong: a look change in `fieldsLook.ts` and `AuroraOvals.tsx` only.
- **Readings of the brief:** `TAIL_LENGTH` 3 is in nose distances (a fixed radius would not suit both Earth and Jupiter). Any point outside the magnetopause is dropped, not only on the day side; in practice only the day side is ever cut.
- **Refine passes (screenshots in the ledger's `shots/task-5/`):** pass 1 had a bright magnetopause blob, grey even lines and a white knot at Jupiter's line feet. Pass 2 cut the magnetopause opacity (base 0.025 to 0.006, rim 0.32 to 0.16) and measured the line fade to the outer shell; side views showed the nose to the Sun and the tail away from it. Pass 3: lines run from the body's colour (saturation raised) to a cool tint outward; the inner brightness is scaled down for wide fields (Jupiter's knot gone); the magnetopause softer (base 0.004, rim 0.09, power 3.5); particles smaller and pale blue, 3 per track on High; the shimmer softer (depth 0.3). Checklist: lines tilt with the cited axis, the nose faces the Sun, ovals ring the magnetic poles (Uranus's far off the spin pole).
- **Carried to Task 7 (look loop):** the sunlit entry hides the tail's shape and puts Jupiter's camera near the shell; particles read as stars on wide views; Earth is small in the frame.
- **Noted:** the implementer started one Playwright run while the last one was still closing, so two overlapped briefly. The second failed to connect and was rerun alone; nothing lasting.
- **Review: needs fixes, 2 Important.** (1) The Sun direction in the body frame turns at the spin rate, so the "rebuild past 1 degree" rule rebuilt the geometry, the data texture and the material every frame at fast time. (2) The test "draws nothing for a nose inside the body" only checked finiteness.
- **Fix round 1 (`9dbd79b`):** the Sun's two rules (the night-side tail stretch and the magnetopause cut) moved into the shaders (`FIELDS_SUN_GLSL`, a `uNose` uniform). The buffers now depend only on the axis, the nose, the quality level and the flattening (`fieldShellLines`, `lineSegmentBuffers`), so nothing is rebuilt while time plays. `tailStretch` is the CPU twin of the shader, and a test replays the buffers through it for three Sun directions. A nose at or inside the body now draws nothing, and the test asserts that. The shader cuts per pixel, not per segment; for Earth and Jupiter nothing is cut, so the picture is unchanged.
- **Tests:** 129 files, 1,348 tests, then 1,353 after the fix; typecheck clean.
- **Deferred minors:** `matchMedia` is called every frame (`FieldsModel.tsx`); the comment in `AuroraOvals.tsx` says the shimmer freezes when time is frozen, but it runs on the wall clock; `FieldParticles` builds its resources even when empty; uniforms are defaulted and then set in effects; `uNose` is 0 until the first frame (the group is hidden then); the `tailStretch` code in `FIELDS_SUN_GLSL` is dead in the `FieldLines` fragment shader; the GLSL rules are covered only by the CPU replay, a constant test and a screenshot.

### Task 6 — The Fields tab, card and labels (2026-11-20)
- **Built:** `fieldsModel.ts` (`fieldsRows`, `fieldsSentences`, `FIELDS_NOTE`, the two label texts) and `FieldsCard.tsx`; a third tab "Fields" (key 4); the labels "Field lines · illustrative shape" (dipole bodies) and "Aurora · illustrative" (bodies with an aurora sentence), on Fields only; "Loading the field data…" and "Could not load the field data." with Retry. The card opens by default on Fields. `detailsSourceOrder` appends the `fields` sources last. Beyond the brief's file list, so Esc can see the card: `exploreStore` gains `fieldsCardOpen` and `closeFieldsCard()`, and `hotkeys.ts` closes the card on Esc before leaving.
- **Rows:** Tilt reads "Dipole pole 80.65° N, 72.68° W" for Earth, "9.4° toward 200.1°" for Jupiter, "0° · aligned with the spin axis" for tilt 0, and adds " · direction as at the Voyager 2 flyby" for Uranus and Neptune (ruling 3). Offset reads "0.076 R · not drawn". Magnetopause reads "6–10 Earth radii" or "3–7 million km", or "not stated" with no citation. Aurora latitude reads "65–70°", or "position illustrative" with no citation.
- **Ruling:** the fixed line "The field's shape, the particles and the aurora are drawn for illustration. Only the numbers above are data." shows only on cards with rows (dipole bodies). Venus, Mars, the Moon and the Sun draw nothing and have no numbers above it. The global constraint's intent is to label drawn illustration. Cost if wrong: one condition in `FieldsCard`.
- **Tests:** 10 failed first; then `src/ui` 27 files, 312 tests, and the full run 131 files, 1,375 tests; typecheck clean. Existing citation numbers are unchanged for all ten bodies.
- **Review:** approved, spec compliant. The phone-width card layout was left to Task 7's layout test.
- **Deferred minors:** the radii noun comes from the body id (`fieldsModel.ts`; fine for Earth, the only body with a radii quote); no store test for the card's reset on leave and enter; Fields with details `missing` shows nothing (as Surface does); the placement of `.explore-card__lead` in the CSS.

### Task 7 — End-to-end, goldens and the visual loop (2026-11-20)
- **Built:** `e2e/fields.spec.ts` (6 tests: `view=fields` on Earth; key 4 and back with key 1; Venus's note and no labels; the Esc order; the card's ✕ and reopening; leaving mid-transition, restore diff 0.007 against noise 0.002). A layout test at the five viewports: the Fields card, the tab switch and the top bar stay apart, the card stays on screen and the page does not scroll. Goldens `9-earth-fields`, `9b-jupiter-fields`, `9c-uranus-fields`, `9d-phone-earth-fields` (`jd=2461317.5`, `pause=1`, `quality=high&fx=1`, reduced motion), copied to `Assets/m2b4b/`.
- **Focused run:** `npx playwright test e2e/fields.spec.ts e2e/golden.spec.ts e2e/layout.spec.ts e2e/explore.spec.ts e2e/features.spec.ts --reporter=line`, one run: 128 passed (17.9 min). An earlier run of the same set had 1 failure and 127 passes: the new mid-transition test saw open, then closed, with no frame between. Cause: one SwiftShader frame under parallel workers was longer than the whole close (`stepTransition` does not clamp the frame time; the fade is 0.6 s). The test now records each sample's time and accepts a part-closed sample or a close of at least 540 ms. The same slow-frame risk exists in the interior mid-transition test in `explore.spec.ts`; it passed in both runs and was not changed.
- **Tuned values (`fieldsLook.ts`), each with its reason:**
  - `PARTICLE_LOOK.color` `#bfe6ff` to `#6cc8ff`: near-white particles read as stars on every wide view; a cyan close to the lines' cool tint reads as beads on the lines.
  - `PARTICLE_LOOK.sizePx` 2.6 to 1.8: at 2.6 px with bloom they were the size of the brighter stars.
  - `PARTICLE_LOOK.opacity` 0.85 to 0.55: they now sit under the lines' brightness, not above it.
  - `LINE_LOOK.tintMix` 0.75 to 0.85: Jupiter's outer lines read grey (the beige body colour mixed 75 % toward blue); at 0.85 they read cool and the warm-to-cool gradient stays.
  - `AURORA_GAIN` 1.4 to 1.0: the giants' ovals clipped to a hard white ring, and Earth's green core edged toward white; at 1.0 the colours hold.
  - `AURORA_LOOK.giant.fringe` `#c9a6ff` to `#8f6bff`: with the fringe equal to the core the ring had no soft edge; a deeper violet glow outside the band reads as aurora. The core stays `#c9a6ff`.
  - `AURORA_SOFT_DEG` 2.5 to 3.5: a wider soft glow beyond each band edge, for the same reason.
  - Kept on purpose: `LINE_LOOK.inner` and `outer` (readable on all six, not cluttered), `MAGNETOPAUSE_LOOK` (a clear boundary in side views; the face-on disc is faint), `FIELD_LONGITUDES`, the tail constants, `SHIMMER`, Earth's aurora colours.
- **Refine passes (ledger `shots/task-7/`):** pass 1 shot all ten bodies at 1280×720 and 390×844, plus side views of the six dipole bodies; pass 2 after the tuning; pass 3 Earth's oval from above the pole, ringing the magnetic pole where the lines meet. The four bodies with no global field show only the globe and the card's cited sentence.
- **Ruling:** four framing problems stay out of Task 7 and go to the final review's fix wave as one item. Task 7's scope is `fieldsLook.ts` tuning only, and these live in the camera, Explore and the card layout. Cost if wrong: the goldens are re-shot once after the framing fix. The four: (1) on a phone the card, a bottom sheet, hides the lower half of the magnetosphere (golden `9d`); (2) Explore enters on the sunlit side, so on Fields the Sun is near the camera and the tail runs into the screen; (3) for Jupiter the frame fits the 98-radii nose, so the camera sits near the shell and the globe is a few pixels wide; (4) Earth is small, and its aurora shows only after zooming in. The implementer's ideas: shift the phone framing up or open the card collapsed; enter Fields about 90 degrees from the Sun; a larger margin for wide fields. **This item is open.** *(Closed in the final review fix wave, below.)*
- **Controller's look at the goldens:** Earth (9) reads well; Jupiter's globe (9b) is nearly invisible, which confirms the framing item.
- **Also noted:** the four bodies with a dipole but no quoted magnetopause (Mercury, Saturn, Uranus, Neptune) draw only the three inner closed shells. They read well, but they are compact beside Earth and Jupiter.
- **Review:** approved, spec compliant. The commit trailer was checked.
- **Deferred minors:** the reversal fallback in `fields.spec.ts:231-233` is weak (`closedAt` defaults to Infinity; assert the reversal, and use the fallback only when finite), the flakiest test; the error-listener boilerplate in `golden.spec.ts:277-281` is copied; in `golden.spec.ts:266-298` `aurora` is always true, a dead branch; `fields.spec.ts:109` `toBeFocused` couples the test to Task 4's focus.

### Task 8 — Documentation (2026-11-20)
- Updated the architecture notes ([[core]], [[pipeline]], [[scene]], [[state]], [[ui]], and one line in [[camera]]), the new data note [[Magnetosphere and aurora sentences (curated)]], the spec's "Amended while building", this record, the session note, `Start here.md` §6, [[Home]], [[Changelog]], the carry-over note, [[Rules]], [[Decision register]], [[Code quality and requirements]] and `README.md`. [[Sources register]] regenerated with `node scripts/sources-register.mjs` (222 sources). The script's two heading links (`Rules#Sources`, `Decision register#Sources`) pointed at headings that do not exist; they now name `1. Sources` and `3. Data and sources`. Its "Sources considered and not used" table gains the NASA technical reports and NTRS abstracts for magnetopause distances.
- Checks from PowerShell: `npm test` 131 files, 1,375 tests pass; `npm run typecheck` clean; `npm run data:offline` "Wrote 10 bodies and 222 sources and 10 details files", with only the `generatedAt` stamps changed (restored, so no data file is in the commit). Every vault link resolves (873 checked by a script), except the example `[[create a link]]` in `Welcome.md`, Obsidian's own starter note, which is left as it is.
- **Open, for the whole-branch review:** the Fields framing item (Task 7 ruling) and the deferred minors above.

### Final review fix wave (2026-11-20)
The whole-branch review of `db60f88..9bb284b` found the branch ready "with fixes": two Important items and eight minors to fix now. One fix wave, in the ledger's `final-fix-list.md`.
- **I1, the Fields card's Sources list (fixed).** The list was copied before the lead, aurora and note sentences cited their sources, so their `[n]` linked to a missing anchor (Earth's aurora, Jupiter's, Uranus's), and Venus, Mars, the Moon and the Sun had no list. The ids now come from the data (rows and sentences), in number order, before rendering. A test over all ten bodies checks every `[n]` has its `li#fields-source-<id>`; it failed for nine bodies first (Saturn's aurora source is also a row's). The Venus end-to-end test now expects the list.
- **I2, the Fields framing (fixed; closes the Task 7 item).** Pure functions in `src/camera/explore.ts`, each tested first (21 tests failed first):
  - `fieldsFrame(details)` → `{ frame, full }` replaces `fieldsHalfHeightRadii`. `full` = 1.15 × max(outermost drawn shell, nose); `frame` = the same with the extent capped at `FIELDS_FRAME_CAP_RADII` 12. 1 when no axis is drawn (as `FieldsModel`). The test computes Jupiter's nose from the data (the hardcoded 98.04 is gone).
  - `fieldsFitScale(frame, fov, aspect, insetFrac)` fits both axes. **Deviation from the fix list:** the list gave frame / (tan(fov/2) × min(1, aspect) × (1 − inset)); that multiplies the width and height limits, so on a phone with the sheet open the field filled only half the width (seen in the first phone screenshot). The free area's half-width is aspect and its half-height is 1 − inset (both × tan(fov/2) × distance), so the fit is frame / (tan(fov/2) × min(aspect, 1 − inset)). With no sheet it is the list's formula.
  - `fieldsZoomFit(fit, orbit, entry)` = 1 + (fit − 1) × clamp((orbit − 1.2) / (entry − 1.2), 0, 1): the zoom-in reaches 1.2 R. `fieldsMaxOrbitRadii` = 9 × max(1, full / frame) on Fields (Jupiter about 73 R of orbit, so the zoom-out shows the whole 98 R nose). When the limit drops (leaving Fields zoomed out) the camera flies in instead of jumping.
  - `fieldsAzimuth(body, sun, az)`: the Sun's azimuth ± 90°, the side nearer the current view. `CameraSystem` turns there with the feature turn (0.8 s) each time the store's view becomes Fields, once the details are known, for a body with a drawn field (frame > 1). **Ruling:** a body with nothing drawn (Venus, Mars, the Moon, the Sun) does not turn; there is no tail to show, and the sunlit view reads better. Cost if wrong: one condition. `featureTurnPlan` cancels only on Exploded and Half-section, and its `view` is typed `ExploreView`.
  - Phone sheet: `FieldsCard` (on `narrow`) writes its `offsetHeight` / `innerHeight` into `exploreStore.insetBottom` (`setInsetBottom`, kept within 0 and 0.8) from a ResizeObserver and window resize; 0 when it closes. `offsetHeight`, because the sheet slides in with a transform. The camera eases toward it (`approachInset`, rate 8 per second, about 0.4 s; reduced motion cuts), scales it by the Fields progress (so nothing jumps at the start or end of the view), and `fieldsInsetOffset` moves the camera and look-at toward screen-down by inset × tan(fov/2) × distance.
- **Final constants, each with its reason:** `FIELDS_FRAME_CAP_RADII` 12 (Earth's 10 R nose fits whole at 11.5 R; Jupiter opens on its shells to L = 12 with the globe about 25 px across its radius at 1280×720; a smaller cap would cut Earth); `FIELDS_FRAME_MARGIN` 1.15 (unchanged; the lines and the nose clear the screen edge); turn 0.8 s (the feature turn's time, unchanged; it reads as one deliberate move); inset rate 8 per second (follows the sheet's slide-in without lag); inset cap 0.8 (a sheet can never take the whole screen; CSS caps it at 52 dvh anyway).
- **Screenshots (1280×720 and 390×844):** Earth side-on, the nose to the Sun's side and the tail across the screen, globe about 30 px radius; Jupiter's globe clearly visible inside its inner shells, the outer shells past the screen edge until the user zooms out; Uranus framed at 3.45 R, lit from the side; Venus unchanged (no turn), with its Sources list. On the phone the body sits in the middle of the free area above the sheet, and the field fills the width. Zooming in reaches the cloud tops on Earth and Jupiter, desktop and phone.
- **Minors fixed:** M1 "No field data yet" on Fields for a body with no details file; M2 Venus's radar tag shows on Fields when the global radar toggle is on (`!onInterior`; the `!!details` guard kept, so nothing shows while loading, as before); M6 stale comments (keys 1–4; the shimmer runs on the wall clock); M7 `buildFieldLines` and the CPU `tailStretch` documented as test-only replays of the shader; T2(d) `DEGREE_UNIT` no longer reads a temperature ("degrees Celsius", "°C", "degrees F", "Kelvin"), with a test that failed first, and `npm run data:offline` still verifies every quote; T7 the mid-open reversal test asserts the view closed before the timing fallback; T8a the dropped Webb sentence now uses the page's curly apostrophes (all three); T8b Task 8's commit is `9bb284b`.
- **Left (ruled out):** M3, M4, M5, and the other deferred minors. M3–M5 are in [[2026-10-05-m2a1-carry-over]].
- **Checks:** `npm test` 131 files, 1,405 tests (was 1,375); `npm run typecheck` clean; `npm run data:offline` unchanged but for the `generatedAt` stamps (restored). The focused end-to-end set (`fields`, `golden`, `layout`, `explore`, `features`) in one run: 128 passed (17.6 min). Only the four Fields goldens changed; they are re-shot in `Assets/m2b4b/`. Commits: `7586f61` (Sources list), `8f2c217` (minors), `9cbeee9` (framing) and the `docs(vault)` commit.

### Final fix wave — scoped re-review (2026-11-20)

- **Verdict:** every finding addressed (I1; I2 a–f; M1, M2, M6, M7; T2(d), T7, T8a, T8b; the docs pass). No new Critical or Important problem. The docs commit is `7ba3725`.
- **Parked Minor.** `featureTurnPlan` no longer cancels a turn when the view goes from Fields to Surface. So if the user leaves Fields within 0.8 s of entering it, the side-on turn finishes on Surface. **Ruling:** leave it. The turn is short, and any input cancels it. Cost if wrong: Surface opens about 90° away from the sunlit side for that one visit. The fix is to cancel the Fields turn when the view is no longer `'fields'`. It is in [[2026-10-05-m2a1-carry-over]].
