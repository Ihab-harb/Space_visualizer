---
title: M3.0 Foundations — Implementation Plan
date: 2026-11-28
status: Foundations implemented locally
milestone: M3.0
spec: "[[2026-11-28-m3-moons-and-dwarf-planets-design]]"
tags: [plan, m3, ephemeris, pipeline]
---

# M3.0 Foundations Implementation Plan

Back to [[Home]] · Spec: [[2026-11-28-m3-moons-and-dwarf-planets-design]] (§5, §6, §11, §12) · Decision: [[0013-moon-and-dwarf-planet-positions]] · Program: [[2026-11-27-next-ten-steps]] (Step 6) · Follows [[2026-11-28-m2c3-exhibit-staging]] · Handbook: [[Rules]], [[Methodology]]

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a measured position for every M3 body, fitted to JPL Horizons and committed, plus the catalogue, system-state and loading changes a moon needs, and the floating-origin and depth checks for far bodies. No new body is drawn yet.

**Architecture:** `src/core` gains a second table format, `ellipse-segments` (one precessing Kepler ellipse per segment, evaluated with the existing Kepler and conic code), a `table` orbit for Sun-orbiting bodies, a general barycentre rule (a parent is shifted by the sum of its moons' shares) and a `'none'` state outside a table. The pipeline gains resumable, polite Horizons access, a Levenberg–Marquardt ellipse fitter, a list of the eighteen M3 bodies with their fixed targets, and `npm run ephemerides`, which fetches, fits each trial, measures it on held-out and dense samples, keeps the smallest file that meets the target, and writes the table and its check file. The tables are committed now and referenced by bodies in M3.2 and M3.3.

**Tech Stack:** the existing stack (TypeScript strict, Zod 4, Vitest with globals off, Testing Library, Playwright, tsx). No new dependencies.

**Spec:** `Space_visualizer/Specs/2026-11-28-m3-moons-and-dwarf-planets-design.md`. Executors read it and [[0013-moon-and-dwarf-planet-positions]] first.

**Branch:** `m3-0-foundations`, created in place from `m2c3-exhibit-staging` (Ruling P3 of the program: nothing is pushed). If M2c.3 is merged by then, branch from its merge point instead.

## Global Constraints
- Every rule in [[Rules]] holds: official sources only, each value cited, no Wikipedia or aggregators. The sources used here are JPL Horizons, the cached [[NAIF GM DE440]] kernel (GM values) and the JPL mean-elements page (only for the fixed `aKm` in the targets).
- `src/core` stays pure: no React, three.js or Zustand imports; `zod` only.
- Frames and units: ecliptic J2000 (`REF_PLANE 'ECLIPTIC'`, `REF_SYSTEM 'ICRF'`), km, TDB Julian dates, float64. Moon tables are relative to the parent's centre; Sun-orbiting tables to the Sun's centre (`500@10`).
- **Span:** every new table starts at `startJdTdb` 2378499.5 (1800-01-04 00:00 TDB) and covers `endJdTdb` 2470172.5 (2051-01-01 00:00 TDB). Its range is `start + n × L` with `n = ceil((end − start) / L)`. **Rows are fetched to `start + n × L` for the longest kept trial of the body**, so the last segment is whole and measured (spec §5.3).
- **Targets, fixed now** (spec §5.2; `max(5, aKm × 2.908882e-4)` km with the JPL mean-elements `a`): Phobos 5.0, Deimos 6.8, Io 122.7, Europa 195.2, Ganymede 311.4, Callisto 547.7, Mimas 54.1, Enceladus 69.3, Titan 355.4, Iapetus 1036.1, Triton 103.2, Charon 5.7 km; the six Sun-orbiting tables 1 km. The data test fails on a miss that is not in `ACCEPTED_MISSES` (empty; only the user's decision fills it).
- **Ellipse segment layout** (10 numbers, this order): `aKm, e, iDeg, nodeDeg, nodeRateDegPerDay, varpiDeg, varpiRateDegPerDay, lambdaDeg, lambdaRateDegPerDay, lambdaAccelDegPerDay2`. Time `dt` is in days from the segment's middle. Rounding steps: `[0.001, 1e-9, 1e-8, 1e-8, 1e-11, 1e-8, 1e-11, 1e-8, 1e-11, 1e-15]`. Chebyshev coefficients round to 0.001 km (`roundKm`, as the Moon).
- **Sampling:** moons at `max(120, floor(periodDays × 1440 / 6))` minutes; all six Sun-orbiting bodies every 2 days (2880 minutes). Even samples are fitted, odd samples held out. **Every segment of every trial has at least 6 fitted samples (ellipse) or `degree + 1` (Chebyshev).** Dense windows: three, starting at JD 2385000.5, 2433282.5 and 2461317.5; moons two periods long at `max(1, floor(periodDays × 1440 / 100))` minutes; Sun-orbiting bodies 64 days at 12 hours.
- **Trials:** moons, `segmentDays` = 8, 16, 32 and 64 periods (rounded to 1e-4 d); Sun-orbiting bodies, `(segmentDays, degree)` = (64, 10), (128, 12), (256, 12), (512, 14). Keep the smallest file that meets the target. A trial that does not converge is a miss (`maxKm: Infinity`), not an abort.
- **The ladder when every trial misses** (spec §5.2): (1) ellipse segments of 4, then 2 periods where each segment keeps at least 6 fitted samples (Phobos stops at 4); (2) for Ganymede, Callisto, Titan, Iapetus, Triton and Charon, Chebyshev tables of 0.5 and 1 period at degree 10 and 12 from a second fetch at `floor(periodDays × 1440 / 64)` minutes (16 fitted samples in a half-period segment); (3) stop the step and ask the user. A miss over 3 × the target stops at once.
- **Budget:** the eighteen tables together ≤ 8 MB (expected 6 to 7.5 MB, spec §5.2). Phobos over 1.5 MB is the expected ruling; any other file over 1.5 MB, or a total over 8 MB, is a ruling. Committed check files hold at most 1,000 thinned held-out samples, every dense sample, and the worst sample of each summary.
- **Horizons access:** one request at a time, 400 ms apart; chunks of at most 20,000 rows; each chunk cached on its own and used without the network when its URL matches; an error answer is never cached; HTTP 429, 500, 502, 503, 504, timeouts and network errors retried after `Retry-After` (capped at 300 s) or after 5, 10, 20, 40, 80 and 160 s, then the run stops naming the chunk.
- The Moon's table, check file, fallback and figures do not change (`npm run data:offline` writes the same bodies file apart from `generatedAt`).
- Windows: `npm test` and `npm run typecheck` from PowerShell. Never two Playwright runs at once. Never stop processes by name. `npm run perf` and the Horizons download run on this machine only.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Stage files by name. The vault is updated in the same step as the code. Plain, short sentences.

## Review Focus
1. **A date on a segment boundary, the table's last instant, one second past it.** Expected: a finite position from the right segment, a jump between segments under twice the target, and `'none'` (not NaN, not an extrapolation) past the end. Pinned in Task 1 (boundary, last-instant and outside tests) and Task 7 (the data test measures the largest jump at every boundary of every committed ellipse table).
2. **A parent with several moons** (Jupiter with four, later). Expected: the parent is shifted once, by the sum of each moon's share; a moon outside its table adds nothing. Pinned in Task 2 (two-moon fixture).
3. **Near-circular, retrograde and fast-precessing orbits in the fitter** (Deimos e ≈ 0, Triton at 157°, Mimas's node at about −1°/d, Titan's e 0.029). Expected: the fit converges from the staged seed; no NaN from an undefined periapsis. Pinned in Task 5 (synthetic fits) and Task 6 (the Titan and Mimas pilot).
4. **Horizons answers that are errors, throttled, short or gappy, and a run that dies part-way.** Expected: an error is never cached; 429 and 503 back off; a gap stops the body with its name, chunk and date; a rerun fetches only the chunks it lacks. Pinned in Task 4 (cache-first and retry tests with a mocked fetch) and Task 6 (`gridSamples` throws on a gap).
5. **A missing or wrong table file, and a date outside every table.** Expected: the loader's error names the file; `systemState` still returns every body with a finite position and `'none'` where no model covers the date. Pinned in Task 2 (empty-tables test) and Task 3 (loader tests).

## Notes from the plan check (2026-11-29)
All Blocking and Should-fix findings of `.superpowers/sdd/check-m3.md` are folded in above and below. Left as notes:
- The Task 9 precision test is an arithmetic check of the float64-to-float32 step the scene uses (`BodyMesh` places `position − camera` the same way); a regression in the scene's own placement is caught by the goldens, not by this test.
- The carry-over rows 150, 153, 155 and 156 are H2's numbering, which is not on disk yet. The code evidence today: the 1 % tolerance is `buildSolarSystem.ts` (`check.heldOut.length * 0.99`), `moon.json` is hard-coded in `pipeline/run.ts`, `systemState` allocates a new Map each call (`system.ts`).
- The program plan's table still names Step 6 "M3 design" on `m3-design`; the controller changes it to M3.0 on `m3-0-foundations`.

---

## Refresh check (before Task 1)
This plan was written on 2026-11-28 against `h2-carry-over` at `062147d` and revised on 2026-11-29 (the branch had moved on to `0096dfd`). H2 and M2c.1 to M2c.3 run first.
- [x] `git log --oneline 0096dfd..m2c3-exhibit-staging -- src/core/catalog/schema.ts src/core/ephemeris src/scene/frameState.ts src/scene/SatelliteOrbitLine.tsx src/scene/SceneRoot.tsx src/state/loadCatalog.ts pipeline/build pipeline/run.ts pipeline/lib/fetchCached.ts pipeline/sources/horizons.ts pipeline/sources/jplSatElem.ts`. M2c.1 adds `BodySchema.exhibit` and touches `validate.ts` and `run.ts`; M2c.3 changes `SatelliteOrbitLine.tsx` and `SceneRoot.tsx` (staging hides lines). Adjust the file lists and signatures below to what is there.
- [x] Carry-over rows 150, 153, 155 and 156 (H2 table in [[2026-10-05-m2a1-carry-over]]) are still labelled M3 and open; if H2's table is not there, check the code evidence in the notes above. Drop any H2 closed.
- [x] Record the baseline: `npm test` count, `npm run typecheck`, and the `npm run data:offline` line ("Wrote … bodies and … sources and … details files").
- [x] Horizons spans, one list query per body (`TLIST` at 2378499.5 and at `start + n × L` of the body's longest trial; Iapetus's longest reaches about JD 2475250, in 2065): each answers. Where an end does not, drop the trials whose last segment it cannot cover and record it. If a start changed, move `startJdTdb` and say so in the spec's §18.
- [x] Free disk ≥ 1 GB for `pipeline/raw/` (about 400 MB of Horizons rows).
- [x] [[0013-moon-and-dwarf-planet-positions]] still has number 0013; fix links if not.

## File Structure
| File | Responsibility | Task |
|---|---|---|
| `src/core/catalog/schema.ts` | `EllipseSegmentsFileSchema`, `EphemerisTableSchema`; `table.kind` and nullable `meanElements` on satellites; `TableOrbitSchema`; `system-barycentre`; `shape.triaxialRadiiKm`; the `massRatio` comment | 1, 2 |
| `src/core/ephemeris/ellipseSegments.ts` (new), `tables.ts` (new) | Range, segment lookup, ellipse at a date, position; `evaluateTable`, `tableRange` | 1 |
| `src/core/ephemeris/system.ts`, `state.ts`, `types.ts` | General barycentre rule, `'none'`, table orbits, map reuse, orbit paths | 2, 3 |
| `src/core/ephemeris/osculating.ts` (new) | `stateToConic`, `tableOrbitConic` | 3 |
| `src/core/catalog/catalog.ts`, `src/state/loadCatalog.ts`, `src/scene/frameState.ts`, `src/scene/SatelliteOrbitLine.tsx`, `src/ui/accuracy.ts`, `src/ui/citations.ts`, `src/ui/liveStats.ts` | Both formats in the catalogue; parallel load; `bodyUnknown`; null mean elements | 2, 3 |
| `src/test/fixtures.ts` | A two-moon system, an ellipse table, a Sun-orbiting table body | 1, 2 |
| `pipeline/lib/fetchCached.ts`, `pipeline/sources/horizons.ts` | Cache-first chunks, accept check, retry and backoff; queries for any body and centre, state-vector parser, error detection | 4 |
| `pipeline/lib/ellipseFit.ts` (new) | Osculating start, staged seed, propagation, Levenberg–Marquardt fit, table fit | 5 |
| `pipeline/sources/ephemerisBodies.ts` (new) | The eighteen bodies, fixed targets, steps, trials, fetch ends | 6 |
| `pipeline/lib/tableCheck.ts` (new) | Sample grid, per-segment counts, measuring a table, choosing a setting, the check-file type, `horizonsCheckFrom` | 6, 8 |
| `pipeline/scripts/fetchEphemerides.ts` (new), `package.json` | `npm run ephemerides` | 6 |
| `public/data/solar-system/ephemeris/<id>.json`, `pipeline/reference/ephemeris-checks/<id>.json` (generated) | The eighteen tables and their checks | 6, 7 |
| `pipeline/build/ephemerisData.test.ts` (new) | Committed tables meet their fixed targets | 7 |
| `pipeline/build/validate.ts`, `pipeline/run.ts`, `pipeline/build/buildSolarSystem.ts`, `pipeline/sources/jplSatElem.ts`, `pipeline/sources/naifGm.ts` | Validate both orbit kinds; no hard-coded Moon path; strict held-out check; empty cells; mass ratios | 8 |
| `src/scene/precision.ts` (new), `src/scene/cameraRange.ts` (new), `src/scene/SceneRoot.tsx` | Floating-origin and depth checks; the camera's near and far as constants | 9 |
| `README.md`, `docs/SETUP.md`, vault notes | `npm run ephemerides`, architecture, sources, history | 10 |

---

### Task 1: Ellipse-segment tables in core

**Files:**
- Create: `src/core/ephemeris/ellipseSegments.ts`, `ellipseSegments.test.ts`, `src/core/ephemeris/tables.ts`, `tables.test.ts`
- Modify: `src/core/catalog/schema.ts` (+ `schema.test.ts`), `src/test/fixtures.ts` (an Io-like one-segment and three-segment ellipse table)

**Interfaces:**
- Consumes: `ChebyshevFile`, `chebyshevRange`, `evaluateChebyshev`; `ConicElements`, `positionAtEccentricAnomaly` (`conic.ts`); `solveKeplerElliptic`; `DEG`, `normalizeDeg180`.
- Produces:
  - `ELLIPSE_FIELDS` (the Global Constraints order) `as const`.
  - `EllipseSegmentsFileSchema = { schemaVersion: 1; kind: 'ellipse-segments'; bodyId; centreId; frame: 'ecliptic-j2000'; unit: 'km'; sourceId; startJdTdb (finite); segmentDays (> 0); segments: number[][] (≥ 1) }`, each segment exactly 10 finite numbers with `aKm > 0` and `0 ≤ e < 1`. `type EllipseSegmentsFile`.
  - `EphemerisTableSchema = z.union([EllipseSegmentsFileSchema, ChebyshevFileSchema])`; `type EphemerisTable`.
  - `ellipseSegmentsRange(file): { fromJdTdb; toJdTdb }` (to = start + n × L).
  - `ellipseAt(file, jdTdb): { conic: ConicElements; eccentricAnomalyRad: number } | null`. Segment `k = min(floor((jd − start) / L), n − 1)`, null outside `[from, to]`; `dt = jd − (start + (k + 0.5) L)`; node = `nodeDeg + nodeRate·dt`; ϖ = `varpiDeg + varpiRate·dt`; λ = `lambdaDeg + lambdaRate·dt + ½·lambdaAccel·dt²`; M = λ − ϖ; ω = ϖ − node.
  - `evaluateEllipseSegments(file, jdTdb): Vec3 | null`.
  - In `tables.ts`: `isEllipseSegments(t): t is EllipseSegmentsFile` (`'kind' in t && t.kind === 'ellipse-segments'`), `tableRange(t)`, `evaluateTable(t, jdTdb): Vec3 | null`.

- [x] **Step 1: Write the failing tests.**
  - `ellipseSegments.test.ts`: a one-segment table, `a 421700, e 0, i 0, node 0, ϖ 0, λ 0, λ̇ 203.4889538`, rates and acceleration 0. At the middle the position is `[421700, 0, 0]` (1e-6 km); a quarter period later (`90 / 203.4889538` d) it is `[0, 421700, 0]` (1e-6 km).
  - Eccentric: `e 0.1`, M = 0 at the middle → distance `a(1 − e)` (1e-6 km).
  - Rates: with `nodeRate 1` and `i 10`, the orbit normal at `dt = 5` points to node longitude 5° (normal `[sin i sin Ω, −sin i cos Ω, cos i]`, 1e-12). With `lambdaAccel 2e-6`, the mean longitude at `dt = 10` is `λ̇·10 + 1e-4` degrees (1e-9).
  - Review Focus 1: a three-segment table; at `start + L − 1e-9` segment 0 is used and at `start + L` segment 1; `jd === to` is finite and equals the last segment's ellipse at `dt = L/2`; `to + 1/86400` and `start − 1/86400` give null.
  - Schema: a 9-number segment, `e = 1` and `aKm = 0` each fail `safeParse`.
  - `tables.test.ts`: `evaluateTable` on the existing Moon fixture table equals `evaluateChebyshev`; on the ellipse fixture equals `evaluateEllipseSegments`; `tableRange` matches each format's range.
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/core/ephemeris/ellipseSegments.test.ts src/core/ephemeris/tables.test.ts src/core/catalog/schema.test.ts` → FAIL (module not found).
- [x] **Step 3: Implement** the schema, `ellipseSegments.ts` and `tables.ts`.
- [x] **Step 4: Run them to see them pass.** Same command → PASS. Then `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(core): ellipse-segment ephemeris tables`.

### Task 2: Orbits and the system state

**Files:**
- Modify: `src/core/catalog/schema.ts` (+ test), `src/core/ephemeris/system.ts` (+ test), `src/core/ephemeris/state.ts` (+ test), `src/core/ephemeris/types.ts`, `src/core/catalog/catalog.ts`, `src/test/fixtures.ts`, and each reader of `meanElements` the typecheck names (today `src/ui/accuracy.ts`, `src/ui/citations.ts`, `src/ui/liveStats.ts`, `pipeline/build/buildSolarSystem.ts`)

**Interfaces:**
- Consumes: Task 1 (`EphemerisTable`, `evaluateTable`, `tableRange`, `isEllipseSegments`).
- Produces:
  - `MeanElementsSchema` (the existing object, extracted). `SatelliteOrbitSchema.table` gains `kind: z.enum(['chebyshev', 'ellipse-segments']).default('chebyshev')`; `meanElements: MeanElementsSchema.nullable()` (null: not drawn outside the table). The committed `bodies.json` parses unchanged.
  - The `barycentre.massRatio` comment reads "μ = GM_satellite / GM_system: the satellite's GM over the GM of the system its parent's position stands for (for Earth, GM_Earth + GM_Moon)".
  - `PlanetApproxOrbitSchema.represents`: `'planet' | 'earth-moon-barycenter' | 'system-barycentre'`.
  - `TableOrbitSchema = { type: 'table'; represents: 'body' | 'system-barycentre'; table: { file; sourceId; validFromJdTdb; validToJdTdb; horizonsCheck: HorizonsCheck }; osculatingGm: SourcedValue }` (a number > 0, km³/s²). `OrbitSchema` adds it; `type TableOrbit`. The table file's `bodyId` is always the owning body's id (Pluto: `pluto`, even though the table is the system barycentre).
  - `shape.triaxialRadiiKm: z.tuple([positive, positive, positive]).optional()`.
  - `Catalog.ephemerisTables: ReadonlyMap<string, EphemerisTable>`; `createCatalog` takes that type.
  - `NO_MODEL = 'none'` exported from `types.ts`; `BodyState.tableId` documents `'horizons-chebyshev' | 'ellipse-segments' | 'mean-elements' | 'none'` for table bodies.
  - `satelliteGeocentricKm(orbit, tables, bodyId, jd)`: the table when loaded and covering the date (`tableId` `'horizons-chebyshev'` or `'ellipse-segments'` by kind); else the mean elements when not null; else `{ r: [0, 0, 0], tableId: 'none', inValidRange: false }`.
  - `systemState(bodies, tables, jdTdb, out?: Map<string, BodyState>): Map<string, BodyState>`: clears and fills `out` when given (carry-over row 156).
    1. Fixed and planet bodies through `bodyState`.
    2. Table bodies: inside the range, the table position with `tableId 'horizons-chebyshev'`; else `[0, 0, 0]`, `'none'`, `inValidRange false`.
    3. Satellites, parents before children (a satellite whose parent is a satellite waits for it). A missing parent throws the existing message; a cycle throws `satellite "<id>" is part of a parent cycle`.
    4. For each parent whose orbit `represents` `'earth-moon-barycenter'` or `'system-barycentre'`: parent = barycentre − Σ μᵢ·rᵢ over its satellites with a non-null `barycentre` and `tableId !== 'none'`. Then each satellite = parent + r (or the parent's position when `'none'`).
  - `bodyState` throws `use systemState for table bodies` for a table orbit.
  - `validityStatus`: a table body outside its range gives `'out-of-range'` (as satellites do).

- [x] **Step 1: Write the failing tests.**
  - Review Focus 2 (`system.test.ts`): a parent on `system-barycentre` with two ellipse-table moons (μ 4.7e-5 and 7.8e-5). `(1 − μ₁ − μ₂)·parent + μ₁·m₁ + μ₂·m₂` equals the parent's barycentre position (from `bodyState`) within 1e-6 km, and the parent moved by exactly `μ₁r₁ + μ₂r₂`. With moon 2 outside its table: moon 2 is `'none'` at the parent's position, and the parent moved by `μ₁r₁` only.
  - Earth and the Moon: the existing tests pass unchanged.
  - Review Focus 5: `systemState(bodies, new Map(), jd)` returns every body id, every position finite; the Moon is on `'mean-elements'`, an ellipse moon with `meanElements: null` is `'none'`.
  - Reuse: passing `out` returns that same Map; an id put in it beforehand that is not a body is gone afterwards.
  - Table body: inside its range the position equals `evaluateTable`; outside it is `[0, 0, 0]` and `'none'`. A table body `pluto` on `system-barycentre` with one satellite (μ 0.1085): body = barycentre − 0.1085·r (1e-6 km).
  - Carry-over row 150: the Moon fixture at its table's last instant gives `r` equal to the sum of each axis's coefficients of the last segment (Chebyshev at τ = 1), not only a finite value.
  - `state.test.ts`: `validityStatus` is `'out-of-range'` for a table body outside its range and `'high'` inside.
  - `schema.test.ts`: the Moon fixture without `kind` parses with `kind 'chebyshev'`; `meanElements: null` parses; a table orbit parses; `triaxialRadiiKm [13, 11.4, 9.1]` parses and `[13, -1, 9]` fails.
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/core` → FAIL.
- [x] **Step 3: Implement** the schema, `systemState`, `bodyState`, `validityStatus` and the null guards the typecheck asks for (UI readers skip the mean-elements lines when `meanElements` is null).
- [x] **Step 4: Run them to see them pass.** `npm test` → all pass; `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(core): table orbits, a general barycentre rule and no position outside a table`.

### Task 3: Orbit paths and loading both formats

**Files:**
- Create: `src/core/ephemeris/osculating.ts`, `osculating.test.ts`
- Modify: `src/core/ephemeris/system.ts` (+ test), `src/scene/SatelliteOrbitLine.tsx`, `src/state/loadCatalog.ts` (+ test), `src/scene/frameState.ts`, `src/scene/FrameDriver.tsx` if its call changes

**Interfaces:**
- Consumes: Task 1 (`ellipseAt`, `evaluateTable`, `tableRange`, `EphemerisTableSchema`); Task 2 (`TableOrbit`); `orbitPolylineKm`.
- Produces:
  - `stateToConic(rKm: Vec3, vKmS: Vec3, gmKm3S2: number): { conic: ConicElements; eccentricAnomalyRad: number }` for an ellipse (throws `not an ellipse (e = <e>)` for e ≥ 1).
  - `tableOrbitConic(orbit: TableOrbit, tables, bodyId, jdTdb): { conic; eccentricAnomalyRad } | null`: velocity by central difference of `evaluateTable` over ±0.25 d (one-sided within 0.25 d of an edge), GM from `osculatingGm`; null outside the range or with no table.
  - `satelliteOrbitPathKm` (signature unchanged): for an ellipse table at a covered date, `orbitPolylineKm(conic, E, points − 1)` from `ellipseAt` (first point = the moon); the Chebyshev path as today; `[]` when the satellite is `'none'`. `SatelliteOrbitLine` hides on an empty path.
  - `loadCatalog` loads the table of every satellite and table orbit **in parallel** (`Promise.all`), parses with `EphemerisTableSchema`, and checks: `bodyId` equals the body's id; `sourceId`; the range covers the orbit's; the format (`kind` for satellites; a table orbit's file must be Chebyshev with `centreId 'sun'`). Each failure throws `Could not load data/<file> (<why>).`
  - `FrameState.bodyUnknown: Set<string>`, filled by `updateBodies` with the ids whose `tableId` is `'none'` (read by the scene from M3.2). `updateBodies` reuses one module-level `Map` for `systemState`.

- [x] **Step 1: Write the failing tests.**
  - Paths: the ellipse path's first point equals `evaluateEllipseSegments` at the date (1e-6 km) and its last point equals its first (1e-6 km); a `'none'` satellite gives `[]`.
  - `stateToConic` on a constructed Ceres-like orbit (`a 4.14e8 km, e 0.0785, i 10.59°, Ω 80.3°, ω 73.6°`, GM 1.32712440041e11): every element within 1e-9 relative (angles 1e-9 rad), and `positionAtEccentricAnomaly(conic, E)` gives back `r` (1e-3 km). A retrograde input (i 157.3°) is recovered.
  - `tableOrbitConic` on a synthetic Chebyshev table fitted to that Kepler orbit (64-day segments, degree 12, built in the test with `fitTable` from `pipeline/lib/chebyshevFit.ts`, as `planetApprox.test.ts` already imports pipeline code): `a` within 1e-6 relative.
  - Loader (`loadCatalog.test.ts`, mocked fetch): a satellite with an ellipse table loads; the body `pluto` with a `system-barycentre` table orbit and a Sun-centred file with `bodyId 'pluto'` loads; the same with `bodyId 'pluto-barycentre'` fails naming the file and `bodyId`.
  - Review Focus 5: a 404 for one table → the message contains `data/solar-system/ephemeris/<file>`; a satellite whose orbit says `ellipse-segments` but whose file is Chebyshev → names the file and `kind`; a table orbit whose file has `centreId 'jupiter'` → names the file.
  - Parallel: with two table bodies, both fetches are pending before either resolves (the mock counts open requests; the peak is 2).
  - `updateBodies` with a body outside its table puts its id in `bodyUnknown`, and a later date inside removes it.
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/core/ephemeris src/state/loadCatalog.test.ts src/scene` → FAIL.
- [x] **Step 3: Implement** `osculating.ts`, the path branch and the line's empty case, the loader and the frame state.
- [x] **Step 4: Run them to see them pass.** `npm test`, `npm run typecheck` → clean. Then `npx playwright test e2e/app.spec.ts` → pass (the app still loads with the Moon's table).
- [x] **Step 5: Commit** `feat(app): orbit lines for both formats; load ellipse and Sun-centred tables in parallel`.

### Task 4: Resumable, polite Horizons access

**Files:**
- Modify: `pipeline/lib/fetchCached.ts` (+ `fetchCached.test.ts`), `pipeline/sources/horizons.ts` (+ `horizons.test.ts`)

**Interfaces:**
- Consumes: the existing `fetchCached`, `cacheMatches`, `REFERENCE_QUERY`, `moonChunkUrl`, `moonListUrl`.
- Produces:
  - `FetchOptions` gains:
    - `cacheFirst?: boolean`: when a cached copy exists and `cacheMatches` its URL, return it at once with no request.
    - `accept?: (text: string) => string | null`: a reason to reject the body, or null. A rejected answer is never written to the cache and counts as a failed attempt; a cached copy that `accept` rejects is fetched again.
    - `retry?: { delaysMs: readonly number[]; sleep?: (ms: number) => Promise<void> }`: attempts after the first. Retried: HTTP 429, 500, 502, 503, 504, a timeout or a network error. The wait is the `Retry-After` header in seconds (capped at 300 s) when present, else `delaysMs[k]`. After the last, it throws `HTTP <status> for <url> after <n> retries` (or the last error).
    - Defaults are unchanged for every existing caller (no cache-first, no accept, no retry).
  - `HORIZONS_RETRY_DELAYS_MS = [5000, 10000, 20000, 40000, 80000, 160000]`; `HORIZONS_GAP_MS = 400` (the pause between requests, applied by the caller only when a request went to the network).
  - `horizonsChunkUrl(q: { command: string; centre: string; startJdTdb: number; stopJdTdb: number; stepMinutes: number; vectors: 'position' | 'state' }): string` (`VEC_TABLE` `'1'` or `'2'`, the `REFERENCE_QUERY` frame and units, `CENTER` = `'500@<centre>'`, or `'500@10'` for `'sun'`); `horizonsListUrl(q: { command; centre; jdsTdb: readonly number[]; vectors })`. `moonChunkUrl` and `moonListUrl` keep their exact output.
  - `parseHorizonsStateTable(result: string): Array<{ jdTdb: number; positionKm: Vec3; velocityKmS: Vec3 }>` (CSV rows of `VEC_TABLE 2`).
  - `horizonsError(result: string): string | null`: the "No ephemeris for target …" line, or null.
  - `acceptHorizons(expectedRows: number): (text: string) => string | null`: rejects a JSON `error` field, a `horizonsError` line, or fewer rows between `$$SOE` and `$$EOE` than expected.

- [x] **Step 1: Write the failing tests.**
  - `fetchCached.test.ts` (mocked fetch that counts requests, temp `rawDir`, fake `sleep`), Review Focus 4:
    - Cache-first: a first run over three chunk URLs makes 3 requests; a second run makes 0. With the second chunk's cache file deleted, a third run makes exactly 1.
    - A cached file whose meta URL differs is fetched again (1 request) and replaced.
    - `accept` rejecting the first answer: nothing is cached, the second answer is cached, and 2 requests were made.
    - Retry: answers 429 (with `Retry-After: 2`), 503, then 200 → result is the 200 body; `sleep` was called with 2000 and 10000. Seven 503 answers with six delays → throws `HTTP 503 for … after 6 retries`.
    - Without the new options, behaviour is as before (the existing tests pass unchanged).
  - `horizons.test.ts`:
    - `parseHorizonsStateTable` reads three `VEC_TABLE 2` rows (copy the column layout of the existing vector fixture with three velocity columns).
    - `horizonsError` returns the line for a result containing `No ephemeris for target "Charon" prior to A.D. 1800-JAN-03 00:00:00.0000 TDB`, and null for a normal table. `acceptHorizons(3)` rejects a two-row table and a JSON `{ "error": "…" }`.
    - `horizonsChunkUrl({ command: '501', centre: '599', …, vectors: 'position' })` has `COMMAND='501'`, `CENTER='500@599'`, `VEC_TABLE='1'`; with `centre: 'sun'` it has `CENTER='500@10'`.
    - `moonChunkUrl(2378496.5, 2380322.5, 180)` equals the string it gave before this task (record it in the test first).
- [x] **Step 2: Run them to see them fail.** `npx vitest run pipeline/lib/fetchCached.test.ts pipeline/sources/horizons.test.ts` → FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npx vitest run pipeline` → all pass; `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(pipeline): cache-first, polite Horizons access for any body and centre`.

### Task 5: The ellipse fitter

**Files:**
- Create: `pipeline/lib/ellipseFit.ts`, `ellipseFit.test.ts`

**Interfaces:**
- Consumes: Task 1 (`ELLIPSE_FIELDS`, `EllipseSegmentsFile`, `evaluateEllipseSegments`).
- Produces:
  - `type EllipseParams = readonly number[]` (10, the layout order).
  - `osculatingStart(state: { positionKm: Vec3; velocityKmS: Vec3 }, gmKm3S2: number): EllipseParams` (rates 0, `lambdaRate` = mean motion in °/d, acceleration 0).
  - `propagateStart(p: EllipseParams, dtDays: number): EllipseParams` (angles moved by their rates; `lambdaRate` by the acceleration).
  - `fitEllipseSegment(samples: ReadonlyArray<{ t: number; positionKm: Vec3 }>, start: EllipseParams, opts?: { maxIterations?: number; free?: readonly boolean[] }): { params: EllipseParams; rmsKm: number; maxKm: number; iterations: number; converged: boolean }`. **Algorithm** (not determined by the tests): Levenberg–Marquardt on the 3·N position residuals over the `free` parameters (default all), numeric Jacobian by central differences (steps 1e-6 of a for `aKm`, 1e-8 for `e`, 1e-7° for angles, 1e-9 °/d for rates, 1e-12 °/d² for the acceleration), Marquardt scaling by `diag(JᵀJ)`, damping from 1e-3, ×10 on a rejected step and ÷3 on an accepted one, stop when the relative cost change is under 1e-12 (`converged: true`) or after `maxIterations` (100; `converged: false`). A negative `e` is folded (e → −e, ϖ → ϖ + 180°). Throws `need at least 6 samples` below 6.
  - `seedEllipse(fit: ReadonlyArray<{ jdTdb; positionKm }>, firstState, gmKm3S2, periodDays: number, middleJdTdb: number): EllipseParams`: a staged start for segment 0 (and a restart for a segment that fails). Stage 1 fits the samples within one period of the state's time with the node rate, the periapsis rate and the acceleration held at 0; stage 2 fits those within two periods with only the acceleration held; the result is propagated to `middleJdTdb`. This gives Mimas its node rate (about −1 °/d) and Titan its eccentricity before a 64-period segment is tried.
  - `fitEllipseTable(fit, opts: { startJdTdb; segmentDays; segmentCount; firstState; gmKm3S2; periodDays; failMaxKm }): { segments: number[][]; maxFitKm: number; failedSegment: number | null }`: segment 0 starts from `seedEllipse`; each later one from `propagateStart` of the one before, and on a non-converged fit or a `maxKm` over `failMaxKm` it is retried once from `seedEllipse` around its own first samples. A segment that still fails ends the trial with `failedSegment` set (the script records the trial as a miss with `maxKm: Infinity`; it does not throw). Rounds with the Global Constraints steps.

- [x] **Step 1: Write the failing tests** (`ellipseFit.test.ts`, synthetic data made with `evaluateEllipseSegments`).
  - Io-like (`a 421700, e 0.0041, i 2.2, Ω 337, Ω̇ −0.0136, ϖ 100, ϖ̇ 0.7394, λ 10, λ̇ 203.4889538, λ̈ 0`), 64 samples over 30 d, started from its own osculating state: `rmsKm < 1e-4`, each parameter within 1e-6 relative (angles 1e-7°).
  - Review Focus 3: circular Deimos-like (`a 23458, e 0, λ̇ 285.16`): `rmsKm < 1e-3`, no NaN. Retrograde Triton-like (`a 354759, i 157.3, λ̇ 61.2573`): `rmsKm < 1e-3`. Mimas-like (`a 185539, e 0.0196, i 1.57, Ω̇ −1.0, ϖ̇ 2.0, λ̇ 381.9945`) over 64 periods from `seedEllipse` (rates start at 0): converges, `rmsKm < 1e-3`. Titan-like (`a 1221870, e 0.0288, λ̇ 22.5770`) over 64 periods from `seedEllipse`: converges.
  - `λ̈ = 1e-9` on a Phobos-like orbit (`a 9376, λ̇ 1128.8445`) over 10 d is recovered within 1e-11.
  - `fitEllipseTable` over three segments of the Io-like orbit: positions at each inner boundary from the two neighbouring segments differ by under 1e-3 km; rounding adds at most 0.01 km. A trial on random-noise positions returns `failedSegment` not null and does not throw.
  - Five samples throw `need at least 6 samples`.
- [x] **Step 2: Run them to see them fail.** `npx vitest run pipeline/lib/ellipseFit.test.ts` → FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm run typecheck` → clean.
- [x] **Step 5: Commit** `feat(pipeline): a precessing-ellipse fitter with a staged start`.

### Task 6: The body list, `npm run ephemerides` and the pilot

**Files:**
- Create: `pipeline/sources/ephemerisBodies.ts`, `ephemerisBodies.test.ts`, `pipeline/lib/tableCheck.ts`, `tableCheck.test.ts`, `pipeline/scripts/fetchEphemerides.ts`
- Modify: `package.json` (`"ephemerides": "tsx pipeline/scripts/fetchEphemerides.ts"`)

**Interfaces:**
- Consumes: Tasks 1, 4 and 5; `fitTable` (`chebyshevFit.ts`); `parseGmKernel` (reads the cached `pipeline/raw/gm_de440.tpc`).
- Produces:
  - `EPHEMERIS_SPAN = { startJdTdb: 2378499.5, endJdTdb: 2470172.5 }`; `DENSE_WINDOW_STARTS = [2385000.5, 2433282.5, 2461317.5]`; `MIN_FIT_SAMPLES = { ellipse: 6 }` (Chebyshev: `degree + 1`).
  - `interface EphemerisBodySpec { id; command; centre: string /* NAIF id of the centre, or 'sun' */; centreId: string; kind: 'ellipse-segments' | 'chebyshev'; periodDays: number | null; meanAKm: number | null; targetKm: number; stepMinutes: number; trials: ReadonlyArray<{ segmentDays: number; degree?: number }>; ladder: ReadonlyArray<{ segmentDays: number; degree?: number; stepMinutes?: number }>; gm?: { centre: number; body: number } }`; `EPHEMERIS_BODIES: readonly EphemerisBodySpec[]`, the rows below. `periodDays` sets only the sampling and the trials; `meanAKm` (JPL mean-elements `a`) sets only the target; neither is shown.

    | id | command | centre | centreId | kind | periodDays | meanAKm | targetKm | stepMinutes | gm | ladder after the trials |
    |---|---|---|---|---|---|---|---|---|---|---|
    | phobos | 401 | 499 | mars | ellipse | 0.31891 | 9375 | 5.0 | 120 | 499, 401 | 4P |
    | deimos | 402 | 499 | mars | ellipse | 1.26244 | 23457 | 6.8 | 302 | 499, 402 | 4P, 2P |
    | io | 501 | 599 | jupiter | ellipse | 1.769138 | 421800 | 122.7 | 424 | 599, 501 | 4P, 2P |
    | europa | 502 | 599 | jupiter | ellipse | 3.551181 | 671100 | 195.2 | 852 | 599, 502 | 4P, 2P |
    | ganymede | 503 | 599 | jupiter | ellipse | 7.154553 | 1070400 | 311.4 | 1717 | 599, 503 | 4P, 2P, Chebyshev |
    | callisto | 504 | 599 | jupiter | ellipse | 16.689017 | 1882700 | 547.7 | 4005 | 599, 504 | 4P, 2P, Chebyshev |
    | mimas | 601 | 699 | saturn | ellipse | 0.942422 | 186000 | 54.1 | 226 | 699, 601 | 4P, 2P |
    | enceladus | 602 | 699 | saturn | ellipse | 1.370218 | 238400 | 69.3 | 328 | 699, 602 | 4P, 2P |
    | titan | 606 | 699 | saturn | ellipse | 15.945448 | 1221900 | 355.4 | 3826 | 699, 606 | 4P, 2P, Chebyshev |
    | iapetus | 608 | 699 | saturn | ellipse | 79.331002 | 3561700 | 1036.1 | 19039 | 699, 608 | 4P, 2P, Chebyshev |
    | triton | 801 | 899 | neptune | ellipse | 5.876854 | 354800 | 103.2 | 1410 | 899, 801 | 4P, 2P, Chebyshev |
    | charon | 901 | 999 | pluto | ellipse | 6.38723 | 19600 | 5.7 | 1532 | 999, 901 | 4P, 2P, Chebyshev |
    | pluto | 9 | sun | sun | chebyshev | — | — | 1 | 2880 | — | — |
    | ceres | 1; | sun | sun | chebyshev | — | — | 1 | 2880 | — | — |
    | vesta | 4; | sun | sun | chebyshev | — | — | 1 | 2880 | — | — |
    | eris | 136199; | sun | sun | chebyshev | — | — | 1 | 2880 | — | — |
    | makemake | 136472; | sun | sun | chebyshev | — | — | 1 | 2880 | — | — |
    | haumea | 136108; | sun | sun | chebyshev | — | — | 1 | 2880 | — | — |

    "Chebyshev" in the ladder is (0.5P, degree 10), (0.5P, 12), (1P, 10), (1P, 12) at `stepMinutes = floor(periodDays × 1440 / 64)`. The `pluto` table is the Pluto system barycentre (command `9`) and its file is `pluto.json` with `bodyId: 'pluto'`.
  - `moonStepMinutes(periodDays) = max(120, floor(periodDays × 1440 / 6))`; `moonTargetKm(meanAKm) = max(5, meanAKm × 2.908882e-4)`, rounded to 0.1 km; `moonTrials(periodDays)` = 8, 16, 32 and 64 periods; `SUN_TRIALS` = the four Chebyshev pairs.
  - `fetchEndJd(spec, trial): number` = `start + ceil((end − start) / L) × L`; a body's fetch end is the largest over its trials (ladder rungs are shorter and need no more).
  - `tableCheck.ts`:
    - `gridSamples(rows, startJdTdb, stepDays, count, label): Array<{ jdTdb; positionKm }>`: places each row by `round((jd − start) / step)`; throws `missing Horizons sample for <label> at JD <jd>` on a gap.
    - `fitSamplesPerSegment(fit, startJdTdb, segmentDays, segmentCount): number[]` (the script refuses a trial where any count is below the minimum, as a recorded miss).
    - `measureTable(table: EphemerisTable, samples): { sampleCount; maxDistanceErrorKm; maxAngularErrorArcsec; outside: number; worst: { jdTdb; positionKm; errorKm } | null }`: samples outside `tableRange` are not measured and are counted in `outside`; the angle is seen from the table's centre. No tolerance (carry-over row 153).
    - `chooseSetting(trials: Array<{ maxKm: number; bytes: number }>, targetKm): { index: number; met: boolean }` (`maxKm: Infinity` never meets).
    - `interface EphemerisCheck { retrievedAt; query; bodyId; kind; targetKm; met; rung: 'trials' | 'ladder-ellipse' | 'ladder-chebyshev'; chosen: { segmentDays; degree?: number }; heldOutSummary; denseSummary; heldOutWorst; denseWorst; trials: Array<{ segmentDays; degree?; maxKm; bytes; failedSegment?: number }>; heldOut: Array<{ jdTdb; positionKm }>; dense: Array<{ jdTdb; positionKm }> }`.
  - Script `fetchEphemerides.ts` with `--only=<id>[,<id>]` and `--offline`. Per body: fetch the fit and held-out rows to the body's fetch end in chunks of at most 20,000 rows (cache name `horizons-eph-<id>-<stepMinutes>m-<chunkStartJd>.txt`), the dense windows (`horizons-eph-<id>-dense-<jd>.txt`) and, for moons, the state at `startJdTdb` (`horizons-eph-<id>-state.txt`), all through `fetchCached` with `cacheFirst`, `acceptHorizons(expected rows)` and `retry: { delaysMs: HORIZONS_RETRY_DELAYS_MS }`, one request at a time with `HORIZONS_GAP_MS` after each network request. Then it fits each trial (`failMaxKm` = 10 × target), measures held-out and dense samples, and picks with `chooseSetting`. On a miss it runs the body's ladder; a miss over 3 × target, or a miss after the ladder, stops the run with the numbers for the user (last resort) and writes nothing for that body. It writes `public/data/solar-system/ephemeris/<id>.json` (no pretty print) and `pipeline/reference/ephemeris-checks/<id>.json` (held-out thinned evenly to at most 1,000, plus both worst samples). It prints one line per body: `<id>: <kind>, <n> segments of <L> d[, degree <d>], held-out max <x> km (<y>″) over <n>, dense max <x> km, target <t> km, <size> MB, met` (or `MISSED`, with the rung), then the total size.

- [x] **Step 1: Write the failing tests.**
  - `ephemerisBodies.test.ts`: 18 unique ids; each command and centre matches spec §3; each moon's `stepMinutes` equals `moonStepMinutes(periodDays)`; each moon's `targetKm` equals `moonTargetKm(meanAKm)` and the Global Constraints list; `moonTargetKm(421800)` is 122.7 and `moonTargetKm(9375)` is 5.0.
  - B1 and B2: for every body and every trial and ladder rung, `floor(L / (2 × step))` is at least the minimum fit samples (6, or `degree + 1`), and the body's fetch end is at least `fetchEndJd` of every trial. A rung that fails this is not in the list (Phobos has no 2P).
  - `tableCheck.test.ts`: Review Focus 4: `gridSamples` with one row missing throws `missing Horizons sample for io at JD …`. `fitSamplesPerSegment` on a grid that stops short of the last segment reports a low last count. `measureTable` on a fixture with two samples past the end measures the rest, reports `outside: 2`, and returns the worst sample. `chooseSetting([{ maxKm: 3, bytes: 900 }, { maxKm: 4, bytes: 500 }, { maxKm: 9, bytes: 100 }], 5)` is `{ index: 1, met: true }`; with target 1 it is `{ index: 0, met: false }`; `[{ maxKm: Infinity, bytes: 10 }]` with target 5 is `{ index: 0, met: false }`.
- [x] **Step 2: Run them to see them fail.** `npx vitest run pipeline/sources/ephemerisBodies.test.ts pipeline/lib/tableCheck.test.ts` → FAIL.
- [x] **Step 3: Implement** the list, `tableCheck.ts` and the script.
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm run typecheck` → clean.
- [x] **Step 5: The pilot, on hard cases.** `npm run ephemerides -- --only=titan` (about 35,000 rows; Titan is the eccentric case that failed the 2026-11-28 trial), then `-- --only=mimas` (about 584,000 rows in 30 chunks of 20,000 rows, about 10 minutes; fast node precession and the 20,000-row chunk limit). Expected: each line ends in `met`. Then stop the Mimas run part-way once (Ctrl+C in its own window, the only process this task started) and rerun it: the log shows only the missing chunks fetched. Keep the outputs and the cache; Task 7 reruns them from the cache. If a pilot misses, stop here and record it as a ruling before Task 7.
- [x] **Step 6: Commit** the code and the passing pilot output (Titan, commit `917cb31`). The accepted Mimas table and check file follow the fit-plane amendment in [[2026-12-08-session-m3-pilot]]. Original planned deliverable: the code and the two pilot outputs, `feat(pipeline): npm run ephemerides fits and measures the M3 tables`.

### Task 7: Fetch, fit and commit the eighteen tables

**Files:**
- Generated and committed: `public/data/solar-system/ephemeris/<id>.json` and `pipeline/reference/ephemeris-checks/<id>.json` for the eighteen ids
- Create: `pipeline/build/ephemerisData.test.ts`; modify `pipeline/sources/ephemerisBodies.ts` only to add an `ACCEPTED_MISSES` entry the user asked for

**Interfaces:**
- Consumes: Tasks 1, 5 and 6.
- Produces: the committed tables; `ACCEPTED_MISSES: Readonly<Record<string, { acceptedKm: number; decision: string }>>` (empty unless the user decides); the figures in this plan's Execution record and in [[0013-moon-and-dwarf-planet-positions]] (a "Measured" table, added in Task 10).

- [x] **Step 1: Write the data test** `ephemerisData.test.ts`. It requires all eighteen published pairs and checks their individual and shared budgets. For every id in `EPHEMERIS_BODIES`:
  - The file parses with `EphemerisTableSchema`; `bodyId` is the id, and `centreId` and `kind` match the row; the range starts at 2378499.5 and covers 2470172.5.
  - **The target comes from the body list, not the check file:** the held-out and dense summaries are within `targetKm` from `EPHEMERIS_BODIES` (or `ACCEPTED_MISSES[id].acceptedKm`); otherwise the test fails. The check file's own `targetKm` equals the list's.
  - `measureTable` over the committed held-out and dense samples is no worse than the summaries and reports `outside: 0`. The table is measured again at `heldOutWorst` and `denseWorst`: each error equals its summary maximum within 1e-6 km, so a changed table cannot hide behind the thinned subset.
  - Review Focus 1: for each ellipse table, the largest jump between neighbouring segments at their shared boundary is under twice `targetKm`.
  - The eighteen files total at most 8 MB.
- [x] **Step 2: Verify a missing pair fails.** With Phobos omitted from both directory listings, the required-body assertion failed on 17 of 18. `npx vitest run pipeline/build/ephemerisData.test.ts` → FAIL (files missing).
- [x] **Step 3: Run the pipeline.** `npm run ephemerides` (network; about 3.6 million rows, about 400 MB into `pipeline/raw/`, about an hour; resumable: a rerun after a failure fetches only the missing chunks). Expected: eighteen lines ending in `met` and a total under 8 MB. Then `npm run ephemerides -- --offline`: the same eighteen lines and byte-identical files (`git status` shows no change).
- [x] **Step 4: Misses and rulings.** A body that reached the last resort: stop the task and ask the user, with its numbers. If the user accepts the measured figure, add it to `ACCEPTED_MISSES` with their words; if they choose a shorter span, that is a spec change recorded in the spec's §18. Phobos over 1.5 MB is the expected ruling; any other file over 1.5 MB, or a Horizons span that differs from spec §16, is a ruling with its numbers.
- [x] **Step 5: Run the data test to see it pass.** Same command as Step 2 → PASS. Then `npm test` → all pass.
- [x] **Step 6: Commit** the 36 generated files and the test, `data(ephemeris): Horizons tables for the eighteen M3 bodies`.

### Task 8: The data build, `horizonsCheck` and the carry-over fixes

**Files:**
- Modify: `pipeline/lib/tableCheck.ts` (+ test), `pipeline/build/validate.ts` (+ test), `pipeline/run.ts`, `pipeline/build/buildSolarSystem.ts` (+ test), `pipeline/sources/jplSatElem.ts` (+ test), `pipeline/sources/naifGm.ts` (+ test), `pipeline/build/generatedData.test.ts` if it reads the Moon path

**Interfaces:**
- Consumes: Tasks 1, 2 and 6 (`EphemerisTableSchema`, `TableOrbit`, `measureTable`, `EphemerisCheck`).
- Produces:
  - `horizonsCheckFrom(check: EphemerisCheck, sourceId: string): HorizonsCheck`: `sampleCount` = held-out count + dense count; each maximum = the larger of the two summaries. M3.2 and M3.3 call it when they add each body's orbit (spec §5.6).
  - `validateOutput(output, ephemeris)` checks every satellite and table orbit: the file exists, parses with `EphemerisTableSchema`, its `bodyId` is the body's id, its format matches (`kind` for satellites; Chebyshev with `centreId 'sun'` for table orbits), its range equals the orbit's, its source resolves.
  - `run.ts` builds the ephemeris map from every orbit's `table.file` (no hard-coded `moon.json`; carry-over row 155). `MOON_TABLE_FILE = 'solar-system/ephemeris/moon.json'` is defined once in `buildSolarSystem.ts`.
  - The Moon's held-out check uses `measureTable` and filters by the table's range, with no 1 % tolerance (carry-over row 153).
  - `parseMoonMeanElements` throws `JPL satellite elements: the Moon row has an empty cell` for an empty numeric cell (carry-over row 155).
  - `systemMassRatio(gm: Map<number, number>, bodyNaifId: number, systemNaifId: number): number` (`GM_body / GM_system`; throws `GM kernel: BODY<id>_GM missing`), for M3.2 and M3.3.
- [x] **Step 1: Write the failing tests.**
  - `tableCheck.test.ts`: `horizonsCheckFrom` on a check with held-out `{ 30570, 0.9 km, 0.5″ }` and dense `{ 600, 1.2 km, 0.4″ }` gives `{ sampleCount: 31170, maxDistanceErrorKm: 1.2, maxAngularErrorArcsec: 0.5, sourceId }`, and the result parses with `HorizonsCheckSchema`.
  - `validate.test.ts`: a satellite whose orbit says `ellipse-segments` with a Chebyshev file → one error naming the body and `kind`; a table orbit whose file has `centreId 'jupiter'` → one error; the body `pluto` with a file of `bodyId 'pluto'` → no error, with `bodyId 'pluto-barycentre'` → one error; a range mismatch → one error; a valid fixture of each → none.
  - `jplSatElem.test.ts`: the fixture with the Moon's `node` cell emptied throws the message above.
  - `naifGm.test.ts`: on the fixture extended with `BODY901_GM` and `BODY9_GM`, `systemMassRatio(gm, 901, 9)` is 105.8799888601881 / 975.5 (1e-12); a missing id throws.
  - `buildSolarSystem.test.ts`: the Moon check throws when a held-out sample inside the table is off by more than the summary, and does not throw for samples past the table's end.
- [ ] **Step 2: Run them to see them fail.** `npx vitest run pipeline` → FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run them to see them pass.** `npx vitest run pipeline` → PASS. Then `npm run data:offline`: the same "Wrote …" line as the baseline, and `git diff --stat public/data` shows no change apart from `generatedAt` (revert that). `npm test`, `npm run typecheck` → clean.
- [x] **Step 5: Commit** `fix(pipeline): validate both table formats; horizonsCheck from the check files; no hard-coded Moon path or silent tolerance`.

### Task 9: Floating-origin and depth checks, and the perf check

**Files:**
- Create: `src/scene/precision.ts`, `precision.test.ts`, `src/scene/cameraRange.ts`
- Modify: `src/scene/SceneRoot.tsx` (use the constants)

**Interfaces:**
- Consumes: `orbitPolylineInto` (`conic.ts`); `MAX_DISTANCE_KM` (`orbitController.ts`).
- Produces:
  - `CAMERA_NEAR_KM = 0.001`, `CAMERA_FAR_KM = 1e13` in `cameraRange.ts`; `SceneRoot` uses them (no value change).
  - `cameraRelativeErrorKm(bodyKm: Vec3, cameraKm: Vec3): number`: the length of `Float32Array.from(body − camera)` minus the float64 difference (the same step `BodyMesh` takes; an arithmetic check, see the notes above).
  - `logDepthResolutionKm(distanceKm: number, farKm: number, depthBits: number): number` = `(1 + d) × ln 2 × log2(far + 1) / 2^bits` (three's logarithmic depth is `log2(1 + w) / log2(1 + far)`).
- [x] **Step 1: Write the failing tests** (`precision.test.ts`, spec §11).
  - A body at `[97.5 × AU_KM, 0, 0]` with the camera 1.2 × 1163 km from it along +y: `cameraRelativeErrorKm` < 1e-4 × 1163.
  - `orbitPolylineInto` for an Eris-like ellipse (`a 67.9 AU, e 0.44, i 44°`), started at the body's E, offset by a camera 1.2 radii from the body: the first vertex (in the `Float32Array`) is within 1e-4 × 1163 km of body − camera.
  - `logDepthResolutionKm(11883, CAMERA_FAR_KM, 24)` < 1 (Charon and Pluto from 10 Pluto radii); `logDepthResolutionKm(1.46e10, CAMERA_FAR_KM, 24)` is between 1e4 and 1e5 km (at that distance both are under a pixel, and readable-scale hiding applies).
  - `MAX_DISTANCE_KM ≥ 3 × 1.46e10` and `CAMERA_FAR_KM ≥ 10 × MAX_DISTANCE_KM`.
- [x] **Step 2: Run them to see them fail.** `npx vitest run src/scene/precision.test.ts` → FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run them to see them pass.** Same command → PASS; `npm test`, `npm run typecheck` → clean.
- [x] **Step 5: The app is unchanged.** `npx playwright test e2e/app.spec.ts e2e/golden.spec.ts e2e/interface.spec.ts --workers=3` → all pass; record the count and the time. Then `npm run perf` (real GPU, about 23 min): Auto settles at Medium in `earth`, the Explore views and `chapters`; Medium GPU in `earth` at most 14 ms (H1: 14.0 ms). Record the table in the Execution record; a number worse than at the end of M2c.3 is found and fixed in this task.
- [x] **Step 6: Commit** `test(scene): floating-origin and depth checks for the far bodies`.

### Task 10: Docs and the vault

**Files:**
- Modify: `README.md` (only if a URL or control changed: none expected), `docs/SETUP.md` (`npm run ephemerides`, its flags, the cache size and time, that a rerun resumes, the check files)
- Vault: `Architecture/core.md` (ellipse segments, table orbits, the barycentre rule, `'none'`, osculating lines), `Architecture/pipeline.md` (`npm run ephemerides`, cache-first and retry, the fitter, the check files, counts), `Architecture/state.md` and `Architecture/scene.md` (parallel load, `bodyUnknown`, the precision checks), [[JPL Horizons]] (the M3 queries and spans), [[NAIF GM DE440]] (the satellite and system GMs used), [[0013-moon-and-dwarf-planet-positions]] (a "Measured" table from Task 7; status accepted once the user reads it), [[Changelog]], [[Home]] (spec, plan, ADR, source note), [[Start here]] §6, [[Code quality and requirements]] ("Next" line: M3.1), [[2026-10-05-m2a1-carry-over]] (rows 150, 153, 155, 156 closed; new deferred minors), the spec's §18, and a session note `Sessions/<start date>-session-m3-0-foundations.md`

- [x] **Step 1: Write the notes** in plain, short sentences.
- [x] **Step 2: Check the vault links.** Every `[[...]]` added resolves to a note (grep each name in `Space_visualizer/`).
- [x] **Step 3: Final checks.** `npm test`, `npm run typecheck` → clean. Record the totals.
- [x] **Step 4: Commit** `docs(vault): M3.0 foundations`.

---

## Execution record

### December 7, 2026

Development began at Exhibit commit `3bcf1cd`. The foundations commits were then restacked on the verified Exhibit closeout `ad87707`. The main checkout is on `m3-0-foundations`. JPL Horizons returned start and end vectors for all eighteen targets. The Iapetus trials need coverage through JD 2474965.9979. No trial was dropped for lack of coverage. The offline baseline rebuilt 10 bodies, 223 sources and 10 details files. Its JSON matched the committed data after excluding generation timestamps. The M2c.3 branch supplies the baseline unit and typecheck results.

| Implemented | Verification |
|---|---|
| Ellipse table schema, evaluator and format dispatch (`e799055`) | 31 tests passed across the schema, both table formats and dispatch. Includes the shared boundary and the final instant. |
| Osculating elements from a state vector (`6eebb93`) | Eight cases passed, including circular and retrograde states. |
| Cache-first Horizons queries (`fb5667f`) | 30 focused tests passed. The existing lunar query URLs were preserved. |
| Body list, trial selection and error measurement (`1a92b74`) | Seven tests passed. All eighteen bodies have enough fitted samples per trial. |
| Ellipse fitter (`36b3b5d`) | Ten synthetic tests passed, including the restart path. |

Task 2 system composition, Task 3 integration and the live Task 6 pilot are in progress. The synthetic fits supply no measured accuracy claim for the eighteen real bodies.

### December 8, 2026

Task 2 (`d641809`) composes multiple satellite mass shares. Task 3 (`d964249`) loads both table formats in parallel, reports unknown positions in the frame state and samples satellite orbit lines. The integration run passed 1,923 tests across 184 files and typecheck. All nine app browser tests passed in 59.4 seconds.

The Task 8 validation fixes are in `7680d08` and `45b8d06`. The offline build again wrote 10 bodies, 223 sources and 10 details files. Baseline JSON matched after excluding generation timestamps. M2c.3’s final baseline had 1,847 unit tests, clean typecheck and a successful production build.

| Pilot | Target (km) | Held-out maximum (km) | Dense maximum (km) | Result |
|---|---:|---:|---:|---|
| Titan | 355.4 | 260.872234 (17,284 samples) | 153.325843 (603 samples) | All four trials passed. Selected 90 × 1,020.5087 days, 12,129 bytes. Offline replay reproduced both files. |
| Mimas | 54.1 | 343.684940 (292,075 samples) | 284.225122 (627 samples) | Stopped. The eight-period trial exceeded the 162.3 km decision threshold. Longer trials failed at segment 8, 0 and 0. |

Mimas resumed from its first 20,000 cached rows, then fetched the remaining 29 grid chunks. Independent recomputation confirmed the recorded maximum at JD 2389816.293055556. The pilot paused here for the user's decision. [[2026-12-08-session-m3-pilot]]

The shorter Mimas trials ran offline after the request to continue. They used the same cached grid, the same 627 independent dense positions and the same serialized-table error metric. No acceptance limit changed.

| Segment length | Held-out maximum (km) | Dense maximum (km) | Segments | File size (bytes) |
|---|---:|---:|---:|---:|
| 4 periods (3.7697 days) | 173.306976 across 292,063 positions | 118.635788 | 24,319 | 3,363,919 |
| 2 periods (1.8848 days) | 90.754278 across 292,061 positions | 78.428591 | 48,639 | 6,695,402 |

Both exceed the fixed 54.1 km target and the 1,500,000-byte per-file budget. The subset of the two-period table examined around 2000–2051 covers whole fitted segments, takes 1,364,404 bytes and still contains the 90.754278 km worst sample. It requires a revised accuracy target and fresh dense checks if selected. A short run of segments covering December 8, 2026, extends from November 7, 2026, to February 20, 2027. Its held-out maximum is 53.624285 km, but it contains none of the dense validation windows. At that point the Mimas table was held for a decision. The aggregate budget for the eighteen tables is still 8 MB.

The final integration run on `m3-0-foundations` passed the production build (including typecheck), all 1,929 unit tests and all 18 app and staging browser cases.

The user chose a revised Mimas model with the original accuracy, span and size limits. A fixed mean-plane fit passed the 54.1 km target across the full requested span. The selected file is 418,871 bytes. The maximum errors were 38.8942 km on held-out samples and 19.4551 km in dense windows. Both pilot bodies now have tables and check files. [[2026-12-08-session-m3-pilot]]

Task 7 started with Phobos. Its only candidate within 5 km measured 4.667469 km on held-out samples and 1.738204 km on dense samples. The largest boundary jump was 7.541152 km. It needs 2,438,099 bytes, exceeding the 1,500,000-byte file limit. The pipeline kept the cache and stopped before publication. Deimos is the next body in the sweep after the Phobos ruling. [[2026-12-08-session-m3-pilot#Open Phobos decision|Open Phobos decision]]

Claude recommends deferring the ruling. Phobos would stay unpublished with its cache kept, and the sweep would continue with Deimos. The size decision would then use the measured sizes of all eighteen tables. Deimos's 6.8 km target may put it over 1.5 MB too, so one ruling could cover both Mars moons. This is a recommendation only. The user has not yet ruled. [[2026-12-08-session-m3-pilot#Claude's recommendation (not a ruling)|Recommendation]]

The user proceeded with the deferred Phobos decision. Deimos exhausted its six accuracy trials. The best reached 7.710911 km against 6.8 km and used 1,229,761 bytes. The completed sweep produced fourteen passing tables totaling 3,093,303 bytes. Phobos, Deimos, Europa and Ganymede remain unpublished. The plan’s open question and measurements for all eighteen are in the session note. [[2026-12-08-session-m3-sweep]]

### December 9, 2026

The fixed mean-plane experiment improved the closest Deimos result to 7.082930 km against 6.8 km. Europa and Ganymede also remained above their targets. Task 7 still has fourteen passing bodies and four open cases. [[2026-12-09-session-m3-mean-plane]]

### December 10, 2026

Task 9 passed its named camera and performance checks in `81d979f`. Earth Medium measured 11.36 ms GPU (median of three runs). Auto settled at Medium in all six required views. The final browser suite passed 81 checks in 22.5 minutes, and all 1,958 unit tests passed. The separate Sun close-up also ended at Low on the M2 control and remains open in the wider GPU suite. [[2026-12-10-session-m3-validation]]

Task 7 measured all eighteen candidates within the shared budget. The three full-span harmonic candidates meet their original accuracy and continuity limits. Their adoption and the Phobos-only file-size exception await a ruling. [[2026-12-10-session-m3-validation#Full-span result and publication decision|Full-span measurements and publication decision]]

### December 10, 2026 — publication

Deimos, Europa and Ganymede now use the measured orbital harmonics. Phobos uses its full-span ellipse table. All eighteen meet the original distance targets and total 7,560,495 bytes. The full offline replay reproduced all 36 files byte for byte. The final checks passed 1,965 unit tests, typecheck, the build and nine app browser tests. The published values below come from the check files. [[0013-moon-and-dwarf-planet-positions#Published measurements|Published measurements]]

| Body | Model | Segment (days) | Held-out max (km) | Dense max (km) | Target (km) | Bytes |
|---|---|---:|---:|---:|---:|---:|
| Callisto | ellipse-segments | 1068.0971 | 500.346124 | 448.777254 | 547.7 | 11,552 |
| Ceres | chebyshev | 128 | 0.196798 | 0.193823 | 1 | 241,293 |
| Charon | ellipse-segments | 408.7827 | 0.033976 | 0.022310 | 5.7 | 28,374 |
| Deimos | orbital-harmonics | 40.3981 | 6.271383 | 6.272418 | 6.8 | 700,822 |
| Enceladus | ellipse-segments | 87.694 | 33.111166 | 24.477222 | 69.3 | 143,583 |
| Eris | chebyshev | 128 | 0.196452 | 0.193132 | 1 | 220,450 |
| Europa | orbital-harmonics | 56.8189 | 99.000456 | 99.125352 | 195.2 | 1,048,456 |
| Ganymede | orbital-harmonics | 228.9457 | 289.112191 | 300.042077 | 311.4 | 279,815 |
| Haumea | chebyshev | 128 | 0.196853 | 0.193222 | 1 | 222,829 |
| Iapetus | chebyshev | 39.6655 | 415.271453 | 369.745631 | 1036.1 | 736,600 |
| Io | ellipse-segments | 113.2248 | 70.014594 | 37.052285 | 122.7 | 110,406 |
| Makemake | chebyshev | 128 | 0.196182 | 0.192987 | 1 | 222,562 |
| Mimas | ellipse-segments | 30.1575 | 38.894158 | 19.455065 | 54.1 | 418,871 |
| Phobos | ellipse-segments | 5.1026 | 4.667469 | 1.738204 | 5 | 2,438,099 |
| Pluto | chebyshev | 128 | 0.196496 | 0.192860 | 1 | 222,323 |
| Titan | ellipse-segments | 1020.5087 | 260.872234 | 153.325843 | 355.4 | 12,129 |
| Triton | ellipse-segments | 47.0148 | 80.349737 | 36.277483 | 103.2 | 258,780 |
| Vesta | chebyshev | 128 | 0.196965 | 0.193205 | 1 | 243,551 |

[[2026-12-10-session-m3-0-foundations]]
