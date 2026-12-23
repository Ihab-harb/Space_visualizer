---
title: M3.2 Major moons — Implementation Plan
date: 2026-12-11
tags: [plan, m3]
---

# M3.2 Major moons Implementation Plan

Back to [[Home]] · Spec: [[2026-11-28-m3-moons-and-dwarf-planets-design]] (§3, §5.4 to §5.6, §6 to §8, §12 "M3.2", §13, §14, §17, §18) · Decision: [[0013-moon-and-dwarf-planet-positions]] · Program: [[2026-11-27-next-ten-steps]] (Step 8) · Follows [[2026-12-10-m3-1-views-search]] · Sources: [[USGS moon and dwarf planet mosaics]] · Open items: [[2026-10-05-m2a1-carry-over]] · Handbook: [[Rules]], [[Methodology]]

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (the user's standing choice: one implementer and one reviewer per task). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the eleven moons of spec §3 (Phobos, Deimos, Io, Europa, Ganymede, Callisto, Mimas, Enceladus, Titan, Iapetus, Triton) in the app. Each is drawn on its published table at its measured accuracy, with a cited drawer, details that pass the all-files tests with no special case, an official map or an honest placeholder, Exhibit data, search, Explore and chapters. Mars, Jupiter, Saturn and Neptune move to their own centres (barycentre minus their moons' shares), each with a centre check. Moons cast shadows on the giants.

**Architecture:** no new position code. The eighteen tables and check files from M3.0 are already committed; the eleven moon tables are now referenced by catalogue bodies. The pipeline gains two fact sources (NSSDCA satellite tables, JPL satellite physical parameters), a moon list (`MOON_SPECS`), eleven Gazetteer targets, eleven NASA Science descriptions, curated quotes for the moons, ten new USGS map products and colour-only Exhibit models. `buildDetails` stops listing bodies by hand and walks the catalogue. The app needs generic code where it had Earth-only code: the header's km distances, the drawer's barycentre lines, the out-of-range note, occluder ranking, and the all-files tests. The scene draws triaxial ellipsoids and hides moons and their lines when their system is too small on screen.

**Tech Stack:** the existing stack (TypeScript strict, Zod 4, React Three Fiber, three.js, Zustand, Vite, Vitest with globals off, Testing Library, Playwright, tsx, sharp). No new dependencies.

**Spec:** executors read spec §3, §5.4 to §5.6, §6 to §8, §12, §14, §17 and §18 first, then [[0013-moon-and-dwarf-planet-positions#Published measurements|the published measurements]].

**Branch:** `m3-2-major-moons`, created in place (not a worktree) from `m3-1-views-search`. Nothing is pushed and no PR is opened unless the user asks.

## Global Constraints
- **Hard rules** ([[Rules]], CLAUDE.md):
  - Official sources only (NASA, JPL, NSSDCA, USGS, ESA, NAIF, IERS, STScI, IAU WGPSN through the USGS Gazetteer). Every value is cited. **Curated values keep the exact sentence they came from**, and the build checks each quote against its fetched page. No Wikipedia, no aggregators, no values read from an image.
  - Plain, short sentences in user-facing text.
  - Never run two Playwright runs at once (they share `test-results/`). The runner sometimes does not exit after its summary; stop only that process, by its own id.
  - Never stop processes by name (`taskkill /IM node.exe`, `pkill node`). Stop only a process this task started.
  - No push, no PR, no merge. Commit only as each task's last step. Stage files by name.
  - Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (written below as `-m "Co-Authored-By: …"`, always this exact line).
- `src/core` stays pure: no React, three.js or Zustand imports.
- **No per-body `if` in the drawer, Explore, chapters or scene** (spec §2 anti-goals). Per-body choices live in data: `MOON_SPECS`, `LAYER_JOBS`, the curated reference files. The pipeline may map a body to its sheet through a table, not a branch.
- **Positions:** the moon tables, their check files and `ACCEPTED_MISSES` do not change in M3.2. Each moon's `horizonsCheck` comes only from `horizonsCheckFrom` (M3.0). `meanElements` is `null` for every new moon (not drawn outside 1800 to 2051, spec §5.3).
- **Frames and units:** ecliptic J2000, km, TDB. Moon tables are relative to the parent's centre.
- **Longitudes:** the app's convention is planetocentric, east-positive, longitude 0 at the map's centre column (`uvForLonLat`). The Gazetteer files are east-positive (the Io metadata says "positive East longitude system"). The USGS maps are not uniform (see Task 8). Each map's offset comes from its label and is proven by a placement guard.
- **Budgets:** committed textures ≤ 60 MB (`BUDGET_BYTES`, 17.5 MB used today); Exhibit files ≤ 65,536 bytes each (total: see Call 9); ephemeris tables unchanged (7,560,495 bytes of 8,000,000).
- **Performance (H1 numbers):** on the dev machine's Intel UHD, Auto settles at Medium in the Earth view, Explore and chapters, and Medium uses at most 14 ms GPU with the Sun off screen. Startup: if the first frame comes more than 1 s later than without the moons, tables load per system (spec §14).
- **Windows:** `npm test` and `npm run typecheck` from PowerShell. `npm run textures*` and `npm run perf` on this machine only. Full Playwright runs take 8 to 10 minutes; use `--workers=3` for big sets.
- Look work uses the screenshot-and-refine loop to the sael.net bar. Reviewed goldens are copied into `Assets/m3-2/`.
- The vault is updated in the same task as the code (Task 14 collects the rest).

## Network and downloads
| Task | Needs network | Roughly |
|---|---|---|
| 1 | No (fixtures saved from the live pages on 2026-12-11) | — |
| 2 | Yes: four NSSDCA sheets, the JPL physical parameters page, eleven NASA Science pages | about 2 MB |
| 3 | Yes: Horizons reference vectors for four planet centres (`npm run horizons:reference` refetches all, 117 small queries, 400 ms apart) | under 1 MB, about 2 minutes |
| 4 | Yes: eleven Gazetteer zips | 3.9 MB |
| 6 | Yes: the quote pages for missions, discovery, landmarks, interiors, atmospheres and fields (about 40 to 60 pages) | about 10 MB |
| 8 | Yes, **local machine only**: ten USGS mosaics and the Mimas archive into `pipeline/raw/textures` | **about 1.3 GB** (Triton 300 MB, Ganymede 199 MB, Io 197 MB, Europa 193 MB, Enceladus 126 MB, Callisto 115 MB, Phobos 104 MB, Mimas zip 40 MB, Iapetus 17 MB, Titan 8 MB) |
| 9 | No (uses the Task 8 cache) | — |

Group the network work: Tasks 2, 3, 4 and 6 can share one sitting; Task 8 needs ≥ 3 GB free disk and runs on this machine. If a source is down, pause that task, record it, and move to a task that does not need it (program Risks).

## Sources confirmed on 2026-12-11
Each answered HTTP 200 from this machine. "Rows read" means the values named were seen on the live page.

| Source | URL | Rows read |
|---|---|---|
| NSSDCA Mars Fact Sheet, "Satellites of Mars" table | https://nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html | Phobos and Deimos: semimajor axis 9378 / 23459 km, period 0.31891 / 1.26244 d, rotation, inclination 1.08 / 1.79°, eccentricity 0.0151 / 0.0005, three radii (13.0, 11.4, 9.1 / 7.8, 6.0, 5.1 km), mass (10¹⁵ kg) 10.6 / 2.4, density 1900 / 1750, albedo 0.07 / 0.08 |
| NSSDCA Jovian Satellite Fact Sheet | https://nssdc.gsfc.nasa.gov/planetary/factsheet/joviansatfact.html | Bulk table (mass 10²⁰ kg, radius, density, albedo) and orbital table (a in 10³ km, period, rotation "S", inclination, eccentricity). Io 893.2, 1821.5 km, 3530, 0.62; 421.8, 1.769138 d |
| NSSDCA Saturnian Satellite Fact Sheet | https://nssdc.gsfc.nasa.gov/planetary/factsheet/saturniansatfact.html | Mimas "208 x 197 x 191"; Titan mass "1,345.5"; Iapetus albedo "0.05 / 0.5"; Mimas a 185.52, period 0.9424218 |
| NSSDCA Neptunian Satellite Fact Sheet | https://nssdc.gsfc.nasa.gov/planetary/factsheet/neptuniansatfact.html | Triton mass 214., radius 1,353.4, period "5.876854R", inclination 157.345 |
| JPL Planetary Satellite Physical Parameters | https://ssd.jpl.nasa.gov/sats/phys_par/ | GM, mean radius and density, each with sigma and reference. Phobos 401: GM 0.0007087 ± 0.0000006, radius 11.08 ± 0.04 km; Io 501: radius 1821.49 ± 0.50 km |
| NASA Science (descriptions) | https://science.nasa.gov/mars/moons/phobos/ · …/mars/moons/deimos/ · …/jupiter/jupiter-moons/io/ · …/jupiter/jupiter-moons/europa/ · …/jupiter/jupiter-moons/ganymede/ · …/jupiter/jupiter-moons/callisto/ · …/saturn/moons/mimas/ · …/saturn/moons/enceladus/ · …/saturn/moons/titan/ · …/saturn/moons/iapetus/ · …/neptune/moons/triton/ | Each has a `meta name="description"` (what `parseMetaDescription` reads). `/neptune/neptune-moons/triton/` redirects to `/neptune/moons/triton/`; use the final URL |
| USGS Gazetteer zips | `https://asc-planetarynames-data.s3.us-west-2.amazonaws.com/<TARGET>_nomenclature_center_pts.zip` for PHOBOS, DEIMOS, IO, EUROPA, GANYMEDE, CALLISTO, MIMAS, ENCELADUS, TITAN, IAPETUS, TRITON | All eleven present (42 KB to 834 KB). Target pages `https://planetarynames.wr.usgs.gov/Page/<TARGET>/target` all answer |
| USGS mosaics and labels | `https://planetarymaps.usgs.gov/mosaic/<file>.tif` and `.lbl` (ISIS labels; no `.xml`) | All ten in the source note; label fields are in Task 8 |
| Mimas archive | https://planetarymaps.usgs.gov/mosaic/Mimas/Cassini_DLR_Mimas.zip (39,663,174 bytes) | Its central directory (read with an HTTP range request, not downloaded) lists `Cassini_DLR/MI_170630_DLR_basemap.tif`, `MI_170630_DLR_basemap_degrees.tif` and two polar files. No label inside |
| Mission pages (already registered) | science.nasa.gov/mission/galileo/, /juno/, /voyager-1/, /voyager-2/, /juice/, /europa-clipper/, /pioneer-10/, /pioneer-11/; jpl.nasa.gov/missions/cassini-huygens/; the Mars missions in `missions.json` | Reused as sources; the moon quotes are checked in Task 6 |

The outstanding checks at planning time concerned a licence or credit line for the Mimas DLR basemap (the zip has no label), and the projection of `MI_170630_DLR_basemap.tif` (read from its GeoTIFF tags in Task 8). Fallback: Mimas gets the placeholder, with a drawer line that gives the true reason: "The map of Mimas could not be verified. The body is drawn in a plain colour." The ESA and other non-NASA mission pages for Phobos (Mars Express, Phobos 2) are not checked; Task 6 checks each before use, and a mission with no official page is left out. Deimos has no global map (spec §7): placeholder.

Task 8 resolved the Mimas product and projection checks. See [[USGS moon and dwarf planet mosaics]] for the source credit and remaining limitations.

## Review Focus
1. **A moon at the edge of its table and past it.** Expected: inside, the app's position (moon minus parent) equals the Horizons sample at each check file's worst epoch within that body's `horizonsCheck`; one second past the end, the moon, its label and orbit line are gone, the header and drawer say "Position known from 1800 to 2051 only", and the parent sits at its barycentre. Pinned in Task 2 (`moonPositions.test.ts`) and Task 7 (header and drawer tests).
2. **A parent with four moons.** Expected: Jupiter is shifted once by Σ μᵢ·rᵢ, its `centreCheck` against Horizons 599 is shown, and the drawer names every moon's share. Earth keeps its line, now measured in 3-D. Pinned in Task 3.
3. **A map whose longitudes run the other way.** Expected: Io, Europa, Callisto, Titan and Iapetus labels say `PositiveWest`; each lands with its named feature where the Gazetteer puts it. A mirrored or half-turned map fails its guard. Pinned in Task 8 (`placement.test.ts`).
4. **A body with thin details** (Deimos: no map, no interior, no field sentence). Expected: the drawer, Explore and chapters open with no special case; Explore says there is no interior; at least one chapter plays; every caption part is cited. Pinned in Task 4 (all-files tests over the catalogue) and Task 7 (Explore tests).
5. **Many moons on screen.** Expected: in the overview the moons, their labels and lines are hidden; around Jupiter they appear; labels never bury the planets; shadows fall on Jupiter from the right moon; Auto still settles at Medium. Pinned in Task 10, Task 11 and Task 13 (`npm run perf`).

---

## Refresh check (before Task 1)
This plan was written on 2026-12-11 against `m3-1-views-search` at `64c09f5`.
- [x] Refreshed against `d91b944` on December 11. The M3.1 branch included the key fix, label decluttering, Top-down Fit and the layer visibility helper.
- [x] The original `perfViews.ts` change was committed in M3.1. From-body with the Sun visible is recorded separately.
- [x] The refreshed baseline passed all 2,009 tests in 196 files and typecheck. The original catalogue had ten bodies.
- [x] Carry-over: rows 38, 87, 88, 89, 90, 157, 217 and 221 were M3.1's. Check the code and mark each closed (with M3.1's commit) or still open in [[2026-10-05-m2a1-carry-over]]; any still open joins Task 10. The rows this plan owns: 9, 12, 21, 22, 23, 24, 31, 42, 43, 112, 118 to 126, 128, 131, 145, 147, 154, 155 (the NSSDCA scale part), 158, 159, 160, 161, 163, 167, 191, 192, 193, 216, 235, 236, 255.
- [x] The initial check found 62.8 GB free for Task 8.
- [x] `ls public/data/solar-system/ephemeris` lists the eighteen M3.0 tables plus `moon.json`, and `npx vitest run pipeline/build/ephemerisData.test.ts` passes.

## File Structure
| File | Responsibility | Task |
|---|---|---|
| `pipeline/sources/nssdcSatelliteSheet.ts` (new), `pipeline/sources/jplSatPhys.ts` (new), `pipeline/sources/registry.ts`, fixtures | Satellite rows with their unit scales; JPL radii, GM and density with sigma | 1 |
| `pipeline/build/moonSpecs.ts` (new), `pipeline/build/buildSolarSystem.ts`, `pipeline/run.ts`, `pipeline/sources/nasaScience.ts`, `src/core/catalog/facts.ts` | The eleven catalogue bodies | 2 |
| `pipeline/build/moonPositions.test.ts` (new), `pipeline/build/generatedData.test.ts` | Each moon at the right place; 21 bodies | 2 |
| `pipeline/sources/horizons.ts`, `pipeline/reference/horizons-heliocentric.json`, `buildSolarSystem.ts`, `src/ui/accuracy.ts` | Barycentre switch, centre checks, drawer lines | 3 |
| `pipeline/build/buildDetails.ts`, `pipeline/sources/gazetteer.ts`, `pipeline/lib/dbf.ts`, `src/core/details/schema.ts`, all-files tests | Details for every catalogue body; Gazetteer for the moons | 4 |
| `pipeline/sources/quotedReference.ts`, `src/core/details/checks.ts`, `src/core/interior/geometry.ts`, `src/ui/interiorText.ts` | Quote and qualifier hardening | 5 |
| `pipeline/reference/missions.json`, `landmarks.json`, `interiors.json`, `fields.json` | Curated, quoted moon data | 6 |
| `src/ui/Header.tsx`, `src/ui/FactsDrawer.tsx`, `src/ui/liveStats.ts`, `src/ui/explore/ExploreOverlay.tsx`, `src/ui/chapters/chapterModel.ts`, `src/ui/narrative.ts` | Generic moon header, out-of-range note, Explore without interior | 7 |
| `pipeline/textures/manifest.ts`, `build.ts`, `rasters.ts`, `placement.test.ts`, `public/textures/<moon>/`, `public/textures/imagery.json` | Maps, guards, TIFF hardening | 8 |
| `pipeline/exhibit/build.ts`, `src/core/exhibit/schema.ts`, `public/data/solar-system/exhibit/` | Exhibit models for the moons | 9 |
| `src/scene/BodyMesh.tsx`, `src/scene/satelliteVisibility.ts`, `src/scene/SatelliteOrbitLine.tsx`, `src/scene/BodyLabel.tsx` | Triaxial shapes, readable-scale hiding | 10 |
| `src/scene/materials/useBodyUniforms.ts`, `chunks.ts`, `GiantMaterial.tsx`, `rings.ts`, `RingShell.tsx` | Moon shadows, limb haze, penumbra, rings | 11 |
| `src/state/loadCatalog.ts`, `src/scene/FrameDriver.tsx`, `src/scene/textures/useTieredTexture.ts`, `e2e-perf/startup.spec.ts` (new) | First-frame mark, startup measure, textures by on-screen size | 12 |
| `e2e/golden.spec.ts`, `e2e/moons.spec.ts` (new), `e2e/layout.spec.ts`, `e2e-perf/perfViews.ts` | Goldens, end-to-end, perf | 13 |
| `README.md`, `docs/SETUP.md`, vault notes | Docs and history | 14 |

---

### Task 1: Satellite fact sheets and JPL physical parameters (parsers only)

**Files:**
- Create: `pipeline/sources/nssdcSatelliteSheet.ts` (+ test), `pipeline/sources/jplSatPhys.ts` (+ test), fixtures `pipeline/fixtures/joviansatfact.html`, `saturniansatfact.html`, `neptuniansatfact.html`, `jpl-sats-phys.html` (saved from the live pages; `pipeline/fixtures/planets/marsfact.html` already exists, check it has the "Satellites of Mars" table, else refresh it)
- Modify: `pipeline/sources/registry.ts` (+ test if present)

**Interfaces:**
- `SATELLITE_SHEETS = { mars: 'marsfact.html', jupiter: 'joviansatfact.html', saturn: 'saturniansatfact.html', neptune: 'neptuniansatfact.html' } as const`; `type SatelliteSheetId = keyof typeof SATELLITE_SHEETS`; `satelliteSheetUrl(id)`.
- `satelliteSheetSpec(id, title)`: ids `nssdca-jovian-satellite-fact-sheet`, `nssdca-saturnian-satellite-fact-sheet`, `nssdca-neptunian-satellite-fact-sheet`. **Mars reuses `planetSheetSpec('mars', 'Mars')`** (same page, so one source; the "each page once" test holds).
- `interface SatelliteRow { name: string; massKg: number | null; radiusText: string | null; radiiKm: [number, number, number] | null; densityKgM3: number | null; albedo: number | string | null; semiMajorAxisKm: number | null; orbitalPeriodDays: number | null; retrograde: boolean; rotation: { kind: 'synchronous' } | { kind: 'days'; days: number } | null; inclinationDeg: number | null; eccentricity: number | null }`.
- `parseSatelliteSheet(html: string): Map<string, SatelliteRow>` keyed by the folded name (`io`, `titan`); the Roman numeral suffix is dropped. **Unit scales come from the column headers** (carry-over row 155): `Mass(10<sup>20</sup> kg)` → 1e20, `Semi-major axis(10<sup>3</sup>km)` → 1e3. An unknown header throws `NSSDCA satellite sheet: unknown unit "<header>"`. Thousands commas are removed; `R` after a period sets `retrograde`; `S` gives `synchronous`.
- `parseMarsSatellites(html: string): Map<string, SatelliteRow>` from the "Satellites of Mars" table (mass header `Mass (10<sup>15</sup> kg)`, three radii rows, numeric rotation days).
- `SATELLITE_SYNC_NOTE`: the exact footnote "S indicates synchronous rotation - the rotation period is the same as the orbital period", read from the page (throws if missing).
- `JPL_SAT_PHYS = { id: 'jpl-sats-phys', title: 'Planetary Satellite Physical Parameters', publisher: 'NASA/JPL Solar System Dynamics', url: 'https://ssd.jpl.nasa.gov/sats/phys_par/', license: JPL_CONTENT }` in `SOURCE_SPECS`.
- `parseSatellitePhysical(html: string): Map<number, { gm: Sig; meanRadiusKm: Sig; densityGcm3: Sig }>` keyed by NAIF code, `Sig = { value: number; sigma: number | null; ref: string }`.

- [x] **Step 1: Write the failing tests.**
  - `nssdcSatelliteSheet.test.ts`: Io mass 8.932e22 kg, radius text "1821.5", density 3530, albedo 0.62, a 421,800 km, period 1.769138 d, rotation synchronous, inclination 0.04, eccentricity 0.004. Titan mass 1.3455e23 (comma removed). Mimas `radiusText` "208 x 197 x 191" with `radiiKm` [208, 197, 191]. Iapetus albedo the string "0.05 / 0.5". Triton period 5.876854 with `retrograde: true`, inclination 157.345. Mars: Phobos mass 1.06e16 kg, a 9378 km, rotation 0.31891 d, radii [13.0, 11.4, 9.1]; Deimos eccentricity 0.0005.
  - Row 155: the Jovian fixture with its mass header changed to `10<sup>21</sup>` gives Io 8.932e23; with `10<sup>x</sup>` it throws the message above. The footnote is found; with it removed, `SATELLITE_SYNC_NOTE` throws.
  - `jplSatPhys.test.ts`: 401 GM 0.0007087 (sigma 0.0000006, ref "MAR097"), radius 11.08 (sigma 0.04); 501 radius 1821.49 (sigma 0.50); every NAIF id of the eleven moons is present.
- [x] **Step 2: Run them to see them fail.** `npx vitest run pipeline/sources/nssdcSatelliteSheet.test.ts pipeline/sources/jplSatPhys.test.ts` → FAIL (module not found).
- [x] **Step 3: Implement.**
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm run typecheck` → clean.
- [x] **Step 5: Commit** `git commit -m "feat(pipeline): NSSDCA satellite tables and JPL satellite physical parameters" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

### Task 2: The eleven catalogue bodies on their tables

**Files:**
- Create: `pipeline/build/moonSpecs.ts` (+ test), `pipeline/build/moonPositions.test.ts`
- Modify: `pipeline/build/buildSolarSystem.ts` (+ test), `pipeline/run.ts`, `pipeline/sources/nasaScience.ts`, `src/core/catalog/facts.ts` (+ test), `pipeline/build/generatedData.test.ts`, `pipeline/build/validate.ts` if it needs the new inputs; generated `public/data/solar-system/bodies.json`, `sources.json`, `search.json`

**Interfaces:**
- `interface MoonSpec { id; name; parentId: 'mars' | 'jupiter' | 'saturn' | 'neptune'; naifId: number; systemNaifId: 4 | 5 | 6 | 8; sheet: SatelliteSheetId; sheetRow: string; color: string; render: Render }`; `MOON_SPECS: readonly MoonSpec[]`, the eleven in spec §3 order. `render` is `{ shader: 'rocky', atmosphere: null, lommelSeeliger: 1, normalStrength: 0, bandFlow: false }` for all (Call 6 for Titan). Colours are illustrative fallbacks (`display.note: 'illustrative'`).
- `DESCRIPTION_PAGES` gains the eleven confirmed URLs (table above).
- `FACT_KEYS` gains `geometricAlbedo` (`{ label: 'Geometric albedo', unit: '', group: 'physical' }`; number or string, Call 2).
- `PipelineInputs` gains `satelliteSheets: Record<SatelliteSheetId, FetchedText>`, `satPhysPage: FetchedText`, `moonTables: ReadonlyMap<string, EphemerisTable>`, `moonChecks: ReadonlyMap<string, EphemerisCheck>`.
- `majorMoon(spec, inputs, ctx: { gm; pck; sheets; phys }): Body`:
  - `facts`: `massKg`, `densityKgM3`, `geometricAlbedo`, `meanDistanceFromParentKm` (sheet `a`), `orbitalPeriodDays` (note "Retrograde." when `retrograde`), `orbitalInclinationDeg`, `orbitalEccentricity` from the sheet; `siderealRotationHours` = days × 24 when numeric, or the string "Synchronous" with `note: SATELLITE_SYNC_NOTE` (Call 3); `meanRadiusKm` from JPL with `uncertainty` = sigma.
  - `orbit`: `{ type: 'satellite', table: { kind: table.kind ?? 'chebyshev', file: 'solar-system/ephemeris/<id>.json', sourceId: table.sourceId, validFromJdTdb, validToJdTdb (from tableRange), horizonsCheck: horizonsCheckFrom(check, SOURCE_SPECS.jplHorizons.id) }, meanElements: null, barycentre: { massRatio: { value: systemMassRatio(gm, naifId, systemNaifId), sourceId: 'naif-gm-de440', note: "<Name>'s share of the <Parent> system mass (DE440 GM values)." } } }`.
  - `shape`: `radiiFor(pck, naifId)`, plus `triaxialRadiiKm` when the PCK's first two radii differ (Call 5: Phobos, Deimos, Io, Europa, Mimas, Enceladus, Titan).
  - `rotation`: `rotationModelFor(pck, naifId)`; `imagery: inputs.imagery.bodies[id] ?? null`.
- `run.ts`: fetches the four sheets and the JPL page (`fetchCached`, cache names `nssdca-<sheet>`, `jpl-sats-phys.html`); reads each moon's table from `public/data/solar-system/ephemeris/<id>.json` with `EphemerisTableSchema` and its check from `pipeline/reference/ephemeris-checks/<id>.json`. Planets keep `represents: 'planet'` in this task (Task 3 switches them), so no planet moves yet.

- [x] **Step 1: Write the failing tests.**
  - `moonSpecs.test.ts`: eleven unique ids; each `naifId`, parent and system match spec §3; each id has a committed table and check file and a `DESCRIPTION_PAGES` entry.
  - `buildSolarSystem.test.ts` (fixtures, small tables): Io's orbit `kind` is `ellipse-segments`, Europa's `orbital-harmonics`, Iapetus's `chebyshev`; Io's `massRatio` equals `BODY501_GM / BODY5_GM` (1e-15); `meanElements` is null; `horizonsCheck.sampleCount` is held-out plus dense; Phobos has `triaxialRadiiKm` [13, 11.4, 9.1], Ganymede has none; Titan's rotation fact is "Synchronous" with the footnote as its note; Triton's period note is "Retrograde.".
  - `moonPositions.test.ts` (committed data, Review Focus 1): for each moon, at `heldOutWorst.jdTdb` and `denseWorst.jdTdb` of its check file, `systemState(bodies, tables, jd)` moon minus parent equals the Horizons sample within `horizonsCheck.maxDistanceErrorKm + 1e-6` km; at `validToJdTdb + 1/86400` the moon's `tableId` is `'none'` and its position is the parent's.
  - `generatedData.test.ts`: `bodies.length` is 21. "Ships every Exhibit model" skips only the ids in `EXHIBIT_PENDING` (the eleven moons; Call 10), and a new assertion says every id in that set has no `exhibit` (so the set cannot hide a real one). Task 9 empties it.
- [x] **Step 2: Run them to see them fail.** `npx vitest run pipeline/build` → FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run the data build (network, about 2 MB).** `npm run data` → "Wrote 21 bodies and … sources and 10 details files" (details for the moons come in Task 4). Then `npm run data:offline` → the same line and no diff apart from `generatedAt`. `search.json` lists 21 bodies; `pipeline/build/searchIndex.test.ts` passes unchanged.
- [x] **Step 5: Run them to see them pass.** `npm test` → all pass (except the Refresh-check failure if it is still open); `npm run typecheck` → clean. `npx playwright test e2e/app.spec.ts` → pass (the app loads eleven more tables).
- [x] **Step 6: Commit** `git commit -m "feat(data): the eleven major moons on their Horizons tables" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

### Task 3: Barycentre switch and centre checks

**Files:**
- Modify: `pipeline/sources/horizons.ts` (+ test), `pipeline/reference/horizons-heliocentric.json` (regenerated), `pipeline/build/buildSolarSystem.ts` (+ test), `src/core/catalog/schema.ts` (comment only), `src/ui/accuracy.ts` (+ test)

**Interfaces:**
- `REFERENCE_BODIES` gains `mars-centre` 499, `jupiter-centre` 599, `saturn-centre` 699, `neptune-centre` 899.
- `PLANET_SPECS`: `represents: 'system-barycentre'` for Mars, Jupiter, Saturn and Neptune (spec §5.4; Mars too, Call 16). Uranus stays `'planet'` (no modelled moons).
- `centreCheck(bodies, tables, horizons, bodyId, sampleBody): HorizonsCheck` replaces `earthCentreCheck`: samples inside 1800 to 2050, distance `length(p − ref)` in 3-D (**carry-over row 154**; Earth's number changes, Call 17), angle from the Sun.
- The `centreCheck` schema comment reads "A planet drawn off its barycentre: the composed centre checked against the Horizons body centre."
- `accuracyLines`: one generic branch for `earth-moon-barycenter` and `system-barycentre` (carry-over row 158, duplicated parent check): "<Planet> is drawn at its own centre: the barycentre position minus the shares of <Moon A>, <Moon B> and <Moon C> (μ = …, …)." then the measured clause, then "The orbit line shows the <Planet> system barycentre's path." (Earth: "the Earth–Moon barycentre's path", from data: `represents`).

- [x] **Step 1: Write the failing tests.**
  - `horizons.test.ts`: the four new reference bodies with their commands.
  - `buildSolarSystem.test.ts`: Jupiter's `centreCheck.sampleCount` is 6 (the six reference dates inside 1800 to 2050); a constructed sample 100 km off sideways at the same heliocentric distance measures 100 km (row 154).
  - `system.test.ts` with the committed data (Review Focus 2): at JD 2461317.5, `(1 − Σμ)·Jupiter + Σ μᵢ·moonᵢ` equals the barycentre from `bodyState` within 1e-6 km; with Io outside its table (a date past its end) the shift has three terms.
  - `accuracy.test.ts`: Jupiter's line names Io, Europa, Ganymede and Callisto in that order with their μ; Earth's line keeps its figures and reads "the Moon"; Uranus has no barycentre line.
- [x] **Step 2: Run them to see them fail.** `npx vitest run pipeline/sources/horizons.test.ts pipeline/build src/core/ephemeris src/ui/accuracy.test.ts` → FAIL.
- [x] **Step 3: Fetch (network, about 2 minutes).** `npm run horizons:reference` → "wrote 117 samples". `git diff pipeline/reference/horizons-heliocentric.json`: only `retrievedAt` and the new bodies change. If an existing sample changed, stop and record it as a ruling with the numbers.
- [x] **Step 4: Implement**, then `npm run data:offline`; record each planet's `centreCheck` in the Execution record.
- [x] **Step 5: Run them to see them pass.** `npm test`, `npm run typecheck` → clean.
- [x] **Step 6: Commit** `git commit -m "feat(data): draw Mars, Jupiter, Saturn and Neptune at their centres with Horizons centre checks" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

### Task 4: Details for every catalogue body, and the Gazetteer for the moons

**Files:**
- Modify: `pipeline/build/buildDetails.ts` (+ test), `pipeline/sources/gazetteer.ts` (+ test), `pipeline/lib/dbf.ts` (+ test), `pipeline/lib/zip.test.ts`, `src/core/details/schema.ts` (+ test), `src/ui/DetailsSections.tsx`, `src/ui/explore/fieldsModel.ts` (+ test), `src/ui/chapters/chapterModel.test.ts`, `pipeline/build/generatedData.test.ts`, `pipeline/run.ts`; generated details files

**Interfaces:**
- `DETAIL_BODY_IDS` is removed. `buildDetails` walks `inputs.bodies`. Each body's fact sheet comes from a data table, `detailsSheet(bodyId): { kind: 'sun' | 'planet' | 'earth-moon' | 'satellite'; sheet: string; sourceId: string }`, built from `PLANET_SPECS` and `MOON_SPECS` (no branch per body id).
- A satellite's radius is the catalogue's `meanRadiusKm` (JPL); its atmosphere is the curated one (Task 6) or `null`; its magnetosphere is the curated `magneticField` note (`kind: 'other'`) or, with none, the new **`{ kind: 'unstated' }`** (Call 4). The drawer's Magnetic field section reads "No official source used here says whether <name> has a magnetic field." `fieldsModel` treats `unstated` as no dipole.
- `GAZETTEER_TARGETS` gains `phobos: 'PHOBOS'`, `deimos: 'DEIMOS'`, `io: 'IO'`, `europa: 'EUROPA'`, `ganymede: 'GANYMEDE'`, `callisto: 'CALLISTO'`, `mimas: 'MIMAS'`, `enceladus: 'ENCELADUS'`, `titan: 'TITAN'`, `iapetus: 'IAPETUS'`, `triton: 'TRITON'`.
- Gazetteer and dbf hardening (carry-over rows 118 to 122, 191): the dbf reader handles leading spaces, short buffers and the version byte; zip errors are specific; latitudes, longitudes and diameters are rounded to the stated decimals (4, 4, 3) with no float noise; a NaN latitude or longitude gives `Gazetteer <target>: feature "<name>" has no position`; `approvedYear` "0000" gives null; `toItem` never returns id `''`; ids are stable when two features tie on diameter.

- [x] **Step 1: Write the failing tests.**
  - `buildDetails.test.ts`: a catalogue with a fixture moon (`parentId: 'jupiter'`, satellite sheet, no curated data) gives a details file with `magnetosphere: { kind: 'unstated' }`, `atmosphere: null`, `interior: null`, features from its Gazetteer fixture, and no error. A body in `fields.json` that is not in the catalogue is an error.
  - `dbf.test.ts`, `gazetteer.test.ts`, `zip.test.ts`: one test per behaviour above.
  - All-files tests (carry-over row 255): `chapterModel.test.ts` "the caption rule over every committed details file" iterates `catalog.bodies` instead of the ten names; `generatedData.test.ts` reads a details file for every catalogue body. With the ten old files only, the moons' entries fail → run before Step 3 to see it.
  - `fieldsModel.test.ts`: `unstated` gives no rows and the sentence above.
- [x] **Step 2: Run them to see them fail.** `npx vitest run pipeline src/ui/chapters src/ui/explore` → FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Data (network, 3.9 MB).** `npm run data` → "Wrote 21 bodies and … sources and 21 details files". Each moon's details file lists Gazetteer features (top 200 by size). Then `npm run data:offline` → same.
- [x] **Step 5: Run them to see them pass.** `npm test`, `npm run typecheck` → clean. If a moon has no chapter, `buildChapters` must still give one from its facts and description (fix it in `chapterModel.ts`, generic, and add a test with the Deimos fixture).
- [x] **Step 6: Commit** `git commit -m "feat(details): details for every catalogue body; Gazetteer features for the moons" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

### Task 5: Quote checks and stated qualifiers (no new data)

**Files:**
- Modify: `pipeline/sources/quotedReference.ts` (+ test), `pipeline/sources/landmarks.ts` (+ test), `pipeline/sources/nssdcPlanetSheet.ts` (+ test), `src/core/details/schema.ts` (+ test), `src/core/details/checks.ts` (+ test), `src/core/interior/geometry.ts` (+ test), `src/ui/interiorText.ts` (+ test), `src/ui/DetailsSections.tsx`

**Interfaces and fixes** (each row closed with a test):
- Rows 123 to 126, 128: the date check rejects a lower-case word before a day number; "July of 1965", "July, 1965" and "summer 1965" fail the year-only rule; the safe-false cases (a launch phrase, a trailing-dot host, a range after a capital) are handled; the six-word minimum counts words of the quote, not padding; the zero exemption applies only to the keys that need it.
- Row 131: a number counts as km only when "km" or "kilometers" directly follows it; the Sun's boundary tolerance is tightened to the stated decimals.
- Rows 193 and 216: `WITH_WORD` needs a signed or stated direction ("10 km east" is a distance, not a position) before any quoted position is accepted.
- Rows 112, 145, 147, 163: `NumberValue` gains an optional `stated: string` (the exact text: "~0.1", "4.30", "(IAU convention)", "varies with pressure", "about", "(global average)"). The drawer shows `stated` when present. `WORDING` in `interiorText.ts` loses "about" and "(global average)"; they come from the data.
- Row 167: interior layers: the last layer is forced to the centre; gaps between layers are an error; a layer under 0.5 % of the radius is flagged; an infinite radius is an error.

- [x] **Step 1: Write the failing tests** (one per bullet, in the files listed).
- [x] **Step 2: Run them to see them fail.** `npx vitest run pipeline/sources src/core/details src/core/interior src/ui/interiorText.test.ts` → FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run them to see them pass**, then `npm run data:offline`: the "Wrote …" line is unchanged; a details diff only adds `stated` fields. `npm test`, `npm run typecheck` → clean.
- [x] **Step 5: Commit** `git commit -m "fix(details): stricter quote checks and stated qualifiers" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

### Task 6: Curated moon data (quoted)

**Files:**
- Modify: `pipeline/reference/missions.json`, `landmarks.json`, `interiors.json`, `fields.json` only if a moon gets field lines (not planned, Call 14), `pipeline/reference/missions.test.ts`, `interiors.test.ts`, `pipeline/sources/quotedReference.ts` (the curated atmosphere field); generated details and `sources.json`, `search.json`

**What is curated, per moon** (implementer: Opus; every entry has its exact sentence and a URL the build fetches and checks):
- **Discovery** (`missions.json` `bodies[id].discovery`): Galileo 1610 for the four Galilean moons; Hall 1877 for Phobos and Deimos; Herschel 1789 for Mimas and Enceladus; Huygens 1655 for Titan; Cassini 1671 for Iapetus ("Giovanni Cassini discovered Iapetus on Oct. 25, 1671."); Lassell 1846 for Triton ("Triton was discovered on Oct. 10, 1846 by British astronomer William Lassell…"). Each from its NASA Science page.
- **Missions:** only those whose official page names the moon (Call 13). Candidates: Voyager 1 and 2, Galileo, Juno, JUICE and Europa Clipper (Jupiter's moons); Pioneer 11, Voyager 1 and 2, Cassini–Huygens (Saturn's moons; Huygens is Titan's lander, with its ESA or NASA page); Voyager 2 (Triton); Viking 1 and 2 orbiters, Mars Global Surveyor and Mars Express (Phobos, Deimos). Reuse the registered sources.
- **Landmarks** (3 to 6 per moon, positions from the Gazetteer by name, each with a quote that names it): candidates Loki Patera, Pele, Tvashtar (Io); Pwyll, Conamara Chaos (Europa); Galileo Regio, Osiris (Ganymede); Valhalla, Asgard (Callisto); Herschel (Mimas); Baghdad Sulcus, Damascus Sulcus (Enceladus); Kraken Mare, Ligeia Mare, Xanadu, Selk (Titan); Cassini Regio, Turgis (Iapetus); Tuonela Planitia, Leviathan Patera (Triton); Stickney (Phobos); Voltaire, Swift (Deimos). No quote → not a landmark.
- **Interiors** (`interiors.json`): only where an official page or a trusted paper states the layers (Europa, Ganymede, Enceladus, Io, Callisto, Titan are candidates). Bounds keep their exact sentences; a layer with no stated size is `sizeKind: 'illustrative'`. Others stay `null`.
- **Atmospheres:** a new optional curated `atmosphere: { kind: 'atmosphere' | 'exosphere'; quote; sourceId }` per body in `interiors.json`. It becomes `{ basis: 'quoted', kind, major: [], minor: [], note: { text: quote, sourceId } }`; gases only where a sentence states an amount. Candidates: Titan, Io, Europa, Ganymede, Callisto, Enceladus (plumes), Triton.
- **Magnetic field notes** (`magneticField`): Ganymede's own field; the induced fields of Europa and Callisto where NASA says so. Others stay `unstated`.
- Carry-over row 159: the Moon's gaps (Discovery `antiquity` with a source, `upperLimit` shown, the gas fallback, `magneticField`, the caveat, date-only quotes). Row 236: fix only where an official sentence is found; else record it as still open.

- [x] **Step 1: Write the failing tests.** `missions.test.ts`: every moon has a `discovery`; every moon mission quote contains the moon's name. `interiors.test.ts`: every curated atmosphere quote is found on its page. `generatedData.test.ts`: every moon's details file has ≥ 1 landmark or says why not (a test-side list `NO_LANDMARK` with the reason, expected empty or Deimos only).
- [x] **Step 2: Run them to see them fail.** `npx vitest run pipeline/reference pipeline/build/generatedData.test.ts` → FAIL.
- [x] **Step 3: Curate**, then `npm run data` (network, about 10 MB of quote pages). Every "quote not found" error is fixed by using the page's exact words, never by editing the check.
- [x] **Step 4: Run them to see them pass.** `npm run data:offline` → "Wrote 21 bodies and … sources and 21 details files". `search.json` lists every new landmark (the search-index test checks it). `npm test`, `npm run typecheck` → clean.
- [x] **Step 5: Commit** `git commit -m "data(details): quoted discovery, missions, landmarks, interiors and atmospheres for the moons" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

### Task 7: Header, drawer, Explore and chapters for any moon

**Files:**
- Modify: `src/ui/Header.tsx` (+ test), `src/ui/FactsDrawer.tsx` (+ test), `src/ui/liveStats.ts` (+ test), `src/ui/narrative.ts` (+ test), `src/ui/accuracy.ts` (+ test), `src/ui/explore/ExploreOverlay.tsx` (+ test), `src/ui/chapters/chapterModel.ts` (+ test), `src/state/detailsStore.ts` if the ready gate lives there

**Interfaces:**
- Header: `Moon of <parent> · <km>` already exists; the distance unit rule becomes "km when the parent is not a star" (`parent.category !== 'star'`), replacing `ofEarth`.
- `liveStats` returns `inRange: boolean` (false when the body's `tableId` is `'none'`). When false, the header subtitle and the drawer's live block read "Position known from 1800 to 2051 only." (the years from `jdToCalendar` of the table's range), and no distances show.
- The Phase chip stays for satellites of Earth (Call 12; the existing rule, now with a test, carry-over row 158).
- Explore (carry-over row 235): the `ready` gate no longer needs interior layers. With `interior: null`, the Interior tab is disabled with "No official source gives <name>'s interior.", and the Surface tab opens.
- Chapters: every catalogue body gets at least the overview chapter; no chapter refers to a missing section.

- [x] **Step 1: Write the failing tests.**
  - `Header.test.tsx`: Io shows "Moon of Jupiter · 421,…km" style (km, not AU); the Moon is unchanged; with Io out of range, "Position known from 1800 to 2051 only.".
  - `liveStats.test.ts`: phase is non-null only for the Moon; `inRange` false past the table end.
  - `ExploreOverlay.test.tsx` (Review Focus 4): Deimos (no interior, no landmarks) opens Explore, the Surface tab is active, the Interior tab is disabled with the sentence above.
  - `chapterModel.test.ts`: Deimos has ≥ 1 chapter and every caption part is cited (the all-files test from Task 4 also covers it).
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/ui` → FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run them to see them pass.** `npm test`, `npm run typecheck` → clean. `npx playwright test e2e/details.spec.ts e2e/explore.spec.ts e2e/chapters.spec.ts --workers=3` → pass.
- [x] **Step 5: Commit** `git commit -m "feat(ui): generic moon header, out-of-range note and Explore without an interior" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

### Task 8: Official maps through `npm run textures` (local machine, about 1.3 GB)

**Files:**
- Modify: `pipeline/textures/manifest.ts` (+ test), `pipeline/textures/build.ts` (+ test), `pipeline/textures/rasters.ts` (+ test), `pipeline/textures/placement.test.ts`, `pipeline/lib/zip.ts` (Mimas entry), `Space_visualizer/Data Sources/USGS moon and dwarf planet mosaics.md`; generated `public/textures/<moon>/color_1k.webp`, `color_2k.webp`, `public/textures/imagery.json`

**Products** (from the ISIS labels read on 2026-12-11; `lonOffsetDeg` is what the label implies, **the guard decides**):

| Body | File | Size | Bands | Longitude in label | Expected `lonOffsetDeg` | Guard (prior stated before measuring) |
|---|---|---|---|---|---|---|
| Io | `Io_GalileoSSI-Voyager_Global_Mosaic_ClrMerge_1km.tif` | 11445 × 5723 | 3 | PositiveWest, −180..180 | 0 | Loki Patera darker ("a patera floored with dark lava") |
| Europa | `Europa_Voyager_GalileoSSI_global_mosaic_500m.tif` | 19631 × 9816 | 1 | PositiveWest, 0..360 | 180 | Pwyll brighter ("young rayed craters are bright") |
| Ganymede | `Ganymede_Voyager_GalileoSSI_Global_ClrMosaic_1435m.tif` | 11520 × 5760 | 3 | PositiveEast, 0..360 | 180 | Galileo Regio darker ("dark terrain"), Osiris brighter (rayed crater) |
| Callisto | `Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif` | 15138 × 7569 | 1 | PositiveWest, 0..360 | 180 | Valhalla brighter ("the bright central zone of a multiring basin") |
| Enceladus | `Enceladus_Cassini_ISS_Global_Mosaic_100m_HPF.tif` | 15840 × 7920 | 1 | PositiveEast, 0..360 (domain says 180) | 180 | high-pass filtered: pick a guard before measuring; if none gives contrast ≥ 0.03, record it and rely on the label test below |
| Titan | `Titan_ISS_P19658_Mosaic_Global_4km.tif` | 4040 × 2020 | 1 | PositiveWest, 0..360 | 180 | Xanadu brighter, Shangri-La darker (near-infrared) |
| Iapetus | `Iapetus_Cassini_Voyager_mosaic_global_783m.tif` | 5760 × 2880 | 1 | PositiveWest, −180..180 | 0 | Cassini Regio darker ("the dark leading hemisphere") |
| Triton | `Triton_Voyager2_ClrMosaic_GlobalFill_600m.tif` | 14138 × 7069 | 3 | PositiveEast, −180..180 | 0 | as Enceladus |
| Phobos | `Phobos_Viking_Mosaic_40ppd_DLRcontrol.tif` | 14400 × 7200 | 1 | PositiveEast, −180..180 | 0 | Stickney (prior stated before measuring) |
| Mimas | `Mimas/Cassini_DLR_Mimas.zip` → `Cassini_DLR/MI_170630_DLR_basemap.tif` | read from GeoTIFF tags | ? | read from GeoTIFF tags | ? | Herschel (prior stated before measuring) |
| Deimos | none | — | — | — | — | placeholder |

**Interfaces:**
- `ProductId` and `PRODUCTS` gain `<moon>-color` for each row; `IMAGERY_SOURCE_SPECS` gain one source per product, titled by its label's product name, publisher "USGS Astrogeology Science Center (NASA <mission> data)", URL the product file, licence "USGS public domain (U.S. Government work)".
- `LAYER_JOBS` gain `{ body: '<moon>', layer: 'color', product: '<moon>-color', kind: 'color' | 'gray', maxTier: '4k', derivation }`. Derivations state the honest notes (spec §7): Titan "Cassini ISS near-infrared mosaic through the haze; not what an eye would see."; Triton "Voyager 2 saw about half of Triton; filled areas are not observed."; Enceladus "High-pass filtered mosaic: brightness shows relief, not albedo."; greyscale maps stay grey (Call 13 of the spec).
- `labelLongitude(lbl: string): { direction: 'east' | 'west'; min: number; max: number }` in `rasters.ts`, and `lonOffsetFromLabel(...)`; a manifest test checks each product's `lonOffsetDeg` equals it.
- TIFF hardening (carry-over rows 21 to 23, 160): IFD read results are checked; all `SampleFormat` values are read; big-endian and multi-row strips have tests; the probe assertion, the duplicated 16-bit check and the `unsigned16` band are fixed. Row 24: each product gets an aspect check (2:1) and its orientation from the label.
- Row 192: guard hygiene: each guard names its prior; Mercury's second prior and the Venus planitiae get guards.
- **Mimas archive first** (spec §7): `readZipEntry` streams `MI_170630_DLR_basemap.tif` out of the zip. If its GeoTIFF tags give a global equirectangular grid and its guard passes, Mimas gets the map (Call 8). If not, Mimas gets the placeholder with the true reason.
- Placeholders (Deimos, and Mimas if needed): no `imagery`; the drawer's imagery line reads "No official global map of <name> exists. The body is drawn in a plain colour." (data-driven: a body with `imagery: null` and category `moon`).

- [x] **Step 1: Write the failing tests.** Manifest (each product's offset equals its label's), rasters (each hardening bullet), placement (one guard per mapped moon, run against the committed 1k maps), build (budget still ≤ 60 MB).
- [x] **Step 2: Run them to see them fail.** `npx vitest run pipeline/textures` → FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Build (network, about 1.3 GB, this machine only).** `npm run textures` → the log lists the ten products and "committed texture size … MB" under 60. Look at each 1k map (screenshot-and-refine: orientation, no seam, no stretched pole), then `npm run data:offline` so `bodies.json` picks up the imagery.
- [x] **Step 5: Run them to see them pass.** `npx vitest run pipeline/textures` → PASS. A guard that fails is a wrong offset or a wrong prior, never a lowered threshold; a guard with no usable feature is recorded in the Execution record. `npm test`, `npm run typecheck` → clean.
- [x] **Step 6: Commit** the code and the generated maps, `git commit -m "feat(textures): official USGS maps for the moons with placement guards" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

### Task 9: Exhibit models for the moons

**Files:**
- Modify: `pipeline/exhibit/build.ts` (+ test), `src/core/exhibit/schema.ts` (+ test), `pipeline/build/generatedData.test.ts` (remove `EXHIBIT_PENDING`); generated `public/data/solar-system/exhibit/<moon>.json`, `index.json`

**Interfaces:**
- `EXHIBIT_BODY_IDS` is removed; the build walks every body in `bodies.json`.
- A body with a colour map and no DEM gets a **colour-only rocky model**: colours quantized from its map (`DERIVATIONS.map`), no relief (`reliefExaggeration: null`, `elevation: null`). Inputs come from `LAYER_JOBS` (the same product as Realistic).
- A body with no map (Deimos; Mimas if Task 8 fell back) gets the M2c "no data" path: shades of its illustrative display colour, `noData` "No official global map: shades of an illustrative colour.", `illustrative: true`.
- `EXHIBIT_BUDGET.totalBytes`: from 655,360 to 1,310,720 (Call 9); `fileBytes` unchanged.

- [x] **Step 1: Write the failing tests.** A fixture moon with a map and no DEM gives `reliefExaggeration: null` and ≤ 8 palette colours; a body with no imagery gives the no-data model; the budget check passes at 21 bodies and fails at 1,310,721 bytes. `generatedData.test.ts`: every body ships its Exhibit model (no pending list).
- [x] **Step 2: Run them to see them fail.** `npx vitest run pipeline/exhibit src/core/exhibit pipeline/build/generatedData.test.ts` → FAIL.
- [x] **Step 3: Implement**, then `npm run exhibit -- --offline` (uses the Task 8 cache) → "Exhibit models for 21 bodies (… KB)"; then `npm run data:offline`.
- [x] **Step 4: Run them to see them pass.** `npm test`, `npm run typecheck` → clean. `npx playwright test e2e/exhibit.spec.ts` → pass; look at Io and Deimos in Exhibit (screenshot-and-refine).
- [x] **Step 5: Commit** `git commit -m "feat(exhibit): colour-only and no-data Exhibit models for the moons" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

### Task 10: Triaxial shapes and readable-scale hiding for many moons

**Files:**
- Modify: `src/scene/BodyMesh.tsx`, `src/scene/satelliteVisibility.ts` (+ test), `src/scene/SatelliteOrbitLine.tsx`, `src/scene/BodyLabel.tsx`, `src/scene/frameState.ts` (+ test), `src/scene/labels/labelLayout.ts` (+ test) if carry-over row 157 is still open

**Interfaces:**
- `ellipsoidScale(shape, k): Vec3` = `triaxialRadiiKm × k` when present, else `[eq, eq, polar] × k`. Axis 1 points to longitude 0 (for these synchronous moons, the sub-parent point), axis 3 to the pole, so the long axis of Phobos faces Mars.
- `systemShown(input: { orbitRadiusPx: number; minPx?: number }): boolean` = `orbitRadiusPx ≥ (minPx ?? 24)` (Call 11). The orbit radius on screen is the table ellipse's semi-major axis (or the moon's distance from its parent) over the camera distance × `pixelsPerRadian`. A moon whose system is not shown, or that `satelliteHidden` hides, goes into `frame.bodyHidden`; its label and orbit line hide with it. A selected moon is always shown.
- Labels: category priority already puts planets above moons (M3.1). Check that a moon label never hides its planet's label.
- Carry-over row 157 (if open after the Refresh check): the declutter hidden flag, raycast on the main mesh only, `bodyHidden`, label datum lag.

- [x] **Step 1: Write the failing tests.**
  - `satelliteVisibility.test.ts`: `systemShown` at 23.9 and 24 px; a selected moon is shown.
  - `frameState.test.ts` (or a scene helper test): with the committed catalogue at the default overview camera, all eleven moons are in `bodyHidden`; with the camera 4 × 10⁶ km from Jupiter, the four Galilean moons are not.
  - `ellipsoidScale` test: Phobos gives [13, 11.4, 9.1] × k; Ganymede [2631.2, 2631.2, 2631.2] × k. With the committed rotation at JD 2461317.5, Phobos's axis 1 points within 5° of Mars (Review Focus: the long axis).
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/scene` → FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run them to see them pass.** `npm test`, `npm run typecheck` → clean. Screenshot the overview, Jupiter at 4 × 10⁶ km and Phobos close up; refine.
- [x] **Step 5: Commit** `git commit -m "feat(scene): triaxial moons and readable-scale hiding by system size" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

### Task 11: Moon shadows on the giants, and the rings

**Files:**
- Modify: `src/scene/materials/useBodyUniforms.ts` (+ test), `src/scene/materials/chunks.ts`, `src/scene/materials/GiantMaterial.tsx`, `src/scene/materials/rings.ts` (+ test), `src/scene/materials/RingShell.tsx`; create `src/scene/materials/eclipseMath.ts` (+ test), a TypeScript twin of the GLSL shadow functions

**Interfaces:**
- `pickOccluders(bodyId, bodies, positions, sunPos, unknown: ReadonlySet<string>, max = 4)` (carry-over row 31): only occluders on the sunward side of the receiver (`dot(o − self, sun − self) > 0`) and not in `unknown`; ranked by angular radius seen from the receiver (`radius / distance`), largest first. Allocation stays at zero per frame (H1 Task 6).
- `eclipseMath.ts`: `occluderVisibility(p, toSun, dSun, sunRadius, occ): { visible: number; umbra: number }` and `eclipseLight(...)`, mirroring `chunks.ts` line for line, with a comment that each change goes to both.
- Row 161: the `eclipseLight` floor no longer brightens the penumbra; the μ clamp and the one-sample shell shade are fixed; the Earth tint stays for occluders with an atmosphere.
- Row 42: the giant's limb haze is multiplied by `eclipseFactor` and `ringTransmission`.
- Row 9: ring opacity uses `1 − exp(−τ / μ)` with μ the |cosine| of the view angle to the ring normal (clamped at 0.05).
- Row 43: Uranus's thin rings fade by pixel footprint instead of aliasing into dots (an analytic coverage term in `RingShell`).

- [x] **Step 1: Write the failing tests.**
  - `useBodyUniforms.test.ts`: for Jupiter with Io between it and the Sun, Io is first; a moon behind Jupiter (antisunward) is not picked; a moon in `unknown` is not picked; Earth still gets the Moon in the 2024 eclipse fixture.
  - `eclipseMath.test.ts`: at the shadow axis the visible fraction is 0 in the umbra; it rises monotonically through the penumbra with no value above 1 (row 161); an occluder off the Sun line gives 1.
  - `rings.test.ts`: opacity at μ = 1 equals `1 − e^(−τ)`; at μ = 0.1 it is higher; at μ = 0 it is clamped.
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/scene/materials` → FAIL.
- [x] **Step 3: Implement.** Find a date in 2026 when Io's shadow falls on Jupiter's disc from the app's own positions (a test helper that scans hourly and checks the shadow axis hits Jupiter's ellipsoid with `rayHitsEllipsoid`); record it for Task 13.
- [x] **Step 4: Run them to see them pass.** `npm test`, `npm run typecheck` → clean. Screenshot the shadow transit, Saturn's rings at a low and a high sun angle, and Uranus's rings; refine.
- [x] **Step 5: Commit** `git commit -m "feat(render): moon shadows on the giants, sunward occluder ranking and ring opacity by slant" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

### Task 12: Startup load and textures by on-screen size

**Files:**
- Create: `e2e-perf/startup.spec.ts`
- Modify: `src/scene/FrameDriver.tsx` (a `performance.mark('first-frame')` once), `src/scene/textures/useTieredTexture.ts` (+ test), `src/scene/BodyMesh.tsx`, `src/state/loadCatalog.ts` (+ test, only if the fallback is needed)

**Interfaces:**
- `startup.spec.ts`: five cold loads of the production build (`vite preview`) per arm; the first-frame time is `performance.getEntriesByName('first-frame')[0].startTime`. Arm A serves `bodies.json` with the eleven moons removed (`page.route`), arm B the real file. It prints both medians and the difference. **Pass: B − A ≤ 1000 ms.**
- Carry-over row 12: `textureWanted(input: { drawnRadiusPx: number; selected: boolean; exploring: boolean }): boolean` = selected, exploring, or drawn ≥ 4 px. A body's map loads only once wanted; until then it is drawn in its display colour. Once loaded it stays.
- **Only if B − A > 1000 ms:** `loadCatalog` loads the Sun, the planets and the Moon at startup, and each other system's tables when its system is first shown (`systemShown`, Task 10) or a moon is selected or searched. Until loaded, a moon is `'none'` with the note "Loading position…" (not "out of range"). Tests: a mocked fetch shows the Jupiter tables are not requested at startup and are requested once Jupiter's system is shown.

- [x] **Step 1: Write the failing tests.** `useTieredTexture.test.ts`: `textureWanted` at 3.9 and 4 px, selected, exploring; a body never wanted requests no texture (mocked loader).
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/scene/textures` → FAIL.
- [x] **Step 3: Implement** the mark and `textureWanted`.
- [x] **Step 4: Measure.** `npm run build`, then `npx playwright test -c playwright.perf.config.ts e2e-perf/startup.spec.ts` (this machine; the perf config matches every `e2e-perf/*.spec.ts`, so `npm run perf` runs it too). Record both medians in the Execution record. If B − A > 1000 ms, implement the per-system fallback with its tests and measure again.
- [x] **Step 5: Run the tests.** `npm test`, `npm run typecheck` → clean.
- [x] **Step 6: Commit** `git commit -m "perf(app): first-frame mark, startup check and textures by on-screen size" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

### Task 13: Goldens, end-to-end tests and performance

**Files:**
- Create: `e2e/moons.spec.ts`
- Modify: `e2e/golden.spec.ts`, `e2e/layout.spec.ts`, `e2e/search-layers.spec.ts`, `e2e-perf/perfViews.ts` (+ `perfViews.test.ts`)

**Goldens** (`quality=high&fx=1`, paused):
- `14-jupiter-system`: `/?jd=2461317.5&pause=1&target=jupiter&dist=4000000&azSun=60&el=10` (four moons, labels, lines).
- `14b-io-shadow`: `/?jd=2461044.8333333335&pause=1&target=jupiter&dist=320000&azSun=23&el=8&hide=labels,orbits,moon-orbits` (Task 11, shadow above the Great Red Spot).
- `14c-saturn-system`: `/?jd=2461317.5&pause=1&target=saturn&dist=3000000&azSun=55&el=16` (Titan, Iapetus off frame, rings: carry-over row 9).
- `14d-uranus-rings`: `/?jd=2461317.5&pause=1&target=uranus&dist=200000&azSun=40&el=20` (row 43).
- `14e-io-surface`: `/?jd=2461317.5&pause=1&target=io&explore=1&feature=loki-patera` (one Explore on a moon; feature id from the details file).
- `14f-europa-chapter`: `/?jd=2461317.5&pause=1&target=europa&chapter=overview` (one chapter on a moon).
- `14g-phone-jupiter-system`: as 14 at 390 × 844 (the phone view).

**End-to-end (`moons.spec.ts`):** search "Ganymede" then Enter selects it and the header reads "Moon of Jupiter"; a URL past 2051 shows "Position known from 1800 to 2051 only." and no Io label; Deimos opens Explore with the Interior tab disabled; Esc leaves; Top-down Fit on Jupiter frames the four orbits; reduced motion cuts the chapter's camera drift. `layout.spec.ts`: the phone overlap check for 14g and for Explore on Io. `search-layers.spec.ts`: "Moon orbits" off hides the eleven lines.

**Perf:** `perfViews.ts` gains `jupiter-system` and `saturn-system` (recorded, not H1 targets).

- [x] **Step 1: Write the end-to-end tests and golden entries.**
- [x] **Step 2: Run them to see the new ones fail** before the last fixes: `npx playwright test e2e/moons.spec.ts` → FAIL where a fix is still missing, else PASS (record which).
- [x] **Step 3: Golden loop.** `npx playwright test e2e/golden.spec.ts -g "14"` → images in `test-results/golden/`. Look at each, fix, repeat. Copy the reviewed set to `Assets/m3-2/`.
- [x] **Step 4: Full run (one at a time).** `npx playwright test --workers=3` (about 10 to 25 minutes) → all pass. Record the count and time.
- [x] **Step 5: Performance (this machine, real GPU, about 25 minutes).** `npm run perf`. **Pass:** Auto settles at Medium in `earth`, the Explore views and `chapters`; Medium GPU in `earth` ≤ 14 ms (M3.0: 11.36 ms). Record the table. A miss is found and fixed here (levers: Task 10's hiding, texture tiers, label count), then measured again.
- [x] **Step 6: Commit** `git commit -m "test(m3.2): moon goldens, end-to-end checks and perf views" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

### Task 14: Docs and the vault

**Files:**
- Modify: `README.md` (new body ids for `?target=`), `docs/SETUP.md` (the texture download size, the moon products, the startup check)
- Vault: `Architecture/core.md`, `pipeline.md`, `scene.md`, `ui.md`, `state.md`; [[USGS moon and dwarf planet mosaics]] (status "used", each product's label fields, the Mimas result); new source notes `Data Sources/NSSDCA satellite fact sheets.md` and `Data Sources/JPL satellite physical parameters.md`; [[JPL Horizons]] (the centre references); [[NAIF GM DE440]] (the moon and system GMs used); [[0013-moon-and-dwarf-planet-positions]] (the moons now drawn); [[Changelog]]; [[Home]]; [[Start here]] §6; [[Code quality and requirements]] ("Next": M3.3); [[Sources register]] (`node scripts/sources-register.mjs`); [[2026-10-05-m2a1-carry-over]] (rows closed with commits; new deferred minors); spec §18 (anything amended while building); [[2026-11-27-next-ten-steps]] (Step 8 row); a session note `Sessions/<start date>-session-m3-2-major-moons.md`.

- [x] **Step 1: Write the notes** in plain, short sentences.
- [x] **Step 2: Check the vault links.** All 36 linked notes, headings and image targets in the added text resolve.
- [x] **Step 3: Final checks.** `npm test`, `npm run typecheck`, `npm run data:offline` (no diff apart from `generatedAt`; revert it) → clean. Record the totals.
- [x] **Step 4: Commit** `git commit -m "docs(vault): M3.2 major moons" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

## Calls for the user
These are the planner's calls. Each can be undone.
1. **Fact sources split:** mass, density, albedo and the orbit rows from the NSSDCA sheets; mean radius from JPL Physical Parameters, with its sigma shown as the uncertainty. The masses used for the barycentre stay NAIF GM (spec §5.4).
2. **A new fact, geometric albedo,** because every sheet gives it. Iapetus's "0.05 / 0.5" is shown as written.
3. **Synchronous rotation is shown as "Synchronous"** with the sheet's footnote, not as a number derived from the orbital period. Phobos and Deimos show their stated rotation periods.
4. **A new magnetosphere kind, `unstated`,** for a moon with no official sentence about a field. The drawer says so. The alternative (leaving it out) breaks the schema; claiming "none" would be unsourced.
5. **Triaxial shapes wherever PCK00011's first two radii differ** (Phobos, Deimos, Io, Europa, Mimas, Enceladus, Titan), one generic rule, not only Phobos and Deimos. Iapetus is oblate and already drawn so.
6. **Titan gets no haze shell in M3.2.** Its map's note says it is near-infrared through the haze. A haze look is later work.
7. **Phobos uses the Viking DLR-controlled mosaic** (spec §7), not the 16 ppd Mars Express mosaic.
8. **Mimas uses the DLR basemap in the USGS archive** if its GeoTIFF tags show a global grid and its guard passes. Its credit line is "USGS Astrogeology Science Center (NASA Cassini data, DLR processing)". Otherwise it gets the placeholder.
9. **The Exhibit total budget rises from 655,360 to 1,310,720 bytes.** It was sized for ten bodies; eleven moons at about 28 KB each would pass it. The per-file limit stays.
10. **A temporary `EXHIBIT_PENDING` list** in the generated-data test between Task 2 and Task 9, so the catalogue lands before the maps. Task 9 removes it.
11. **Moons, their labels and their lines show only when their projected orbital radius reaches 24 CSS px in Readable scale,** on top of the existing hiding of inflated moons. A selected moon always shows.
12. **The Phase chip stays for the Moon only** (spec §17.12).
13. **A mission is listed under a moon only when its official page names that moon.**
14. **No field lines for Ganymede in M3.2.** Its field is a cited note. Fields for moons are later work.
15. **Uranus keeps `represents: 'planet'`**: it has no modelled moons yet.
16. **Mars is switched too,** though its moons shift it by under a metre, so the rule is the same for every parent.
17. **Earth's centre check becomes a full 3-D distance** (carry-over row 154). Earth's shown figure will change.
18. **Row 236 is fixed only where a new official sentence is found;** otherwise it stays open.
19. **Tables load per system only if the startup check fails** (first frame more than 1 s later).
20. **Maps load once the drawn radius reaches 4 CSS px** (carry-over row 12), or when it is selected or explored.

## Risks
- **The 1.3 GB texture download** runs on this machine only and can fail part-way. `fetchBinaryCached` reuses every complete cached file, but a file cut off part-way is fetched again whole; Triton alone is 300 MB.
- **Mixed map conventions.** Five maps are labelled `PositiveWest`, and four run 0 to 360. A wrong offset puts every pin on the wrong side. The guards catch it, but two high-pass or part-global maps (Enceladus, Triton) may have no feature with clear contrast.
- **Curation volume.** Eleven moons need discovery, missions, landmarks, and some interiors and atmospheres, each with an exact sentence. Pages change; a quote that is not found is fixed with the page's words, never by loosening the check. Task 6 is the longest task.
- **Performance on the Intel UHD.** Eleven more bodies, labels, orbit lines and maps. Task 10's hiding and Task 12's texture rule are the levers; Task 13 measures.
- **Startup.** The eleven tables add about 6.4 MB (Phobos 2.4 MB). If the first frame slips by more than 1 s, Task 12 adds per-system loading, which touches the loader and the out-of-range note.
- **The uncommitted `e2e-perf/perfViews.ts` change** fails one unit test today; it must be settled before Task 1 (Refresh check).
- **Horizons reference refetch** (Task 3) rewrites the whole reference file. A changed old sample is a ruling, not a silent update.
- **M3.1 carry-over rows** (38, 87 to 90, 157, 217, 221) are not marked closed in the carry-over note. If any is open, Task 10 grows.

## Execution record
In progress (as of 2026-12-13). Branch `m3-2-major-moons` was made from d91b944. Session: [[2026-12-11-session-m3-2]].

| Task | Status | Commits |
|---|---|---|
| 1 | Done, reviewed (1 fix round) | e27324d, 1fb5495 |
| 2 | Done, reviewed (1 fix round) | 33104ed, 427337f |
| 3 | Done, reviewed | aba536a |
| 4 | Done, reviewed (1 fix round) | 32a4bb1, daa5561 |
| 5 | Done, reviewed | 35a0226 |
| 6 | Done, reviewed | 281bf41 |
| 7 | Done, reviewed | 8e22ff2 |
| 8 | Done. Ten maps built offline, inspected and checked for placement. | efb8f23 |
| 9 | Done. All 21 models built offline, verified against the catalogue and exercised in Chromium. | 378b5ca |
| 10 | Done. Triaxial moons, visibility, picking, labels and body count verified. | 307f52c |
| 11 | Done. Io transit, eclipse lighting and ring coverage verified. | a71e7cd |
| 12 | Done. First frame +75.4 ms with eleven moons. Maps load by drawn radius or user focus. | b5431c5 |
| 13 | Done. Seven views reviewed. All browser and hardware checks passed. | ec296fb |
| 14 | Done. Catalogue, source register, setup and vault links checked. | This documentation commit |

- **Centre checks (Task 3):** Earth 8,541 km (11.8″), Mars 71,563 km (65.8″), Jupiter 1,149,745 km (309″), Saturn 4,395,426 km (544.9″), Neptune 1,463,512 km (45″). The approximate planet elements cause most of this. Earth's check is now 3-D (call 17; carry-over row 154 closed).
- **Rulings:**
  - **P-1:** Task 4 holds the fallback chapter.
  - **P-2:** Task 13's system views are recorded only.
  - **P-3:** the 20 calls stand.
  - **F-1 and F-2:** run Vitest from PowerShell or a capital `C:` folder.
  - **T5-1 to T5-3:** the quote-check details.
  - The full wording is in the session note.
- **For the final review:**
  - Mars's drawer must show its centre check.
  - `EXHIBIT_PENDING` must be empty after Task 9.

- **December 13, Task 8 complete.** Rebuilt ten official maps offline and inspected the 1k images. Each orientation test rejects a mirror and a half-turn. The tests for archived Mimas, filtered Enceladus, Triton and Phobos compare named terrain against independent source samples. Product qualifications and the projection table are in [[USGS moon and dwarf planet mosaics]]. Published textures total 23.1 MB. The regenerated catalogue contains 21 bodies and 284 sources. All 2,220 unit tests, typecheck and production build passed.
- **December 13, Task 9 complete.** The 21 Exhibit files total 726,917 bytes (budget 1,310,720 bytes). The largest is 55,890 bytes (file budget 65,536). The ten mapped moons use colour from the same source products as Realistic, with no elevation. Deimos uses faceted shades of its illustrative colour with a no-map note. Inspected Io and Deimos close-ups and refined Deimos’s shading. The 2,218 unit tests, nine Exhibit browser tests, typecheck and production build passed. The two tests specific to the temporary pending list were retired.
- **December 13, Task 10 complete.** At JD 2461317.5, the positive body-fixed X axis of Phobos lies 2.285° from the direction toward Mars, within the planned 5° tolerance. The regression test uses the published rotation and orbit tables. The Phobos mesh measured 13 × 11.4 × 9.1 km in radius. Its lighting, ground camera, horizon test and Surface pins now use the same axes.
- **Task 10 decisions.** Use the instantaneous moon–parent distance divided by camera–parent distance, times pixels per radian. Call 11 uses the 24 CSS pixel **radius** in the Task 10 interface. It applies in Readable scale. A selected moon bypasses both size and overlap hiding when its position is known. The Top-down label exception from spec §18 still applies. Missing positions hide the mesh, picking, label and orbit even for a selection.
- **Task 10 visual checks.** At JD 2461317.5 the default overview hid all eleven new moons and showed zero satellite lines. The overview count now excludes hidden bodies. At Jupiter, 4 million km, the first 1280 × 720 render hid all four Galilean labels. Reused the Surface label layout, gave crowded moons short leaders and reduced facts-panel spacing on short desktop windows. The second desktop render showed all four labels and orbit lines alongside Jupiter. At 390 × 844 Callisto is outside the same camera frame. The other three labels fit. Inspected Phobos and the Stickney pin, and checked that Io hides beyond the table dates. All 2,226 unit tests, four targeted Chromium tests, typecheck and production build passed. The full visual and performance suites belong to Task 13.
- **December 13, Task 11 complete.** The first 2026 hourly sample with an Io shadow axis within 0.32 Jupiter radii is JD 2461044.8333333335 (4 January, 07:58:50 UTC on the app clock). The axis passes 0.162 equatorial radii from the centre. The regression checks the ray against the rotating ellipsoid and tests the first shadow slot at this transit and at the 2024 solar eclipse. Chromium showed the shadow above the Great Red Spot at the Task 13 view for `14b-io-shadow`.
- **Task 11 ring checks.** At 460,000 km from Saturn the Sun was −3.61° above the ring plane at JD 2461041.5 and +26.73° at JD 2457900.5. Also checked Saturn at 3 million km and Uranus at the planned 200,000 km. On a black sky the Uranus close-up initially produced zero light in the sampled region. The generated albedo profile is linear. Removing the extra sRGB decode, integrating slant-corrected opacity over each pixel and allowing partial coverage at the outer edge gave a faint arc across all 320 sampled rows at 135,000 km. Peak red fell from 10 to 4 out of 255 at 240,000 km. The published ring widths and colours are unchanged.
- **Task 11 verification.** All 2,232 tests passed across 205 files. Typecheck and production build passed. Chromium with SwiftShader at Medium, effects on, 1280 × 720 also showed the April 2024 solar eclipse and March 2025 copper Moon. Task 13 still needs the full visual suite and real GPU timings.
- **December 13, Task 12 complete.** The production build ran under Vite preview at 1600 × 900. Each arm used five fresh Chromium contexts, alternating which arm went first. Both intercepted the catalogue request. Only the baseline removed the eleven new moons. The timer ends after the first frame submission, before all texture tiers have necessarily loaded.
- **Startup measurements in ms.** A (10 bodies) recorded 2360.6, 548.5, 566.1, 600.2 and 534.6, median **566.1**. B (21 bodies) recorded 1011.8, 631.6, 630.5, 650.6 and 641.5, median **641.5**. B − A was **+75.4 ms**, below the 1000 ms limit. Keep the orbit tables available at startup. Run `npm run build` before the Task 13 performance suite so the startup check uses the current production bundle.
- **Texture checks.** A visible body first qualifies at a drawn radius of 4 CSS px. Selection and Explore qualify at any size. Once enabled, zooming away leaves the maps loaded. Readable scale gives planets at least 5 px and moons at least 3 px. Chromium verified zero requests for the ten new moon maps in the overview, then one Io 1k map request when selected at Low. The High quality HD check passed too. All 2,234 unit tests, typecheck, production build and the cold startup test passed.
- **December 13, follow-up on row 155.** The new satellite tables read the powers of ten from their headers. Earth’s Moon still used hard-coded multipliers. `eb3b0be` validates the mass and distance units in the original Moon sheet and reads their exponents. A fixture comparison reproduced the published mass, semimajor axis, perigee and apogee exactly. All 41 focused tests passed.
- **Task 13, browser checks.** The first run passed four of the five moon tests. The Explore button’s accessible name includes the shortcut. Correcting the selector made the Deimos test pass. The next run passed all 15 checks, including both phone layouts, all twelve orbit lines and the seven views. Top-down Fit was checked by projecting every sampled vertex in the four Galilean orbits. The Europa chapter check compared the camera’s orientation over six frames of reduced-motion playback.
- **Task 13, visual review.** The transit and Uranus views use 1600 × 900 so the facts panel clears the subject. The other desktop views use 1280 × 720. At 390 × 844, Callisto is outside the Jupiter camera. The ringed-planet label now tries a row below the rings, then the globe, leaving nearby moons clear. The second Saturn pass kept Titan visible. Europa’s long atmosphere note now wraps above the bottom edge. The seven reviewed PNGs are in `Assets/m3-2/`.
- **December 14, browser suite.** The December 13 run with three workers stopped after about 15 minutes, with 201 passes and a five-second canvas timeout on the Top-down Sun view. The test now checks the existing scene-ready signal before canvas visibility. A list comparison against all 254 test names identified the 52 unfinished cases and that timeout. The 53-case run passed in 21.8 minutes. The combined logs cover 254 distinct passes. These timings exclude the overnight interruption.
- **Hardware measurements.** All 162 performance checks passed in 56.7 minutes. Chromium used Intel UHD Graphics through ANGLE D3D11 at 1600 × 900. GPU timer queries supplied all 63 fixed-preset medians. Auto settled at Medium in all 21 views. Earth at Medium measured 12.37 ms, within the 14 ms target. The longest measured gap in the monitored Explore and chapter submissions was 227.7 ms with timing enabled and 99.9 ms with it disabled. The limit was 250 ms.
- **Repeat startup measurement.** The production preview took 718.5 ms for 10 bodies and 944.3 ms for 21 at the median, a difference of 225.8 ms. Both this run and the Task 12 run passed. The app still loads the orbit tables at startup.

### GPU medians on December 14

The three preset columns are milliseconds of GPU work per frame. The last column is the final quality setting from the separate Auto run.

| View | High | Medium | Low | Auto |
|---|---:|---:|---:|---|
| `earth` | 68.50 | 12.37 | 8.36 | Medium |
| `overview` | 90.01 | 12.81 | 7.11 | Medium |
| `sun` | 92.69 | 14.55 | 8.17 | Medium |
| `explore-surface` | 74.75 | 15.74 | 10.67 | Medium |
| `explore-exploded` | 75.90 | 15.59 | 11.31 | Medium |
| `explore-section` | 66.17 | 14.12 | 10.58 | Medium |
| `explore-fields` | 64.28 | 10.98 | 7.92 | Medium |
| `chapters` | 71.01 | 14.16 | 9.20 | Medium |
| `jupiter-system` | 61.09 | 9.15 | 6.37 | Medium |
| `saturn-system` | 62.53 | 9.89 | 6.99 | Medium |
| `top-down` | 60.44 | 9.13 | 6.41 | Medium |
| `from-body` | 60.24 | 10.82 | 8.11 | Medium |
| `from-body-sun` | 89.07 | 14.30 | 8.90 | Medium |
| `fly` | 65.88 | 11.76 | 7.90 | Medium |
| `exhibit-lab` | 65.01 | 11.07 | 7.94 | Medium |
| `exhibit-exploded` | 74.56 | 12.98 | 8.18 | Medium |
| `exhibit-studio` | 64.77 | 11.37 | 7.92 | Medium |
| `exhibit-earth` | 66.68 | 12.02 | 8.36 | Medium |
| `exhibit-overview` | 89.81 | 13.49 | 7.43 | Medium |
| `exhibit-explore-surface` | 64.66 | 11.10 | 7.79 | Medium |
| `exhibit-chapters` | 64.57 | 10.79 | 7.51 | Medium |

### Final verification

The Intel compiler reported X4000 in `ringProfile` during the full run. Both outputs now start transparent and the narrow-footprint path samples the base texture level explicitly. The warning disappeared when compiling from a cold shader cache. Comparing the same cropped ring regions before and after the change, the maximum channel difference was 2 out of 255. The table above records the full run before that adjustment. Four ring screenshots and 80 focused unit tests passed after it.

The full unit run passed 2,239 tests in 205 files. The production build and typecheck passed. The build still reports the existing chunk-size warning. `npm run data:offline` reproduced 21 bodies, 284 sources and 21 details files. The only differences were the generation dates in the body file and 21 details files. Restoring those timestamps left the data tree clean. The register lists all 284 sources in 11 families, with none unused.

The final focused GPU run passed all five checks without X4000. At Medium, Earth measured 12.76 ms, Jupiter’s system 9.38 ms and Saturn’s system 9.92 ms. Auto returned to Medium on Saturn. The final startup medians were 704.4 ms and 882.1 ms, a difference of 177.7 ms. These checks cover the shader adjustment after the full suites.

The closing note is [[2026-12-11-session-m3-2-major-moons]]. Next is Step 9 in [[2026-11-27-next-ten-steps]].
