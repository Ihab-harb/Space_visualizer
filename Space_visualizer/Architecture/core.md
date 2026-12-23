---
title: core
tags: [architecture]
---

# core (`src/core`)

Back to [[Home]] · [[Overview]]

Pure TypeScript. **No React, Three.js or Zustand imports**; the only library allowed is `zod`, for schemas.

| Folder | What it does | Key exports |
|---|---|---|
| `math/` | Vectors (`Vec3`), row-major 3×3 matrices (`Mat3`, passive `rotX`/`rotZ`), angle helpers | `add`, `sub`, `angleBetween`, `slerpDirection`, `mul`, `transpose`, `DEG`, `ARCSEC` |
| `time/` | Calendar ↔ JD (mixed Julian/Gregorian, Meeus), leap seconds, ΔT, UTC ↔ TDB, date formatting and parsing | `calendarToJd`, `jdToCalendar`, `utcToTdb`, `tdbToUtc`, `formatUtc`, `parseDateInput` |
| `ephemeris/` | Kepler solver, conic geometry, JPL approximate planet positions, body-state dispatch, validity status; M2b.2 adds Chebyshev tables, `systemState` and Moon phase (see below) | `solveKeplerElliptic`, `planetApproxState`, `selectTable`, `elementsAt`, `bodyState`, `validityStatus`, `hasPosition`, `evaluateChebyshev`, `systemState`, `moonPhase` |
| `frames/` | IAU rotation models → body orientation; ecliptic ↔ equatorial; a latitude and longitude to the body-fixed point (M2b.4a) | `orientationAngles`, `bodyFixedToEcliptic`, `poleEcliptic`, `surfaceDirection`, `surfacePoint` |
| `fields/` | Body-fixed dipole axis, illustrative field lines, auroral ovals and magnetopause geometry (M2b.4b) | `magneticAxis`, `fieldLine`, `auroralOval`, `magnetopauseRadius`, `insideMagnetopause`, `drawnShells` |
| `catalog/` | Data schemas, fact definitions, source-reference checks, the `Catalog` object | `BodySchema`, `FACT_KEYS`, `FACT_DEFS`, `findUnresolvedSources`, `createCatalog` |
| `regions/` | Region opacity by camera distance, nested region origins | `regionOpacity`, `regionVisibility` |
| `details/` | The cited per-body details model (M2b.1): interior layers, atmosphere, magnetic field, missions, discovery, named features; landmarks, type meanings and feature ids (M2b.4a). `checkDetails` returns every violated rule | `BodyDetailsSchema`, `InteriorLayerSchema`, `MagnetosphereSchema`, `MissionSchema`, `FeaturesSchema`, `LandmarkSchema`, `FeatureTypeMeaningSchema`, `checkDetails`, `featureId`, `foldText` |
| `units.ts` | Exact constants: AU, c, J2000, J2000 obliquity | `AU_KM`, `J2000_JD` |

Accuracy is tested against committed JPL Horizons vectors (see [[JPL Horizons]], [[0004-measured-accuracy]]).

## The Moon (M2b.2)
Built in [[2026-10-29-m2b2-moon]] from spec [[2026-10-29-m2b2-moon-design]]. Decision: [[0008-moon-chebyshev-table]].
- **`chebyshev.ts`:** `evaluateChebyshev(file, jd)` (Clenshaw, position only) and `chebyshevRange(file)`. The file shape is `ChebyshevFileSchema` in `catalog/schema.ts`: equal-length segments, one coefficient set per axis, geocentric ecliptic J2000 kilometres, TDB.
- **Outside the table** the Moon has no position (since 2026-12-19). The mean elements fallback is gone. [[0008-moon-chebyshev-table#Amended 2026-12-19: no fallback]]
- **`system.ts`:** `systemState(bodies, tables, jd)` returns every body's heliocentric state. A planet with a satellite is not drawn at the barycentre. With `mu = m_moon / (m_earth + m_moon)`, the planet sits at the barycentre minus `mu` times the geocentric offset, and the satellite at the planet plus the offset. Past a table edge the satellite has no position and the planet is drawn at the barycentre.
- **`phase.ts`:** `moonPhase(sunKm, earthKm, moonKm)` gives the illuminated fraction, the waxing flag and the phase name (used by the Phase chip and to find the golden-view dates).
- **Satellite orbit:** the catalogue `orbit` is a union. A satellite orbit carries the table file and its range, `mu`, and the `table.horizonsCheck` figures. Earth gains a `centreCheck` (its position against the Horizons Earth centre).

## Explore interior (M2b.3)
Built in [[2026-10-30-m2b3-explore-interior]] from spec [[2026-10-30-m2b3-explore-interior-design]]. Decision: [[0009-peer-reviewed-papers-for-estimates]].
- **Details schema (`details/schema.ts`):** `InteriorLayerSchema` is a union. A cited layer has both radius bounds, `sizeKind` `cited` or `estimate` (absent means cited) and an optional `estimate` flag. An illustrative layer has `sizeKind: 'illustrative'` and optional bounds (both or none). `estimate: true` means a value of the layer (size, state or composition) comes from a peer-reviewed paper. A layer sized as an estimate must have `estimate: true`.
- **`resolveLayerRanges(layers, radiusKm)` (`details/checks.ts`):** the one way to read a layer's bounds. Consumers must not read the bounds directly, because an illustrative layer has none. A run of bound-less layers shares the room evenly between the inner edge of the cited layer above (the surface if none) and the outer edge of the cited layer below (the centre if none). `checkDetails` keeps every older rule over the resolved ranges and adds: an illustrative layer must have room between its neighbours, and a layer has both bounds or none. An interior made only of illustrative layers is allowed.
- **`interior/geometry.ts`:** pure geometry for the cutaway. `drawnLayers(layers, bodyRadiusKm)` returns shells outside in as fractions of the radius (`outer`, `inner`, soft band widths where a bound is a range, `thickened`, `sizeKind`, `state`). A range is drawn at its midpoint with a soft band. The layers tile the radius: a shared boundary is drawn where the layer above ends, so a small gap the sources leave (within the check tolerance; Mars core top 1,800 km against the mantle's 1,829.5 km) does not show as a seam. A layer thinner than 1.2 % of the radius is thickened by moving its inner bound inward (never past the layers below) and flagged. `explodeOffsets(layers, progress)` gives each layer's lift along the explode axis. `sectionVisible(view, progress)` says whether a cut is on and how far the layers are exploded.
- **Gradual boundaries (review fix wave):** a layer may carry `gradual: { sourceId }`: its outer boundary has no sharp edge (Jupiter's dilute core, Saturn's diffuse core), cited to the sentence that says so. `drawnLayers` gives such a layer `gradual: true` and a soft band of `GRADUAL_BAND` 0.12 R (illustrative width, never wider than either layer it joins; a wider cited range keeps its own band) on both sides of the boundary. `checkDetails` rejects `gradual` on the outermost layer (its outer edge is the surface).
- **Layer count and radius:** `MAX_INTERIOR_LAYERS` 8 is the most the cutaway's shaders hold; `checkDetails` fails a file with more. `interior.radiusKm` (`{ value, sourceId }`) records the cited mean radius the build converted depth and percent bounds with; `checkDetails` checks it equals the build's radius. The depth ruler uses it.
- **Explode spacing (tuned in Task 8, M2b.3):** each cap lifts clear of the dome below it: `EXPLODE_REVEAL` 0.8 of that dome's height shows, plus `EXPLODE_MARGIN` 0.08 R. The innermost sphere stays put. The outermost shell lifts at most `EXPLODE_MAX` 1.8 R in total; past that the spacing shrinks evenly. Earth's offsets are 1.66, 0.79, 0.27 and 0 R. The first rule was a flat 0.3 R step capped at 0.8 R.

## Feature pins (M2b.4a)
Built in [[2026-11-15-m2b4a-feature-pins]] (Tasks 1 to 3) from spec [[2026-11-15-m2b4a-feature-pins-design]] (§6).
- **`details/featureId.ts`:** `foldText(s)` (NFD, combining marks removed, lower case, trimmed: the form names are compared and searched in) and `featureId(name)` (`foldText`, then runs of other characters to `-`, trimmed: "Olympus Mons" is `olympus-mons`, "Chang'e Planitia" is `chang-e-planitia`). Ids are stable, URL-safe and used by `feature=` and the selection.
- **`frames/surfacePoint.ts`:** `surfaceDirection(latDeg, lonDegE)` is the unit body-fixed direction `(cos lat · cos lon, cos lat · sin lon, sin lat)`, the same frame as the rotated unit `SphereGeometry` and `uvForLonLat` (longitude 0 at the map's centre column, east to the right). `surfacePoint(latDeg, lonDegE, flattening)` scales z by the polar over equatorial radius, so a pin sits on the drawn, flattened shape. A test checks it against the mesh's own vertices.
- **Schema (`details/schema.ts`; `schemaVersion` stays 1):**
  - `FeatureItem.id` (regex `^[a-z0-9-]+$`).
  - `landmarks: Landmark[]` (required; empty when a body has none), in rank order: `id`, `name`, `type`, `latDeg`, `lonDegE`, `diameterKm` (nullable), `origin`, `approvedYear`, `position` (`kind`: `gazetteer`, `names-database` or `quoted`; `sourceId`; `text`, the position as the source wrote it, null for the Gazetteer), `sizeSourceId` and `quote` (`text`, `sourceId`). Earth carries landmarks while `features` stays null, so a full Earth list can be added later without touching the landmarks.
  - `featureTypes: Record<type, { meaning, sourceId }>` (required; empty when none): the plain meaning of each Latin type the body's features and landmarks use.
- **Checks (`checkDetails`):** duplicate feature ids and duplicate landmark ids fail; a landmark's latitude is in [-90, 90] and longitude in [0, 360); a Gazetteer landmark that is also in the body's 200 must equal its features row.

## Magnetic field geometry (M2b.4b)

- `dipole.ts` uses the same body-fixed frame as `surfaceDirection`, with +z at the rotation pole and east-positive longitude. A cited dipole pole (Earth's) is used for any body that has one. Other bodies use the cited tilt and convert its longitude with a per-body convention table. All distances use equatorial body radii.
- `magneticAxis` returns `null` for a field that is not a dipole. It also returns `null` for a tilt whose direction is not stated, or whose longitude convention is not in the table. Nothing is drawn rather than a guessed direction. A tilt of 0 or no tilt gives the spin axis.
- A centred dipole line follows `r = L cos²(latitude)` between its southern and northern feet. A shell of L ≤ 1 gives no points. Auroral ovals follow a constant magnetic latitude.
- Both take an optional `flattening` (polar over equatorial radius, as `surfacePoint` uses). With it, the line's feet and the ovals sit on the flattened surface, not on the unit sphere. On Saturn the unit sphere would put a 75° oval about 0.08 radii above the cloud tops. The feet are found by a poleward scan and a bisection.
- `magnetopause.ts` gives the radius at an angle from the Sun and tests whether a point lies inside. The illustrative boundary flares from the nose and opens into the tail. The shape is symmetric about the Sun line, and the radius is Infinity from pi on. `magnetopauseAngleAt(nose, radius)` is the inverse: a mesh stops its tail at a set length with it instead of sampling up to pi. Shell selection keeps the three innermost lines available even when the nose distance is missing or small.
- **Tilt conventions (Task 2):** `TILT_CONVENTION` gives, per body, the sense of the sheet's tilt longitude (`east` or `west`) and which end of the axis it names (`north` or `south`, the end in the IAU northern or southern hemisphere). Jupiter `{ west, north }`, Neptune `{ east, north }`, Uranus `{ east, south }`. A `south` entry is turned to the opposite direction, so the axis always points into the IAU northern hemisphere. Sources in the plan's research log and [[Magnetosphere and aurora sentences (curated)]].
- **Schema (`details/schema.ts`; `schemaVersion` stays 1):** `BodyDetails.fields` (required) holds `magnetopause` (`from`, `to`, `unit` radii or km, `noseRadii`, `sourceId`), `aurora` (`text`, `sourceId`), `auroraLatitude` (`from`, `to`, `sourceId`) and `note` (`text`, `sourceId`). Each part is null where no official sentence states it.
- **Checks (`checkDetails`):** an auroral latitude is in (0, 90] and `to` is not below `from`; `noseRadii` is above 1; a latitude needs an aurora sentence.
Built in [[2026-11-19-m2b4b-fields-and-aurora]] (Tasks 1 and 2) from spec [[2026-11-19-m2b4b-fields-and-aurora-design]].

## Exhibit geometry

`src/core/exhibit/` defines the shared level-5 icosphere, point-to-face lookup and strict model and index schemas. The builder and the app use the same order for the 10,242 vertices and 20,480 faces. Heights use little-endian signed 16-bit integers, and each face uses one unsigned palette index. The geometry checksum is `0xbd8c4f05`. [[2026-11-28-m2c-exhibit-design]]

### M3 ellipse reference planes

The optional `fitPole` on an ellipse table gives its fitted plane’s normal in ecliptic J2000. Mimas stores one pole for all segments. The evaluator rotates its local position into the ecliptic. The satellite orbit line uses the same rotation for its normal and periapsis direction. An ellipse table without `fitPole`, including Titan’s, already uses ecliptic coordinates. [[0013-moon-and-dwarf-planet-positions]]

## M3 position tables

The catalogue validates the table's body, centre, model and source. The runtime evaluates precessing ellipses, Cartesian Chebyshev coefficients and Cartesian orbital harmonics in ecliptic J2000 kilometres. The harmonic basis has constant, once-per-orbit and twice-per-orbit terms with quadratic Legendre envelopes. Each additional frequency adds a sine and cosine. Coefficients are stored as x, y, z triples. At a shared harmonic or ellipse boundary the later segment supplies the position. The last instant is included.

The system subtracts the combined satellite mass-weighted offsets once per parent that represents a barycentre, then composes the satellite positions. Outside a table the runtime uses the declared fallback if available or returns the model identifier `none`. Ellipse tables draw the fitted orbit. Other moon tables sample a period. Sun-centred tables use an osculating orbit line. [[0013-moon-and-dwarf-planet-positions#Published measurements|Published measurements]]

### Major moons in the scene

The catalogue uses all twelve M3 satellite tables alongside Earth’s Moon. Deimos, Europa and Ganymede use harmonics. Iapetus uses Chebyshev segments. The other eight, including Charon, use ellipse segments. Each table supplies its own endpoints. Only Earth’s Moon has a mean-element fallback.

For Mars, Jupiter, Saturn, Neptune and Pluto, `systemState` starts from the system barycentre. For each modelled moon it subtracts the moon’s parent-relative position times its share of the system GM. It then adds the relative positions to the corrected planet centre. This leaves the effect of unmodelled moons in the residual. See [[NAIF GM DE440]] and [[JPL Horizons]] for the reference checks.

### Sun-centred tables

The six M3 Chebyshev tables give the positions of the Pluto system barycentre, Ceres, Vesta, Eris, Makemake and Haumea. `solarOrbitAt` derives the instantaneous ellipse for the line and Top-down Fit. The globe follows the fitted position with the system correction where applicable. Charon needs both its own position and Pluto’s. [[0013-moon-and-dwarf-planet-positions]]

### M4.1 corrected ellipses

`evaluateChebyshev` adds `smallBodyPosition` only when the table includes an SBDB basis. The same function computes the reference ellipse during fitting and at runtime. `tableReferenceError` checks the basis against the catalogue epoch, source and solution. The ordinary table range still applies. `solarOrbitAt` uses the corrected positions for its date-specific path. [[0014-small-body-orbit-corrections]]

`filterSmallBodies` returns a catalogue with a matching body list, ID map and search index. The ephemerides and sources stay loaded. Vesta remains a single M3 entry in the main belt. Exact numbered designations take priority over partial matches in longer numbers.

### Catalogue filters

`bodyFilters.ts` combines checked categories with the M4.1 group, direct parent and inclusive ranges. It reads shape radius and published period from the body. `buildSearchIndex` adds a discovery year only for a structured date. A distance constraint computes the full system at the simulation JD and tests each heliocentric vector in AU. `NO_MODEL` has no distance. A real zero remains valid. The unfiltered path returns the original catalogue. [[2026-12-16-m4-2-filters]]

## Populations (M5)

`populations/schema.ts` defines the groups and the index file. `populations/orbit.ts` reads six floats per ellipse (semi-major axis, perihelion distance, mean anomaly and three angles) and solves Kepler's equation with Mikkola's starting value and three steps. `groupAt` and `recordAt` in the schema pick a comet's ellipse nearest the date. `populations/pick.ts` projects the objects, finds the nearest to a click, tests what hides it and builds its orbit line. `populations/details.ts` reads and searches the names file. The vertex shader mirrors this code, so the tests of the code cover the picture. [[2026-12-19-m5-1-populations]] · [[2026-12-20-m5-2-comets-and-picking]]

## Spacecraft (M6)

`spacecraft/path.ts` reads a path file: a date and position in 64 bits and a velocity in 32 bits per point. `arcState` joins two points with a cubic curve. `centreWeights` says how much each centre counts at a date, and `trajectoryPositionKm` adds the parts to the Sun or to the planet as drawn. `nearCentre` names the planet when only its part counts. `systemState` places a spacecraft last, after the planets.

`spacecraft/flightLine.ts` turns a path into straight pieces for drawing: the whole journey round the Sun, or the part round one planet with the angle travelled, which picks out one turn either side of now. `spacecraft/view.ts` chooses where the camera stands for a moment. [[0016-spacecraft-paths-from-the-planet]]

**Close-ups (M6.2).** `spacecraft/facing.ts` turns a model so that its +Z points at Earth or the Sun, with +Y towards ecliptic north. `closeView` in `view.ts` picks the side to look from: lit by the Sun, with the front in sight, and a nearby planet behind the spacecraft in the free part of the screen.
