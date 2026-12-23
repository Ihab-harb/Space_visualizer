---
title: M2c.1 Stylized meshes and palettes — Implementation Plan
date: 2026-11-28
status: implemented and verified (program Step 3)
milestone: M2c.1 (program Step 3)
tags: [plan, m2c, exhibit, pipeline]
---

# M2c.1 Stylized meshes and palettes Implementation Plan

Back to [[Home]] · Spec: [[2026-11-28-m2c-exhibit-design]] (§4) · Program: [[2026-11-27-next-ten-steps]] (Step 3) · Follows the H2 plan (Step 2) · Decision: [[0011-exhibit-stylized-models]] · Source: [[USGS Venus Magellan Global Topography]] · Architecture: [[pipeline]], [[core]] · Handbook: [[Rules]], [[Methodology]]

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a pipeline step, `npm run exhibit`, builds one deterministic stylized model per body (heights on a shared level-5 icosphere, a palette index per face, 8 colours, provenance) from the cached official rasters, and `npm run data` merges and checks them.

**Architecture:** the icosphere, the file schemas and the base64 codec are pure code in `src/core/exhibit/`, shared with the app (M2c.2). The builder lives in `pipeline/exhibit/`: grid readers on top of `pipeline/textures/rasters.ts`, OKLab and a deterministic k-means, the per-kind model builders (rocky, giant, Sun), and an orchestrator that writes `public/data/solar-system/exhibit/<id>.json` plus `index.json`. `pipeline/run.ts` merges the index into `bodies.json` (an optional `exhibit` ref per body) and `sources.json`, and fails on any mismatch.

**Tech Stack:** the existing stack (TypeScript strict, Node 24, `tsx`, `sharp` 0.35, Zod 4, Vitest with globals off). `node:crypto` for SHA-256. No new dependencies.

**Spec:** `Space_visualizer/Specs/2026-11-28-m2c-exhibit-design.md`, §4 (and §4.6 for the budget). Executors read both.

**Branch:** `m2c1-stylized-data`, created in place from `h2-carry-over` (program plan: branches stack locally). Not pushed; no PR (program Ruling P3).

## Global Constraints
- Every rule in [[Rules]] holds. Official sources only. **The only new source is `usgs-venus-magellan-topography`**; its note exists. No value shown in the app changes in this step.
- Icosphere: `EXHIBIT_LEVEL = 5`, **10,242 vertices, 20,480 faces**; base vertices and the split rule exactly as spec §4.2.
- Grid **360 x 180** (1°) for heights and colours. Relief **k = max(1, floor(0.03 × R_m / span_m))**, R the catalogue's `shape.equatorialRadiusKm` × 1000.
- Palette **8** colours, OKLab k-means, quantile start, ≤ 50 rounds, sorted darkest first; no-data grey **`#4a4a4a`** as the last entry (then 7 clusters). Venus base colour **`#e2c48e`**, factor **0.25 + 0.75 g** in linear sRGB. Sun base **`#ffd27a`**, shade i lightness **L0 × (0.72 + 0.04 i)**, 162 granules (level-2 icosphere), `hash32` as spec §4.4.
- Budget **65,536 bytes per file, 655,360 bytes in all.** Over budget: the build fails and writes nothing.
- **Deterministic:** model files have no build time. Two offline runs on the same cache give identical SHA-256 for every file.
- `npm run data` and `npm run data:offline` never read `pipeline/raw/textures/`. `npm run exhibit` and `npm run textures*` run on this machine only (GB inputs).
- **No perf run in this step:** it changes no runtime code (program Review Focus 1 applies from M2c.2 on).
- Placement guards (spec §4.7): colour agreement r ≥ 0.85 true, ≤ 0.5 under the mirror, the half turn and the flip; relief agreement r ≥ 0.5 true, ≤ 0.2 transformed. Thresholds move only as spec §4.7 says, recorded in spec §13.
- Windows: `npm test` and `npm run typecheck` from PowerShell (put `C:\Program Files\nodejs` first on PATH if node 20 resolves). Never stop processes by name.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Stage files by name. The vault is updated in the same piece of work. Plain, short sentences.

## Review Focus
1. **A raster with NoData or unmapped pixels** (Venus topography −32768, Venus radar 0, OPAL's black and streaked rows). Expected: no NoData value ever enters an average; a vertex with no data is filled from its neighbours and counted; a face with no colour gets the grey no-data entry. Pinned in Task 3 (`boxAverage` with a NoData block gives NaN there and the right mean elsewhere; `readBandFloat` with `noData` gives NaN for an all-NoData cell instead of throwing) and Task 4 (a vertex in a NaN hole is filled; `filledVertices` counts it).
2. **A rebuild on the same cache** (a second `npm run exhibit -- --offline`, or another machine with the same `sharp`). Expected: byte-identical files. Pinned in Task 2 (k-means returns the same palette and assignment for a shuffled-then-restored input and on a second call) and Task 6 (`serializeModel` twice gives the same string; no ISO date in it), checked for real in Task 8.
3. **A body with a flat or tiny relief span** (a giant, the Sun, or a DEM read as all zeros by mistake). Expected: giants and the Sun have `heightsM: null` and `reliefExaggeration: null`; a rocky span of 0 gives k = 1, and the build fails loudly when a rocky body's span is under 100 m (a sign the DEM was misread). Pinned in Task 4.
4. **A committed file that no longer matches the index** (edited by hand, truncated, or rebuilt without rerunning the data step). Expected: `npm run data:offline` fails and names the file and the reason; `public/data` is untouched. Pinned in Task 7 (`validateExhibit` with a wrong SHA-256, a wrong count, an out-of-range palette index, an unknown source, a file over budget).
5. **A mirrored, shifted or flipped model** (the shared longitude code mirrored, a product's longitude origin wrong, a row order flipped). Expected: a placement guard fails. Pinned in Task 8: every rocky body fails its colour guard under the mirror, the half turn and the flip, and its relief guard (Venus: Maxwell) under the half turn and the flip; the giants fail their colour guard under the flip; each is shown on deliberately transformed samplers and, in Step 4, on synthetic models built mirrored, turned and flipped.

---

## File Structure
| File | Responsibility |
|---|---|
| `src/core/exhibit/icosphere.ts` (new) | The level-n icosphere, vertex and face-centroid longitude and latitude, neighbours |
| `src/core/exhibit/codec.ts` (new) | base64 for Int16 and Uint8 arrays (Node and browser) |
| `src/core/exhibit/schema.ts` (new) | `ExhibitModelSchema`, `ExhibitIndexSchema`, the budget constants |
| `src/core/catalog/schema.ts` | `ExhibitRefSchema`; `BodySchema.exhibit` (optional) |
| `pipeline/exhibit/oklab.ts` (new) | sRGB ↔ OKLab, hex |
| `pipeline/exhibit/palette.ts` (new) | Deterministic weighted k-means |
| `pipeline/exhibit/grids.ts` (new) | Input tables, grid readers, box average, bilinear, neighbour fill |
| `pipeline/exhibit/model.ts` (new) | Rocky, giant and Sun model builders (pure) |
| `pipeline/exhibit/build.ts`, `run.ts` (new) | Orchestration, provenance, serialization, budget, promote |
| `pipeline/textures/rasters.ts` | `noData` and `kernel` options |
| `pipeline/textures/manifest.ts`, `build.ts` | The `venus-topography` product and source; export `EARTH_LAND`, `EARTH_WATER` |
| `pipeline/run.ts`, `pipeline/build/buildSolarSystem.ts`, `pipeline/build/validate.ts` | Merge the index; `validateExhibit` |
| `pipeline/exhibit/guards.ts` (new), `guards.test.ts`, `placement.test.ts` (new) | Samplers, transforms and correlations; guards on the committed models |
| `public/data/solar-system/exhibit/*.json` (new, committed) | Ten models and the index |
| `package.json`, `docs/SETUP.md`, vault notes | The script and the docs |

---

## Refresh check (before Task 1)
- [x] `git log --oneline h1-performance..h2-carry-over` and the H2 plan's Execution record: note anything H2 changed in `pipeline/textures/rasters.ts`, `fetchBinary.ts` (the carry-over's `fetchBinary` items), `pipeline/run.ts` and `src/core/catalog/schema.ts`. Adjust the signatures below if H2 moved them.
- [x] The carry-over note after H2's triage: the items labelled "move to M2c" that touch the pipeline (expected: none, or "download checksums", which Task 6 answers in part by recording SHA-256 per input). Add any such item to the task that owns the file.
- [x] `ls pipeline/raw/textures` still lists the 14 cached products of spec §4.1 (earth-day, earth-topography, earth-bathymetry, mars-color, mars-dem, mercury-color, mercury-dem, moon-color, moon-dem, venus-radar and the four OPAL maps; only `venus-topography.tif` is missing). If one is missing, Task 8 downloads it with `npm run exhibit` (network).
- [x] `npm test` count and `npm run data:offline` output at the start ("Wrote 10 bodies and 222 sources and 10 details files" before H2); record both in the Execution record.
- [x] HEAD `https://planetarymaps.usgs.gov/mosaic/Venus_Magellan_Topography_Global_4641m_v02.tif` still answers (302 to the USGS bucket, 67,142,279 bytes).

December 1 preflight. H2 preserved the `fetchBinaryCached` signature. It now checks the source URL and validates a download before publishing it. The data build logs parser warnings and prunes stale details after validation. The raster helpers and catalog schema retained their interfaces. At preflight 1,662 unit cases passed. After the cache publication fix, the offline pipeline reproduced all 14 JSON files apart from generated timestamps, with 10 bodies, 222 sources and 10 details files. The triage has no M2c pipeline checksum item, and Task 6 still records SHA-256 provenance. All 14 expected rasters are cached. A HEAD request to the USGS Venus product redirected to its S3 object and returned HTTP 200 with 67,142,279 bytes.

### Task 1: The shared icosphere, codec and schemas

**Files:**
- Create: `src/core/exhibit/icosphere.ts`, `icosphere.test.ts`, `codec.ts`, `codec.test.ts`, `schema.ts`, `schema.test.ts`
- Modify: `src/core/catalog/schema.ts` (+ `schema.test.ts`)

**Interfaces:**
- Consumes: `surfaceDirection` from `src/core/frames/surfacePoint.ts` (convention only); `SourceSchema`.
- Produces:
  - `EXHIBIT_LEVEL = 5`, `EXHIBIT_VERTEX_COUNT = 10242`, `EXHIBIT_FACE_COUNT = 20480`.
  - `interface Icosphere { level: number; positions: Float64Array /* 3 per vertex, unit */; faces: Uint32Array /* 3 per face, CCW from outside */ }`.
  - `icosphere(level: number): Icosphere`; `exhibitSphere(): Icosphere` (level 5, built once and cached).
  - The base faces and the split order exactly as spec §4.2 (north cap (0, 1+i, 1+n), upper band (1+i, 6+i, 1+n), lower band (6+i, 6+n, 1+n), south cap (11, 6+n, 6+i), n = (i+1) mod 5; children (a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca), face by face).
  - `vertexLonLat(s: Icosphere, i: number): { lonDeg: number; latDeg: number }` (lon in (−180, 180], from `atan2(y, x)`; lat from `asin(z)`); `faceCentroidLonLat(s, f)` (of the normalised mean of its three vertices); `vertexNeighbours(s): Uint32Array[]`.
  - `faceAt(s: Icosphere, latDeg: number, lonDegE: number): { face: number; bary: [number, number, number] }`: the face whose spherical triangle holds the direction, with barycentric weights summing to 1 (a lookup grid built once per sphere; M2c.2's `exhibitRadiusAt` and Task 8's samplers use it).
  - `encodeInt16(a: Int16Array): string`, `decodeInt16(b64: string, count: number): Int16Array` (little-endian), `encodeUint8`, `decodeUint8(b64, count)`. They throw when the decoded length is not `count`.
  - In `src/core/catalog/schema.ts`: `ExhibitCitationSchema = { sourceId: string; derivation: string }`; `ExhibitRefSchema = { file: string (matches /^solar-system\/exhibit\/[a-z0-9-]+\.json$/); sha256: /^[0-9a-f]{64}$/; bytes: int > 0; reliefExaggeration: int ≥ 1 | null; paletteSize: int 1..8; elevation: ExhibitCitation | null; colour: { sourceId: string | null; derivation: string }; illustrative: boolean; noData: string | null }`; `BodySchema` gains `exhibit: ExhibitRefSchema.optional()`; `type ExhibitRef`.
  - In `src/core/exhibit/schema.ts`: `EXHIBIT_BUDGET = { fileBytes: 65_536, totalBytes: 655_360 } as const`; `ExhibitModelSchema` with the fields of spec §4.5 (`schemaVersion: 1`, `bodyId`, `level: 5`, `heightsM: string | null`, `faces: string`, `palette: string[]` of `#rrggbb`, 1 to 8, `noDataIndex: int | null` (< palette length), `reliefExaggeration: int ≥ 1 | null`, `heightRangeM: [number, number] | null`, `illustrative: boolean`, `provenance: { elevation: ExhibitCitation | null; colour: { sourceId: string | null; derivation: string }; inputs: Array<{ product: string; sourceId: string; cacheName: string; bytes: number; sha256: string; retrievedAt: string (iso date) }>; grid: { width: 360; height: 180 }; filledVertices: int ≥ 0; noDataFaces: int ≥ 0; generator: { version: 1; sharp: string } }`); `ExhibitIndexSchema = { schemaVersion: 1; sources: Source[]; bodies: Record<string, ExhibitRef> }`; types `ExhibitModelFile`, `ExhibitIndex`.

- [x] **Step 1: Write the failing tests.**
  - `icosphere(0)`: 12 vertices and 20 faces; vertex 0 is (0, 0, 1), vertex 11 is (0, 0, −1); vertex 1 has latitude `atan(0.5)` in degrees (26.565051…, 1e-9) and longitude 0; vertex 6 has latitude −26.565051… and longitude 36. Faces 0, 5, 10 and 15 are (0, 1, 2), (1, 6, 2), (6, 7, 2) and (11, 7, 6).
  - `faceAt` for each level-5 face centroid returns that face with all weights near 1/3 (1e-6), and for each vertex a face that contains it with that vertex's weight 1 (1e-9).
  - `icosphere(5)`: 10,242 vertices and 20,480 faces; every vertex has length 1 (1e-12); every face's normal `cross(b − a, c − a)` points outward (dot with the centroid > 0); every edge is shared by exactly two faces.
  - A pinned checksum: FNV-1a 32-bit over the level-5 positions rounded to 1e-9 and the face indices. The value is recorded on the first green run, written into the test and into the Execution record, and never changed afterwards (a regression guard, since the app and the pipeline must build the same sphere).
  - `vertexLonLat` agrees with `surfaceDirection` (round trip for 100 vertices, 1e-9).
  - Codec: random Int16 including −32768 and 32767, and Uint8 0 to 255, round-trip exactly; a wrong `count` throws.
  - Schema: a valid model fixture parses; `level: 4`, a 9-colour palette, `noDataIndex` equal to the palette length, and a `generatedAt` key (strict object) each fail. `BodySchema` parses a body without `exhibit` and one with a valid ref; a ref file `../x.json` fails.
- [ ] **Step 2: Run them to see them fail.** `npx vitest run src/core/exhibit src/core/catalog/schema.test.ts` → FAIL (modules not found).
- [x] **Step 3: Implement** the three modules and the schema change. Use `.strict()` on the model and ref objects. The codec uses `Buffer` when it exists, else `atob`/`btoa`.
- [x] **Step 4: Run them to see them pass.** Same command → PASS. Then `npm run typecheck` → clean; `npm test` → all pass.
- [x] **Step 5: Commit** `feat(exhibit): shared icosphere, codec and model schemas`.

### Task 2: OKLab and the deterministic k-means

**Files:**
- Create: `pipeline/exhibit/oklab.ts`, `oklab.test.ts`, `palette.ts`, `palette.test.ts`

**Interfaces:**
- Produces:
  - `srgb8ToLinear(c: number): number`, `linearToSrgb8(c: number): number` (rounded, clamped 0..255); `srgb8ToOklab(r, g, b): [number, number, number]`; `oklabToHex(lab: readonly [number, number, number]): string` (lower-case `#rrggbb`); `hexToOklab(hex: string)`.
  - `kmeansPalette(points: Float64Array /* 3 per point, OKLab */, k: number, opts?: { weights?: Float64Array; maxRounds?: number /* 50 */ }): { centres: Float64Array /* 3 per centre, sorted by L, then a, then b */; assignment: Uint8Array }`. The start, rounds, ties and empty-cluster rule are spec §4.4. With fewer distinct points than k it returns fewer centres.

- [x] **Step 1: Write the failing tests.**
  - OKLab: `#ffffff` → (1, 0, 0) and `#000000` → (0, 0, 0) within 1e-6; `oklabToHex(hexToOklab('#4a4a4a'))` is `'#4a4a4a'`; `#ffd27a` round-trips exactly.
  - k-means: three tight clusters of 50 points each around three OKLab colours with k = 3 give centres within 0.01 of them, sorted by L, and every point assigned to its own cluster.
  - The same input twice gives identical `centres` and `assignment` (`toEqual` on the typed arrays).
  - A point set with 5 distinct colours and k = 8 gives 5 centres. An input that empties a cluster on round 1 (a far outlier plus two clusters, k = 3) still returns 3 centres, the outlier its own.
  - Weights: two clusters, one with weights 10, move the single centre (k = 1) toward the heavy cluster (weighted mean, 1e-12).
- [ ] **Step 2: Run them to see them fail.** `npx vitest run pipeline/exhibit` → FAIL.
- [x] **Step 3: Implement** both modules with `Float64Array` arithmetic only (no `Math.random`).
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(exhibit): OKLab and a deterministic k-means palette`.

### Task 3: Grids from the rasters, and the Venus topography product

**Files:**
- Create: `pipeline/exhibit/grids.ts`, `grids.test.ts`
- Modify: `pipeline/textures/rasters.ts` (+ `rasters.test.ts`), `pipeline/textures/manifest.ts` (+ `manifest.test.ts`), `pipeline/textures/build.ts` (export `EARTH_LAND`, `EARTH_WATER`)

**Interfaces:**
- Consumes: `readBandFloat`, `readRgb8`, `desaturateRgb`; `calibrateMask`, `thresholdMask`; `PRODUCTS`, `ProductId`; Task 1's sphere helpers.
- Produces:
  - `readBandFloat(file, w, h, band?, opts?: { unsigned16?: boolean; noData?: number; kernel?: 'lanczos3' | 'nearest' })`. With `noData`, the signed and unsigned strip readers skip pixels equal to it, and a cell with no valid pixel is NaN (no throw). `kernel` applies to the sharp path (default `'lanczos3'`).
  - Manifest: `ProductId` gains `'venus-topography'`; `PRODUCTS['venus-topography'] = { url: '${USGS}/Venus_Magellan_Topography_Global_4641m_v02.tif', cacheName: 'venus-topography.tif', sourceId: 'usgs-venus-magellan-topography', approxBytes: 67_142_279, lonOffsetDeg: 0 }`; `IMAGERY_SOURCE_SPECS` gains `{ id: 'usgs-venus-magellan-topography', title: 'Venus Magellan Global Topography 4641m', publisher: 'USGS Astrogeology Science Center (NASA Magellan data; Magellan Team)', url: 'https://astrogeology.usgs.gov/search/map/venus_magellan_global_topography_4641m', license: 'USGS public domain (U.S. Government work); please cite the Magellan Team' }`. `npm run textures` does not use it (no `LAYER_JOBS` entry).
  - `GRID = { width: 360, height: 180 } as const`.
  - `type RockyId = 'mercury' | 'venus' | 'earth' | 'moon' | 'mars'`; `type GiantId = 'jupiter' | 'saturn' | 'uranus' | 'neptune'`.
  - `ELEVATION_INPUTS: Record<RockyId, { product: ProductId; read: 'signed' | 'unsigned16' | 'gray8'; scale: number; offset: number; noData: number | null }>`: mercury `mercury-dem` signed 1 0 null; venus `venus-topography` signed 1 0 −32768; earth `earth-topography` gray8 6400/255 0 null; moon `moon-dem` unsigned16 0.5 −10000 null; mars `mars-dem` signed 1 0 null.
  - `COLOUR_INPUTS: Record<RockyId | GiantId, { product: ProductId; kind: 'rgb' | 'radar'; desaturate?: number }>`: earth `earth-day`; mars `mars-color`; mercury `mercury-color` with 0.8; moon `moon-color`; venus `venus-radar` radar; the giants their `*-opal`.
  - `boxAverage(values: Float32Array, w: number, h: number, outW: number, outH: number, isNoData: (v: number) => boolean): Float32Array` (NaN where a cell has no valid value).
  - `sampleBilinear(grid: Float32Array, w: number, h: number, lonDeg: number, latDeg: number, channels?: number, channel?: number): number`: pixel centres at ((x + 0.5)/w × 360 − 180, 90 − (y + 0.5)/h × 180), longitude wraps, latitude clamps; NaN corners are left out and the weights renormalised; NaN only when all four are NaN.
  - `fillMissing(values: Float64Array, neighbours: readonly Uint32Array[]): number`: replaces NaN by the mean of the non-NaN neighbours, pass after pass, and returns how many it filled. It throws after 64 passes with NaN left.
  - `readElevationGrid(file: string, input: ElevationInput): Promise<Float32Array>` (metres, 360 x 180, NaN for no data); `readColourGrid(file: string, input: ColourInput): Promise<Uint8Array>` (sRGB, 360 x 180 x 3, desaturated when set); `readRadarGrid(file: string): Promise<Float32Array>` (0..1, read at 1440 x 720 with `kernel: 'nearest'`, then `boxAverage` leaving 0 out); `readSeaMask(file: string): Promise<Uint8Array>` (Earth bathymetry at 360 x 180, `calibrateMask` with `EARTH_LAND` and `EARTH_WATER`, then `thresholdMask`; 255 is water).

- [x] **Step 1: Write the failing tests.**
  - `rasters.test.ts` (with the existing synthetic signed-TIFF helper): a 4 x 2 signed TIFF whose left half is −32768 read to 2 x 1 with `noData: -32768` gives `[NaN, mean of the right half]`; without `noData` it keeps today's result (the mean includes −32768).
  - `manifest.test.ts`: 21 products; `PRODUCTS['venus-topography'].sourceId` is `'usgs-venus-magellan-topography'`; the 20-product assertion becomes 21.
  - `boxAverage` on a 4 x 4 grid with a 2 x 2 NoData corner, to 2 x 2: that cell is NaN, the others are the means of their four values.
  - `sampleBilinear` at a pixel centre returns that pixel; halfway between two pixels returns their mean; at lon 179.9 it blends the last and the first column; with one NaN corner it returns the weighted mean of the other three.
  - `fillMissing` on the level-1 icosphere with vertex 0 NaN and the rest 10 fills 1 and gives 10; with every value NaN it throws.
  - `ELEVATION_INPUTS.moon` turns a raw value 20000 into 0 m (20000 × 0.5 − 10000).
- [ ] **Step 2: Run them to see them fail.** `npx vitest run pipeline/exhibit/grids.test.ts pipeline/textures/rasters.test.ts pipeline/textures/manifest.test.ts` → FAIL.
- [x] **Step 3: Implement.** The readers only call the existing raster functions and the helpers above.
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm test` and `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(exhibit): grids from the cached rasters, NoData-aware; the Venus topography product`.

### Task 4: Rocky models

**Files:**
- Create: `pipeline/exhibit/model.ts`, `model.test.ts`

**Interfaces:**
- Consumes: Tasks 1 to 3.
- Produces:
  - `RELIEF_TARGET = 0.03`, `PALETTE_SIZE = 8`, `NO_DATA_COLOUR = '#4a4a4a'`, `MIN_ROCKY_SPAN_M = 100`. The Venus and Sun base colours are not constants: the build passes each body's `display.color` from `bodies.json` (`#e2c48e` and `#ffd27a` today).
  - `interface ModelCore { heightsM: Int16Array | null; faces: Uint8Array; palette: string[]; noDataIndex: number | null; reliefExaggeration: number | null; heightRangeM: [number, number] | null; filledVertices: number; noDataFaces: number; illustrative: boolean }`.
  - `reliefExaggeration(heightsM: ArrayLike<number>, radiusKm: number): number` (spec §4.3; span 0 gives 1).
  - `vertexHeights(grid: Float32Array, sphere: Icosphere, opts?: { sea?: Uint8Array }): { heightsM: Int16Array; filled: number }` (bilinear per vertex, `fillMissing`, rounded, clamped to Int16; a vertex whose nearest sea-mask cell is 255 becomes 0).
  - `quantizeFaces(lab: Float64Array, noData: Uint8Array, k: number, weights?: Float64Array): { faces: Uint8Array; palette: string[]; noDataIndex: number | null }` (spec §4.4: k − 1 clusters and the grey last when any face has no data).
  - `buildRockyModel(input: { bodyId: RockyId; radiusKm: number; elevation: Float32Array; colour: { kind: 'rgb'; grid: Uint8Array } | { kind: 'radar'; grid: Float32Array; baseHex: string }; sea?: Uint8Array }, sphere: Icosphere): ModelCore`. It throws `<bodyId>: relief span <n> m is under 100 m; the elevation was probably misread` when the span is under `MIN_ROCKY_SPAN_M`.
  - The Venus path quantizes the radar brightness g in one dimension (k-means on (g, 0, 0)), then each centre's colour is `baseHex` in linear sRGB × (0.25 + 0.75 g), written as hex.

- [x] **Step 1: Write the failing tests** (synthetic grids, the real level-5 sphere).
  - `reliefExaggeration([−4000, 21000], 3396.19)` is `floor(0.03 × 3396190 / 25000)` = 4; `([0, 5000], 6378.1366)` is 38; `([0, 0], 1000)` is 1.
  - A grid with a cone of +5,000 m (6° base radius) at lon 40, lat 10 on a 0 m plain: the highest vertex lies within 2° of (40, 10); `heightRangeM` is [0, h] with h between 3,000 and 5,000 (the 1° average); k is computed from the stored heights.
  - A grid with a NaN hole of 3 x 3 cells: `filledVertices` is at least 1, and no stored height is the Int16 minimum.
  - Earth: with a sea mask of water west of lon 0, every vertex west of −1° has height 0.
  - A rocky grid of all zeros throws the "under 100 m" error.
  - Colours: a grid half `#204080` and half `#c08040` gives two palette entries close to them (OKLab distance under 0.02), and faces east of lon 1° all take the `#c08040` index. A radar grid with a NaN band gives `noDataIndex` 7, palette[7] `'#4a4a4a'`, and every face in the band takes 7.
  - Venus (`baseHex: '#e2c48e'`): a radar value g = 1 gives a colour equal to `#e2c48e` (exactly, after the hex round trip); g = 0 gives `#e2c48e` × 0.25 in linear sRGB.
- [ ] **Step 2: Run them to see them fail.** `npx vitest run pipeline/exhibit/model.test.ts` → FAIL.
- [x] **Step 3: Implement** the functions above. Face colours: `sampleBilinear` on each channel at `faceCentroidLonLat`, then `srgb8ToOklab`.
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(exhibit): rocky models (heights, relief factor, palette, Earth sea, Venus tint)`.

### Task 5: Giant and Sun models

**Files:**
- Modify: `pipeline/exhibit/model.ts`, `model.test.ts`

**Interfaces:**
- Consumes: Tasks 1, 2, 4.
- Produces:
  - `UNMAPPED_LAT: Partial<Record<GiantId, (latDeg: number) => boolean>>`: uranus `lat < 0`, neptune `lat > 32.4` (spec §4.4).
  - `rowColours(grid: Uint8Array, unmapped?: (latDeg: number) => boolean): { lab: Float64Array /* 3 per row, 180 rows */; noData: Uint8Array }` (mean OKLab of the pixels with luma ≥ 8; a row is no data when more than half its pixels are under 8 or `unmapped(lat)` is true).
  - `buildGiantModel(input: { bodyId: GiantId; colour: Uint8Array }, sphere: Icosphere): ModelCore` (k-means over the rows weighted by cos(latitude); each face takes its centroid row's index; `heightsM` and `reliefExaggeration` null).
  - `SUN_GRANULE_LEVEL = 2`, `hash32(x: number): number`, `buildSunModel(baseHex: string, sphere: Icosphere): ModelCore` (spec §4.4; the build passes the Sun's `display.color`; `illustrative: true`, `noDataIndex: null`).

- [x] **Step 1: Write the failing tests.**
  - A synthetic giant grid with three latitude bands of distinct colours: three palette entries are close to them, and a face at lat 60 and one at lat −60 in the same band share an index.
  - Uranus with a full grid: every face whose centroid is south of −1° takes `noDataIndex`, and no face north of +1° does. A row with 60 % black pixels is no data.
  - `UNMAPPED_LAT` agrees with `MAP_COVERAGE` from `src/scene/materials/mapGaps.ts` (v = 0.5 + lat / 180: Uranus covered for v ≥ 0.5, Neptune for v ≤ 0.68), tested at ±1° around each edge.
  - `hash32(0)` and `hash32(1)` equal the values the spec's formula gives (written out in the test, computed with `Math.imul`).
  - The Sun (`buildSunModel('#ffd27a', …)`): 8 palette entries; entry 7 has lightness `L0 × 1.00` and entry 0 `L0 × 0.72` (1e-3 after the hex round trip); every face index is below 8; all faces of one granule share an index; two calls give equal `faces`.
- [ ] **Step 2: Run them to see them fail.** `npx vitest run pipeline/exhibit/model.test.ts` → FAIL.
- [x] **Step 3: Implement** the functions.
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(exhibit): giant latitude palettes and the Sun's granule palette`.

### Task 6: The build: files, provenance, determinism and budget

**Files:**
- Create: `pipeline/exhibit/build.ts`, `build.test.ts`, `pipeline/exhibit/run.ts`
- Modify: `package.json` (scripts)

**Interfaces:**
- Consumes: Tasks 1 to 5; `fetchBinaryCached`; `toSource`, `imagerySpec`; `BodiesFileSchema`.
- Produces:
  - `EXHIBIT_BODY_IDS = ['sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'] as const`.
  - `DERIVATIONS`: the provenance sentences, exactly the drawer's sentences of spec §5.4 with k filled in ("Heights resampled to a 1° grid and sampled at 10,242 points; relief ×<k>.", "8 colours quantized from the map (k-means in OKLab).", the Venus, giant and Sun sentences), and the no-data sentences: Venus "Grey: areas Magellan did not map.", Uranus and Neptune "Grey: latitudes Hubble could not see.", Saturn "Grey: no imagery in the map's equatorial band." (used only when the model has a no-data index).
  - `sha256File(file: string): Promise<string>` (streamed).
  - `toModelFile(bodyId: string, core: ModelCore, provenance: ExhibitModelFile['provenance']): ExhibitModelFile`; `serializeModel(m: ExhibitModelFile): string` (`JSON.stringify(m)` with a fixed key order and a final newline).
  - `checkBudget(sizes: ReadonlyMap<string, number>): void` (throws naming the file, or the total).
  - `interface ExhibitReaders { elevation: typeof readElevationGrid; colour: typeof readColourGrid; radar: typeof readRadarGrid; sea: typeof readSeaMask }` and `DEFAULT_READERS` (Task 3's functions).
  - `buildExhibit(opts: { offline: boolean; rawDir: string; outDir: string; bodiesFile: string; log: (m: string) => void; readers?: ExhibitReaders }): Promise<ExhibitIndex>`: fetch each needed product once, hash it, read the grids, build the ten models, serialize, check the budget, write into `<outDir>.tmp`, then replace `outDir` (the files and `index.json`); on any error nothing in `outDir` changes. The index's `sources` are `toSource(imagerySpec(id), retrievedAt)` for every source a model cites.
  - Scripts: `"exhibit": "node --max-old-space-size=8192 --import tsx pipeline/exhibit/run.ts"`. `run.ts` passes `--offline`, `rawDir` `pipeline/raw/textures`, `outDir` `public/data/solar-system/exhibit`, `bodiesFile` `public/data/solar-system/bodies.json`, and prints `Exhibit models for 10 bodies (<n> KB) written to public/data/solar-system/exhibit`; on failure `Exhibit build failed; public/data/solar-system/exhibit was NOT changed.` and exit 1.

- [x] **Step 1: Write the failing tests** (`build.test.ts`, in a temp dir). The test **injects `readers`** that return synthetic 360 x 180 grids per body, so no real raster format is needed here (Task 3 tests the readers; Task 8 runs them on the real files). The temp `rawDir` holds one small placeholder file per product under its real `cacheName`, with a `.meta.json` (`url`, `retrievedAt`, `bytes`), so the offline fetch and the SHA-256 work.
  - `serializeModel` twice on the same model gives the same string; it contains no `/\d{4}-\d{2}-\d{2}T/`; it parses with `ExhibitModelSchema`.
  - `checkBudget` passes ten files of 60,000 bytes (600,000 total), throws `mars.json is 70000 bytes, over the 65536-byte budget` for one file of 70,000, and throws on the total for eleven of 60,000.
  - A `buildExhibit` run with the injected readers and a minimal `bodies.json` writes ten files and an index that parses, with each index `sha256` equal to the file's; a second run gives the same hashes.
  - When one model build throws (the injected elevation reader returns all zeros for Mars), the existing `outDir` contents are unchanged.
- [ ] **Step 2: Run them to see them fail.** `npx vitest run pipeline/exhibit/build.test.ts` → FAIL.
- [x] **Step 3: Implement** `build.ts`, `run.ts` and the script.
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm test` and `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(exhibit): npm run exhibit builds deterministic models with provenance and a budget`.

### Task 7: Merge into the data pipeline

**Files:**
- Modify: `pipeline/run.ts`, `pipeline/build/buildSolarSystem.ts` (+ test), `pipeline/build/validate.ts`, `pipeline/build/generatedData.test.ts`
- Create: `pipeline/build/validateExhibit.test.ts`

**Interfaces:**
- Consumes: `ExhibitIndexSchema`, `ExhibitModelSchema`, `EXHIBIT_BUDGET`, `decodeInt16`, `decodeUint8`, `EXHIBIT_VERTEX_COUNT`, `EXHIBIT_FACE_COUNT` (Task 1).
- Produces:
  - `SolarSystemInputs.exhibit: ExhibitIndex`; each body gets `exhibit: inputs.exhibit.bodies[id]` when present; the index's sources join `sources.json` like the imagery sources (deduplicated by id).
  - `validateExhibit(output: PipelineOutput, files: ReadonlyMap<string, Buffer>): string[]`: for each body with a ref, the file exists in `files` (keyed by the ref's `file`), its SHA-256 and byte length equal the ref, it is at most `fileBytes`, it parses, its `bodyId` is the body, `heightsM` decodes to 10,242 values (or is null exactly when `reliefExaggeration` is null), `faces` decodes to 20,480 values each below the palette length, the ref's `paletteSize` and k equal the file's, and every cited source id resolves; the total of all files is at most `totalBytes`; every body in `bodies.json` has a ref.
  - `pipeline/run.ts` reads `public/data/solar-system/exhibit/index.json` and every file it lists, and adds `validateExhibit` to the errors. **Until Task 8 commits the index**, a missing `index.json` is a warning ("No Exhibit index; bodies get no exhibit ref"), and the "every body has a ref" check runs only when an index exists, so `npm run data:offline` keeps working after this commit. Task 8's `generatedData.test.ts` check then requires the refs.

- [x] **Step 1: Write the failing tests.**
  - `validateExhibit` with a valid synthetic file and ref: no errors. Each of these gives one error naming the file: a SHA-256 off by one character; `faces` with 20,479 values; a face index equal to the palette length; an unknown elevation source id; a file of 65,537 bytes; a body with no ref (when an index exists). With no index at all, no error.
  - `buildSolarSystem` with an index fixture attaches the ref to Mars and adds `usgs-venus-magellan-topography` to the sources once.
  - `generatedData.test.ts`: every body in the committed `bodies.json` has an `exhibit` ref, and each committed file's SHA-256 equals its ref (this fails until Task 8 commits the real files; mark it with `it.todo` here and turn it on in Task 8).
- [ ] **Step 2: Run them to see them fail.** `npx vitest run pipeline/build` → FAIL.
- [x] **Step 3: Implement** the merge and the checks.
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(pipeline): merge and check the Exhibit index in npm run data`.

### Task 8: The real build and the placement guards

**Files:**
- Create: `pipeline/exhibit/guards.ts`, `guards.test.ts`, `pipeline/exhibit/placement.test.ts`
- Commit: `public/data/solar-system/exhibit/*.json` (11 files), `public/data/solar-system/bodies.json`, `public/data/sources.json`
- Modify: `pipeline/build/generatedData.test.ts` (the `it.todo` becomes `it`)

**Interfaces:**
- Consumes: everything above; the committed files; `faceAt` (Task 1); `readRgb8` or sharp to read the committed 1k WebP maps.
- Produces (`guards.ts`):
  - `type Transform = 'none' | 'mirror' | 'halfTurn' | 'flip'`; `transformLonLat(t: Transform, latDeg: number, lonDeg: number): { latDeg: number; lonDeg: number }` (mirror lon → −lon; half turn lon → lon + 180, wrapped; flip lat → −lat).
  - `modelSampler(model: ExhibitModelFile, sphere: Icosphere, t: Transform): { height(latDeg, lonDeg): number; lightness(latDeg, lonDeg): number; noData(latDeg, lonDeg): boolean }` (reads the model at the transformed point through `faceAt`; height barycentric, lightness the OKLab L of the face's palette colour).
  - `pearson(a: ArrayLike<number>, b: ArrayLike<number>): number`.
  - `colourAgreement(sampler, map: { width: number; height: number; luma: Float32Array }, sphere): number` (over the face centroids, skipping no-data faces); `reliefAgreement(sampler, normal: { width; height; rgb: Uint8Array }, sphere): number` (east and north slopes of the sampled height at ±0.5° around each vertex, against the normal map's x and y, pooled into one correlation).
  - `COLOUR_GUARD = { trueMin: 0.85, transformedMax: 0.5 }`, `RELIEF_GUARD = { trueMin: 0.5, transformedMax: 0.2 }`.

- [x] **Step 1: Download and build.** `npm run exhibit` (network: downloads `venus-topography.tif`, about 67 MB). Expected: `Exhibit models for 10 bodies (<n> KB) written to public/data/solar-system/exhibit`, with n at most 640. Record the run time, each file's bytes, each k and each palette in the Execution record.
- [x] **Step 2: Determinism.** Run `npm run exhibit -- --offline` twice. Expected: `git diff --stat public/data/solar-system/exhibit` is empty after the second run (the same bytes as Step 1).
- [x] **Step 3: Merge.** `npm run data:offline`. Expected: `Wrote 10 bodies and 223 sources and 10 details files` (the 222 of H1 plus the Venus topography; use H2's count plus one if H2 changed it). Every data run rewrites `generatedAt`, so check that nothing else changed: `git diff -U0 public/data/solar-system/details | grep '^[-+] ' | grep -v generatedAt` prints nothing, and in `bodies.json` only `generatedAt` and the new `exhibit` refs differ.
- [x] **Step 4: Write the guard helpers and their tests** (`guards.test.ts`, synthetic): a synthetic model built from a grid with one bright and one dark continent, and a synthetic "map" of the same grid. `colourAgreement` is above 0.95 for `'none'` and below 0.5 for `'mirror'`, `'halfTurn'` and `'flip'`. A model built from the mirrored grid (and one from a grid rolled by 180°, and one flipped north to south) scores below 0.5 against the true map. A synthetic relief (a ridge running north-east) and the normal map that `normalMapFromHeight` makes from it give `reliefAgreement` above 0.8 for `'none'` and below 0.2 for each transform. `transformLonLat('halfTurn', 10, 170)` is `{ 10, −10 }`.
- [x] **Step 5: Write the placement guards** (`placement.test.ts`, on the committed files and the committed 1k maps), each its own test, as spec §4.7:
  - colour agreement for Mercury, Venus (`radar_1k.webp`), Earth, the Moon and Mars: `'none'` ≥ 0.85 and `'mirror'`, `'halfTurn'`, `'flip'` each ≤ 0.5; for the four giants: `'none'` ≥ 0.85 and `'flip'` ≤ 0.5;
  - relief agreement for Mercury, Earth, the Moon and Mars: `'none'` ≥ 0.5 and each transform ≤ 0.2;
  - Mars's highest vertex within 6° of (−133.8, 18.65), and the guard fails under each transform; Venus's highest vertex within 8° of (3.3, 65.2), failing under `'halfTurn'` and `'flip'`; the Moon's lowest vertex at lat −75 to −15 with `lon >= 150 || lon <= -130` (the (−180, 180] range, as `pipeline/textures/build.ts` checks), failing under `'halfTurn'` and `'flip'`; Earth's vertex nearest (−160, 0) has height 0; Uranus's faces south of −5° are no data and those from +5° to +80° are not (if the real map's black north-polar rows break this, narrow the range and record it).
- [x] **Step 6: Run them.** `npx vitest run pipeline/exhibit pipeline/build/generatedData.test.ts` → PASS. Record every measured correlation (true and each transform) in the Execution record. If a true value is under its minimum or a transformed one over its maximum, move the threshold as spec §4.7 says (the middle, at least 0.15 margin each side) and record it in spec §13; if no threshold separates them, the guard is wrong for that body: say so in §13 and keep the feature guards. Then `npm test` and `npm run typecheck` → clean. If a guard fails on the real data, find the cause (a longitude origin, a row order, a scale) and fix the code, not the guard.
- [x] **Step 7: Commit** `data(exhibit): stylized models for ten bodies, merged into the catalogue, with placement guards`.

### Task 9: Docs and the vault

**Files:**
- Modify: `docs/SETUP.md` (the `npm run exhibit` script, its cache and the order: textures, exhibit, data), `README.md` only if a control or URL changed (none expected)
- Vault: `Architecture/pipeline.md` (a "Stylized models (M2c.1)" section: flow, files, budget, checks), `Architecture/core.md` (`src/core/exhibit/`), the source notes of every product used (add "Feeds: Exhibit model" lines: MOLA, Viking, MESSENGER, CGI Moon Kit, GEBCO, Blue Marble NG, C3-MDIR, OPAL), [[USGS Venus Magellan Global Topography]] (the measured run), `Handbook/Sources register.md` (regenerate with `node scripts/sources-register.mjs`), `Handbook/Decision register.md` (0011), [[Changelog]], [[Home]], [[Start here]] §6, [[Code quality and requirements]] ("Next" line), [[2026-10-05-m2a1-carry-over]] ("From M2c.1", with the H2 items labelled M2c that this step closed or answered in part, for example per-input SHA-256 for the "download checksums" item), and a session note `Sessions/<start date>-session-m2c1.md`.

- [x] **Step 1: Write the notes** in plain, short sentences, with the measured numbers from Task 8.
- [x] **Step 2: Check the vault links.** Every `[[...]]` added resolves to a note (grep for each name in `Space_visualizer/`).
- [x] **Step 3: Final checks.** `npm test`, `npm run typecheck` → clean; `npm run data:offline` → the Task 8 line. Record the totals.
- [x] **Step 4: Commit** `docs(vault): M2c.1 stylized models`.

---

## Notes from the plan check (2026-11-28)
- Fixed in this plan: the guards (mirror, half turn and flip for every body; Task 8), the base faces (Task 1), the fixture readers (Task 6), the `generatedAt` diff (Task 8), the tolerant index read (Task 7), the 14 cached products, the display colours from `bodies.json`, "resampled" for the Lanczos path, the Moon longitude test, "no perf run".
- Left for the run: the Uranus north-polar rows (Task 8 Step 5 says what to do).

## Execution record

### Task 8 · Placement measurements, December 3, 2026

The 18 real placement cases and four synthetic guard cases passed on Node 24 with one Vitest worker. The table gives Pearson correlations measured against the committed 1k maps. Giant colours depend only on latitude, so only a north–south flip changes their placement.

| Body and comparison | Correct | Mirror | Half turn | Flip | Acceptance |
|---|---:|---:|---:|---:|---|
| Mercury colour | 0.9326 | 0.1139 | 0.0845 | 0.0090 | §4.7 defaults |
| Venus radar tint | 0.7272 | 0.0912 | 0.0066 | 0.1184 | midpoint 0.4228 |
| Earth colour | 0.9866 | 0.3631 | 0.2767 | 0.0193 | defaults |
| Moon colour | 0.9749 | 0.4903 | −0.4246 | 0.2475 | defaults |
| Mars colour | 0.9704 | 0.0480 | −0.0252 | 0.1420 | defaults |
| Jupiter colour | 0.8830 | — | — | 0.5868 | correct ranks first |
| Jupiter zonal colour | 0.9791 | — | — | 0.6352 | midpoint 0.8072 |
| Saturn colour | 0.9405 | — | — | 0.0179 | defaults |
| Uranus colour | 0.9898 | — | — | −0.7307 | defaults |
| Neptune colour | 0.9052 | — | — | −0.3796 | defaults |
| Mercury relief | 0.2777 | 0.0153 | 0.0040 | 0.0149 | correct ranks first |
| Mercury 1° normal cells | 0.4875 | 0.0346 | 0.0106 | 0.0288 | midpoint 0.2610 |
| Earth relief | 0.4567 | 0.0166 | 0.0053 | 0.0005 | midpoint 0.2367 |
| Moon relief | 0.2751 | 0.0092 | −0.0047 | 0.0099 | correct ranks first |
| Moon 1° normal cells | 0.4582 | 0.0119 | −0.0072 | 0.0098 | midpoint 0.2350 |
| Mars relief | 0.4751 | −0.0061 | 0.0159 | 0.0258 | midpoint 0.2505 |

Olympus Mons, Maxwell Montes, South Pole–Aitken, the Pacific sea-level vertex and Uranus's north and south coverage passed their geographic checks. The feature tests rejected each misplaced orientation specified in §4.7. [[2026-11-28-m2c-exhibit-design]] §13 records the amended thresholds and the actual Jupiter and Saturn coverage.

### Build record, December 3

The shared sphere checksum is `0xbd8c4f05`. Three complete builds from the cached inputs took 26.1, 29.8 and 26.6 seconds. All ten models and the index were byte-identical on all three runs. The models total 418,579 bytes. The largest file is Earth at 55,890 bytes. The catalogue contains 10 bodies and 223 sources. Comparing the catalogue against H2 found only the Exhibit refs, the Venus source and generated timestamps.

| Body | Bytes | Relief factor | Palette |
|---|---:|---:|---|
| sun | 27,824 | — | #ae8425 #b98e33 #c49940 #d0a44c #dcb057 #e7bb63 #f3c66e #ffd27a |
| mercury | 55,687 | 4 | #28292a #3e3e3f #4e4e4f #5d5e5e #6e6e6e #828281 #9b9a99 #bfbebc |
| venus | 55,733 | 16 | #ac956b #b29a6f #b69e72 #baa174 #bea577 #c4a97a #cbb07f #4a4a4a |
| earth | 55,890 | 34 | #01020c #020514 #192410 #32381b #5a4e32 #837255 #b49b79 #eaedef |
| moon | 55,679 | 3 | #838181 #94908e #a6a19c #b4afaa #bebab6 #c7c3c1 #d0cdcc #dcdbdc |
| mars | 55,678 | 3 | #303044 #493a44 #5d4244 #704a44 #7f5044 #925845 #ad6446 #c7aab8 |
| jupiter | 28,024 | — | #9d6a5c #a78467 #af8f71 #b99a80 #bcaaa0 #c7b9b2 #cbc8d6 #4a4a4a |
| saturn | 28,020 | — | #2a2b2d #847a69 #a5a69a #afb4aa #afbea8 #bbc1b8 #d5dfb8 #4a4a4a |
| uranus | 28,021 | — | #97e1ee #a2e5f2 #b1e9f3 #c8eff5 #dff5f6 #f2f8f4 #fafaf4 #4a4a4a |
| neptune | 28,023 | — | #5bbb99 #63c39e #66c6a0 #6ecaa2 #80cc9f #7cd0a4 #85d1a2 #4a4a4a |

The publisher holds a process lock during generation. A retry after interruption restores the last complete directory before opening new inputs. Catalogue generation now requires the published Exhibit index.

Final checks after stacking on the reviewed H2 branch passed all 1,750 unit tests, typecheck and production build. The offline builder reproduced the committed files and the data command wrote 10 bodies, 223 sources and 10 detail files. The differences on the final catalogue rerun were generated timestamps only.
