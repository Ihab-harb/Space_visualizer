---
title: M2c Exhibit mode — Design Spec
date: 2026-11-28
status: written on the builder's judgement (the user, 2026-11-28: the next ten steps "should have a plan of implementation ready"); for the user to read
tags: [spec, m2c, exhibit, pipeline, render]
---

# M2c Exhibit mode — Design Spec

Back to [[Home]] · Program: [[2026-11-27-next-ten-steps]] (Steps 3, 4 and 5) · Plans: [[2026-11-28-m2c1-stylized-data]], [[2026-11-28-m2c2-exhibit-style]], [[2026-11-28-m2c3-exhibit-staging]] · M2 spec §2, §9: [[2026-10-04-m2-cinematic-and-rich-bodies-design]] · Decisions: [[0011-exhibit-stylized-models]], [[0012-exhibit-staging-showroom]] · Handbook: [[Rules]], [[Code quality and requirements]]

## 1. Intent
M2 spec §1 decided two switchable styles: **Realistic** (official maps) and **Exhibit** (stylized, sael-like). Realistic is done. Exhibit is the last part of M2. When it is done, M2 is complete.

Exhibit has three sections, one branch each:
- **M2c.1 (Step 3), stylized data:** a pipeline step builds a faceted model and a palette of 8 colours for each body from official elevation and colour data.
- **M2c.2 (Step 4), the Exhibit style:** the disabled Exhibit button comes alive. Every body switches to its stylized look, labelled **stylized**, in the normal scene and in Explore.
- **M2c.3 (Step 5), Exhibit staging:** Explore becomes a showroom in Exhibit: **Lab** (the body on a stand with dials), **Exploded** (the M2b.3 cutaways on the stand) and **Studio** (a hero view), with studio light, shadow maps, glass and strong depth of field.

**How this spec was made:** the user asked for plans for the next ten steps to be ready before they are built. Every choice here is the builder's call, marked *(my call)*, and §12 lists them. Steps 1 and 2 (H1, H2) come first; H2 may change some code named here, so each plan has a Refresh check.

**Two layers, one promise** ([[0012-exhibit-staging-showroom]]):
- The **Exhibit style** changes how bodies look, not where they are. Outside Explore the scene stays time-accurate: the same positions, orientations, sunlight and eclipses.
- **Exhibit staging** is a single-body showroom inside Explore. The body keeps its true orientation for the date, so pins sit on their places, but it is lit by studio lights, and the sky and the other bodies are hidden.

## 2. Goals, non-goals, anti-goals
**Goals**
- Each of the ten bodies has a stylized model file built from official data, with its provenance, under the size budget (§4.6), and the same inputs always give the same bytes.
- `style=realistic|exhibit` in the URL, a Style control in the panel and key **S**. Old links open in Realistic.
- In Exhibit every body is faceted and palette-coloured, a **Stylized** tag shows, and the facts drawer explains how the model was built, with citations.
- Explore (Surface, Interior, Fields), pins, chapters and the Tour keep working in Exhibit.
- Exhibit staging: Lab, Exploded and Studio, with a stand with two dials, studio light with shadow maps, a glass globe (Fresnel, and refraction at High) and strong depth of field (High).
- Every cited value stays where it is and keeps its citation. The perf budget of §7 holds.

**Non-goals**
- New facts or cited values. The models add no number to the app other than the relief factor, which is our choice and says so.
- A finer mesh, terrain that can be read, or heights shown as data.
- Stylized rings. The rings keep their Realistic shell, built from the NSSDCA ring tables *(my call)*.
- A staged view of the whole system (option A of [[0012-exhibit-staging-showroom]]).
- Interactive dials. They show the date and the relief factor; they are not controls *(my call)*.

**Anti-goals (a failure even if it works)**
- A value read from a stylized model, or a stylized look without the **Stylized** tag.
- A model whose source the drawer cannot cite.
- A file that changes when the build is run again on the same cache.
- Exhibit at Medium pushing Auto below Medium in the Lab view on the dev machine, unless §7.3 records why and what Medium does instead.
- An old link (`?target=`, `explore=`, `view=`, `chapter=`, `jd=`, `quality=`, `fx=`) that opens differently than before.

## 3. Approaches
- **A. Pipeline-built models, a stylized shader, and staging inside Explore (chosen).** A shared icosphere, heights per vertex and a palette index per face, built once from the cached rasters ([[0011-exhibit-stylized-models]]). The app draws them with a flat-shaded shader, and stages them in Explore ([[0012-exhibit-staging-showroom]]).
- B. Stylize at run time: posterize the Realistic textures in the shader and fake facets. No new data, but the relief would come from normal maps, not heights, and nothing could be cited or tested for determinism.
- C. Full glTF meshes per body and a separate Exhibit page. Richer shapes, but MBs of data, a new dependency, and a second Explore to keep in step.

## 4. M2c.1: the stylized data
### 4.1 Inputs per body
All products except one are already in `pipeline/raw/textures/` (checked 2026-11-28; 4.6 GB). Their source notes exist.

| Body | Heights (product, units) | Colours (product) | Note |
|---|---|---|---|
| Mercury | `mercury-dem`, signed Int16 metres | `mercury-color`, desaturated 0.8 as the Realistic layer | [[USGS Mercury MESSENGER Mosaics]] |
| Venus | `venus-topography`, signed Int16 metres above 6,051.0 km, NoData −32768 (**new, 67 MB download**) | `venus-radar` brightness (0 = not mapped), as a warm tint | [[USGS Venus Magellan Global Topography]], [[USGS Venus Magellan C3-MDIR Mosaic]] |
| Earth | `earth-topography`, 8-bit, 6400/255 m per unit; sea from the `earth-bathymetry` mask | `earth-day` (Blue Marble NG, July) | [[NASA GEBCO Topography and Bathymetry]], [[NASA Blue Marble Next Generation]] |
| Moon | `moon-dem`, unsigned 16-bit, metres = value × 0.5 − 10000 | `moon-color` (LROC) | [[NASA SVS CGI Moon Kit]] |
| Mars | `mars-dem`, signed Int16 metres | `mars-color` (Viking) | [[USGS Mars MOLA DEM]], [[USGS Mars Viking Color Mosaic]] |
| Jupiter, Saturn, Uranus, Neptune | none (flat; the cited shape gives the flattening) | `jupiter-opal` … `neptune-opal`, one colour per latitude row | [[Hubble OPAL Global Maps]] |
| Sun | none | none: 8 shades of the illustrative display colour `#ffd27a` | labelled illustrative |

The Venus topography is the only new source. Its product page, file format and licence were checked on 2026-11-28 (source note). The Venus colours are radar brightness, not visible colour: the tint is illustrative and the tag says so.

### 4.2 The mesh
- One **level-5 icosphere**, built by a pure function shared by the pipeline and the app (`src/core/exhibit/icosphere.ts`): **10,242 vertices and 20,480 faces**, facets about 2° across. *(my call: level 4 is too coarse for Earth's coasts; level 6 is four times the data.)*
- Base vertices, in this order: 0 the north pole (0, 0, 1); 1 to 5 at latitude +atan(1/2) and longitudes 0°, 72°, 144°, 216°, 288°; 6 to 10 at latitude −atan(1/2) and longitudes 36°, 108°, 180°, 252°, 324°; 11 the south pole. Directions follow `surfaceDirection` (x toward longitude 0, z to the north pole).
- The 20 base faces, in this order, for i = 0 to 4 with n = (i + 1) mod 5: the north cap (0, 1+i, 1+n); the upper band (1+i, 6+i, 1+n); the lower band (6+i, 6+n, 1+n); the south cap (11, 6+n, 6+i). All 5 north faces come first, then the 5 upper, the 5 lower and the 5 south. Each winds counter-clockwise seen from outside.
- Each subdivision splits a face (a, b, c) into (a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca), in that order, face by face. A midpoint vertex is added the first time its edge is met and normalised to the unit sphere. Faces wind counter-clockwise seen from outside.

### 4.3 Heights and relief
- The elevation raster is resampled to a **1° grid (360 x 180)**, leaving NoData out: the 16-bit TIFF DEMs (Mars, Mercury, the Moon, Venus) are box-averaged by the existing strip reader; Earth's 8-bit PNG goes through sharp's Lanczos resize, as the colour maps do. At a 60-fold reduction the two differ little. Each vertex takes the grid's bilinear value at its longitude and latitude. A vertex with no data takes the mean of its neighbours (repeated until none is left), and the count goes in the provenance.
- Heights are stored as Int16 metres relative to the product's own datum. On Earth, vertices the bathymetry mask marks as water are set to 0 (a flat sea).
- **Relief factor** k = max(1, floor(0.03 × R / span)): R is the cited equatorial radius (`body.shape.equatorialRadiusKm`, NAIF PCK) in metres, span the range of the stored heights. The highest relief is drawn at about 3 % of the radius. *(my call)* The app draws a vertex at radius 1 + k × h / R (in equatorial radii) and shows "Relief ×k".

### 4.4 Colours and palettes
- The colour product is read at the same 360 x 180 grid. Each face takes the bilinear colour at its centroid.
- Colours are quantized in **OKLab** by k-means to a palette of **8** *(my call)*. The start centres are the means of 8 equal-count groups of the faces sorted by lightness (ties by a, b, then index). At most 50 rounds, ending when no face changes. A tie goes to the lower centre. An empty cluster takes the face farthest from its centre (lowest index on a tie). The palette is sorted by lightness, darkest first, and stored as sRGB hex.
- **No data.** A face with no colour data (Venus radar 0, OPAL latitudes without imagery) gets a fixed grey, `#4a4a4a`, as the last palette entry; k-means then makes 7 colours. The file names it (`noDataIndex`) and the drawer explains it.
- **Venus.** The radar brightness g (0 to 1) of each face is quantized in one dimension. Each centre's colour is Venus's display colour from `bodies.json` (`#e2c48e` today) in linear sRGB times (0.25 + 0.75 g). The tint is illustrative; the shades are Magellan radar brightness.
- **The giants.** Each of the 180 latitude rows takes the mean OKLab colour of its pixels with luma 8 or more (0 to 255). A row is not mapped when more than half its pixels are darker than that, or when it lies outside Hubble's coverage (Uranus south of 0°, Neptune north of 32.4°, the ranges of `MAP_COVERAGE` in `src/scene/materials/mapGaps.ts`). The rows are quantized by k-means weighted by cos(latitude). Each face takes the palette index of the row under its centroid, so the bands follow latitude.
- **The Sun.** With L0, a0, b0 the OKLab of the Sun's display colour from `bodies.json` (`#ffd27a` today), shade i (0 to 7) is (L0 × (0.72 + 0.04 i), a0, b0). The faces are grouped into 162 granules: each face joins the nearest vertex of a level-2 icosphere. Granule j takes shade `hash32(j) % 8`, with `hash32` the integer mix x = ((x >>> 16) ^ x) × 0x45d9f3b twice, then (x >>> 16) ^ x, in 32-bit unsigned arithmetic. The model is marked illustrative.

### 4.5 The files
- One file per body, `public/data/solar-system/exhibit/<id>.json`, and an index, `public/data/solar-system/exhibit/index.json`.
- A model file holds: `schemaVersion` 1; `bodyId`; `level` 5; `heightsM` (base64 of 10,242 little-endian Int16, or null for the giants and the Sun); `faces` (base64 of 20,480 Uint8 palette indices); `palette` (1 to 8 hex colours); `noDataIndex`; `reliefExaggeration` (k, or null); `heightRangeM`; `illustrative`; and `provenance`.
- **Provenance:** the elevation and colour source ids with their derivation sentences; each raw input (product, source id, cache name, bytes, SHA-256, retrieved date); the grid size; the filled-vertex and no-data-face counts; and the generator (version 1 and the `sharp` version). **No build time**, so a rebuild on the same cache writes the same bytes.
- **The index** lists, per body, the file path, its SHA-256 and bytes, k, the palette size, the elevation and colour citations, `illustrative`, and the no-data sentence; plus the `Source` records the files cite. `npm run data` merges it into `bodies.json` as an optional `exhibit` field, as it merges `imagery.json`, and adds the sources to `sources.json`.

### 4.6 Size budget
- **At most 64 KiB (65,536 bytes) per file and 640 KiB (655,360 bytes) for all ten.** *(my call)*
- Why: a rocky body's file is about 57 KB (heights 20,484 bytes and faces 20,480 bytes, each about 27 KB in base64, plus about 2 KB of palette and provenance); a giant's or the Sun's is about 29 KB. Ten files come to about 430 KB. That is about one committed 1k colour tier per body (Earth 62 KB, Mars 76 KB), 2.4 % of the 18 MB of committed textures, and they load only when Exhibit is first used.
- The build fails, and writes nothing, when a file or the total is over.

### 4.7 The build
- `npm run exhibit` downloads what is missing (only the Venus topography today) and builds every file. `npm run exhibit -- --offline` builds from the cache with no network. It reads `public/data/solar-system/bodies.json` for each body's cited radius and display colour.
- The same failure rule as the other pipelines: if anything fails, nothing is written.
- `npm run data` and `npm run data:offline` do not read the 4.6 GB cache *(my call: the program plan said `data:offline` rebuilds the models; this keeps `data:offline` working on a clone without the texture cache)*. They read the committed index, and fail when a file is missing, its SHA-256 or size differs from the index, it fails the schema, its counts are wrong, a palette index is out of range, a source does not resolve, or the budget is exceeded.
- **Placement guards** (`npm test`), on the committed files. Three wrong placements are tested: a longitude **mirror** (lon → −lon), a **half turn** (lon → lon + 180°) and a latitude **flip** (lat → −lat). Each guard reads the model through a sampler (height or colour at a latitude and longitude), so a transform is applied by changing the sampler's input.
  - **Colour agreement, every body with a map** (the rocky bodies and the giants): the Pearson correlation between the model's face lightness and the lightness of the committed Realistic 1k map (`color_1k.webp`; Venus `radar_1k.webp`) at the face centroids. That map is already placed by `pipeline/textures/placement.test.ts`. The true model must reach r ≥ 0.85; each of the mirror, the half turn and the flip must give r ≤ 0.5. The giants' faces depend on latitude only, so they are tested with the flip alone.
  - **Relief agreement, Mercury, Earth, the Moon and Mars:** the correlation between the model's east and north height slopes and the committed normal map's x and y components (`normal_1k.webp`, derived from the same DEM). The true model must reach r ≥ 0.5; the mirror and the flip reverse a slope and the half turn moves it, so each must give r ≤ 0.2.
  - **Feature guards:** Mars's highest vertex within 6° of Olympus Mons (−133.8°, 18.65°), which fails all three; Venus's highest vertex within 8° of Maxwell Montes (3.3° E, 65.2° N), which fails the half turn and the flip (Venus has no normal map; the mirror is caught by its radar colour guard, because a mirror can only come from the shared longitude code, not from one product); the Moon's lowest vertex inside South Pole–Aitken (lat −75° to −15°, and lon ≥ 150° or ≤ −130° in the (−180°, 180°] range), which fails the half turn and the flip; Earth's vertex nearest (−160°, 0°) is sea (height 0); Uranus's faces south of −5° are no data and those from +5° to +80° are not.
  - Each threshold is checked on deliberately mirrored, turned and flipped inputs. If the real numbers (measured in the plan's Task 8) do not fit the thresholds, the thresholds move to the middle between the true and the worst transformed value, with at least 0.15 on each side, and §13 records them.

## 5. M2c.2: the Exhibit style in the app
### 5.1 State, links, keys and the control
- `viewStore.style: 'realistic' | 'exhibit'`, default `'realistic'`.
- `style=exhibit` in the URL sets it; `style=realistic` or no `style` keeps Realistic. Any other value is ignored.
- Key **S** toggles the style, in and out of Explore. It is ignored while typing and with Ctrl, Cmd or Alt, like the other keys.
- The control panel's Style group: **Realistic** and **Exhibit**, both real buttons with `aria-pressed`, and the hint line gains "S style". Titles: "Official NASA/USGS/STScI imagery (key S)" and "Stylized models built from official elevation and colour data (key S)". This replaces H2's interim `aria-disabled` Exhibit button (carry-over: the Realistic button with no handler, and the hidden "arrives in M2c" title).

### 5.2 Loading
- The first switch to Exhibit loads every body's model file (about 430 KB in all), like the details files: `loading`, `ready`, `missing` (no `exhibit` ref, or HTTP 404) or `error`.
- Until a body's model is ready, it draws a plain level-5 icosphere in its display colour, flat-shaded, with no relief. A body whose model is missing or failed keeps that placeholder, and its drawer says "No stylized model".

### 5.3 The stylized look
- **Flat-shaded facets.** The geometry is non-indexed (61,440 vertices), with one colour per face. The face normal comes from the screen-space derivatives of the object-space point, so the flattening scale of the mesh is honoured.
- **Light.** The Sun lights the facets with Lambert shading and the existing eclipse and ring shadows (`eclipseLight`), plus the cinematic fill. A **soft rim light** brightens the sunlit limb: rim = 0.35 × (1 − n·v)³ × max(n·l + 0.3, 0) *(my call; constants in `illustrative.ts`, tuned in the look loop)*. The Sun's faces are unlit and drive bloom like the Realistic Sun.
- **What else changes in Exhibit:** Earth's cloud shell is hidden (clouds are imagery). Venus's cloud deck and its atmosphere shell are hidden, so the radar-tinted surface shows. The Realistic radar view has no meaning there: in Exhibit the drawer hides the radar toggle and the header hides "Radar view · not visible light" (the user's setting is kept for Realistic). Earth's and Mars's atmosphere shells stay. The rings and the Sun's corona stay. The quality presets do not change the mesh (its facet count is fixed).
- **Shared shader rules.** The stylized material is built by `createBodyMaterial`, so the Explore cut (`uClip`), the dimming (`uDim`) and the log depth work as for every body. Its vertex shader writes `vUnit`, `vUv` and `vPlane`, the varyings the shared header needs. That contract is written down in `chunks.ts` (a carry-over item).

### 5.4 Labels and the drawer
- A **Stylized** tag sits under the headline in the header, and beside the Explore kicker. Its title: "Stylized model built from official data. Shapes and colours are simplified; relief ×k." (without the relief clause for the giants and the Sun).
- The drawer's Imagery section always has an **Exhibit model (stylized)** list, in both styles, so a citation number never changes when the style changes:
  - "Stylized relief" with the elevation source `[n]` and the sentence "Heights resampled to a 1° grid and sampled at 10,242 points; relief ×k." (rocky bodies);
  - "Stylized colours" with the colour source `[n]` and the sentence "8 colours quantized from the map (k-means in OKLab)." (Venus: "Shades of Magellan radar brightness in an illustrative warm tint."; giants: "One colour per latitude, 8 colours from the Hubble map."; the Sun: "8 shades of the illustrative display colour; no official colour map.");
  - the no-data sentence, when there is one. The Sun's colour line has no source, so it shows no `[n]` and the tag "illustrative".
  - "No stylized model" instead of the list when the body has no `exhibit` ref, or its file came back missing (404) or failed (in Exhibit).
- In Exhibit, the drawer's notes add "Exhibit style: a stylized model built from official data. No value is read from it."
- The Exhibit source ids join `citationOrder` right after the rings, so every number is the same in both styles. Only Venus gains a source (the topography), so Venus's numbers after the rings move up by one, once, when M2c.2 lands.

### 5.5 Explore, pins, Fields, chapters and the Tour
- Explore works on the stylized body: the outer shell is cut and lifted as before; the interior layers are unchanged.
- **Pins** sit on the stylized surface: a pin's point is lifted to the model's radius at its latitude and longitude (barycentric in the face that holds it), so a pin on Olympus Mons is not buried.
- Fields, the chapter bar, the missions panel and the Tour are unchanged.

### 5.6 Goldens (M2c.2)
At High with effects, `style=exhibit`, reduced motion, `jd=2461317.5`: Mars, Earth, the Moon, Venus, Jupiter, Saturn, the Sun, the overview, Mars Surface in Explore with pins, and a 390x844 phone view of Mars. Each is reviewed against the Exhibit look checklist (§9) in the screenshot-and-refine loop. The Realistic goldens are re-shot and must not change.

## 6. M2c.3: Exhibit staging
### 6.1 When it is staged
Staging is on while Explore is open in Exhibit. The stage follows the Explore view:

| Explore view | Stage | Tab (Exhibit) | Key | Stand | Glass globe | Floor | Pins |
|---|---|---|---|---|---|---|---|
| `whole` | **Lab** | Lab | 1 | yes | yes | no | yes |
| `exploded` | **Exploded** | Interior | 2 | yes | no | no | no |
| `section` | Exploded (Half-section) | Interior | 3 | yes | no | no | no |
| `fields` | Fields | Fields | 4 | no | no | no | no |
| `studio` (new) | **Studio** | Studio | 5 | no | yes | yes | no |

- `view=studio` (and key 5, and the Studio tab) exist only in Exhibit. With Realistic, `view=studio` opens Surface. Switching to Realistic while on Studio goes to Surface.
- In Exhibit the Surface tab reads **Lab**; the URL keeps `view=surface`. The kicker reads "Exhibit · Lab", "Exhibit · Interior", "Exhibit · Fields" or "Exhibit · Studio".

### 6.2 The studio
- The star sky, the other bodies, the orbit lines, the other labels, and the Sun's rays and flare are hidden. A backdrop sphere around the camera shows a soft vertical gradient (warm dark grey to near black). A room environment map (three's `RoomEnvironment`, built in code, no download) gives the glass and the stand their reflections.
- **Studio light:** a key light from the upper left of the camera, a fill from the right and a rim from behind. They move with the camera, so the body always looks lit. The stylized shader takes the key, fill and rim directions in place of the Sun; eclipse shadows are off in staging.
- **The plaque** (a small glass card, `region` "Exhibit plaque"): the body's name; "Stylized model"; "Equatorial radius 6,378 km" (the app's `formatKm`) with its `[n]` (the catalogue's cited shape); "Relief ×k" with the elevation `[n]`; and "Lit by studio lights, not the Sun." On a phone it becomes one line under the kicker.

### 6.3 The stand and the dials
- Built in code from three primitives (a lathe pedestal, a cradle ring, a base disc), sized in body radii, below the body along Explore's screen-up axis. Brushed dark metal (`MeshStandardMaterial`) that receives the shadow.
- **Two dials** on the pedestal's front, drawn into canvas textures with the app's fonts: **DATE** (the simulation date, `YYYY-MM-DD` UTC, with a needle at the day of the year) and **RELIEF** (`×k`, or "none" for a flat body, with a needle at k / 40). They show no cited value, so they need no citation; the plaque carries the cited ones.
- The Lab camera frames the body and the stand together.

### 6.4 Shadows, glass and depth of field
- **Shadow maps** (local scene scale): the key light casts them, with an orthographic frustum of 2.2 body radii either side, from 6 radii away. The body casts; the stand and the Studio floor receive (the floor is a shadow catcher). The Canvas uses `shadows="percentage"` (PCF): `PCFSoftShadowMap` is deprecated in three 0.186 and warns when it is asked for. The shadow map is then on for every view, but no light casts outside staging; E5 checks that Realistic is no slower.
- **The glass globe** (Lab and Studio): a thin sphere at 1.12 equatorial radii. At High it refracts (`MeshPhysicalMaterial` transmission, IOR 1.45, a half-resolution transmission pass). At Medium and Low it shows a Fresnel rim and the environment's reflection only. It never takes clicks. The atmosphere shells are hidden while staged (the studio is not sunlit).
- **Strong depth of field** (High): focus on the body's near side, a bokeh scale 3 times Realistic's full setting, so the backdrop and the stand's edge blur. Medium has no depth of field (H1: it costs about 12 ms there).

### 6.5 Studio
A hero view: no stand, the body floats over a shadow-catcher floor, framed three-quarter from slightly above: on entry the camera turns (as a feature turn does, 0.8 s, or at once under reduced motion) to 35° of azimuth from its current view and 18° of elevation above Explore's up plane, at 1.15 times the Surface framing distance *(my call)*. The camera turns slowly around the body (6° a second), paused by input; none under reduced motion. No pins and no cards; the plaque stays.

### 6.6 Chapters in Exhibit
The chapters and captions are the same in both styles. In Exhibit their scenes are staged: the Overview beats play in **Studio**; Surface beats in the Lab; Interior beats in Exploded and Half-section; Fields beats in Fields; Missions beats in the Lab with the missions panel. The chapter bar carries the Stylized tag. A caption states cited facts, not what is on screen; "Earth circles the Sun" plays in Studio, where the Sun is hidden, as it already plays in Realistic Explore with the Sun out of view. The caption rule is unchanged. The camera drift stays (1.5° a second); in Studio the larger of the drift and the turn applies, not both.

### 6.7 Reduced motion, keyboard and phone
- Reduced motion: no Studio turn and no chapter drift; transitions cut as today; nothing else moves.
- Keyboard: S style, 1 to 5 in Explore, every tab a button in the existing pill switch; the plaque's `[n]` links are reachable by Tab.
- Phone (390x844): the plaque is one line; the stand and both dials stay in frame; the Studio tab fits the pill switch (a `layout.spec.ts` check).

## 7. Quality and the perf budget
### 7.1 Per level (Exhibit only)
| | High | Medium | Low |
|---|---|---|---|
| Shadow map (staging) | 2048 | 1024 | none: a soft blob under the body |
| Glass globe | refraction (transmission at 0.5 scale) + Fresnel | Fresnel only | Fresnel only |
| Depth of field (staging) | strong | off | off |
| Stylized mesh | 20,480 faces | 20,480 faces | 20,480 faces |

### 7.2 Targets
On the dev machine (Intel UHD), 1600x900, device pixel ratio 1, with `npm run perf`, against the H1 numbers (Auto settles at Medium in the Earth view, Explore and chapters; Medium at most 14 ms GPU with the Sun off screen):
- **E1 (M2c.2):** in Exhibit, Auto settles at Medium in `exhibit-earth`, `exhibit-explore-surface` and `exhibit-chapters`, as in Realistic; `exhibit-overview` (the Sun in frame) is recorded only.
- **E2 (M2c.2):** at Medium, Sun off screen, GPU median at most 14 ms and frame median 16.7 ms in `exhibit-earth` and `exhibit-explore-surface`.
- **E3 (M2c.3):** at Medium, GPU median at most 14 ms, frame median 16.7 ms, p95 at most 33.4 ms, and Auto settles at Medium, in `exhibit-lab`, `exhibit-exploded` and `exhibit-studio`.
- **E4:** no frame over 250 ms in the 6 s window starting 6 s after a staged view opens, at High and Medium.
- **E5:** the Realistic views are no slower (GPU within 1 ms of the H2 result).

### 7.3 If the Lab misses E3 at Medium
Medium steps down this ladder, measured after each step; the first step that meets E3 is kept, and §13 records the numbers:
1. shadow map 512;
2. the blob shadow instead of the shadow map;
3. no glass globe.

If step 3 still misses, Medium keeps step 3, Auto may settle at Low in the Lab, and §13 says so with the per-pass GPU times. This is recorded, not hidden.

## 8. Links, keys and copy
- New: `style=realistic|exhibit`, `view=studio` (Exhibit only). Unchanged: `target`, `explore`, `view=surface|exploded|section|fields`, `feature`, `chapter`, `jd`, `date`, `pause`, `rate`, `quality`, `fx`, `radar`, `tier`. No `style` means Realistic.
- Keys: **S** style (anywhere), **5** Studio (Explore, Exhibit only). Every other key keeps its meaning.
- Copy, exactly: "Realistic", "Exhibit", "Stylized", "Stylized model", "Exhibit model (stylized)", "Stylized relief", "Stylized colours", "No stylized model", "Lab", "Studio", "Exhibit plaque", "Lit by studio lights, not the Sun.", "DATE", "RELIEF", "Exhibit style: a stylized model built from official data. No value is read from it."

## 9. The Exhibit look checklist
For every Exhibit golden, reviewed by eye in the screenshot-and-refine loop to the sael.net bar:
1. Facets read as facets at the golden distance, and the palette reads as one designed set (no noise, no banding artefacts).
2. Relief shows on the limb where it should (Tharsis and Olympus on Mars, the Tibetan plateau on Earth), and the "Relief ×k" text is on screen or in the tag.
3. The **Stylized** tag is visible; no Realistic imagery shows through.
4. The rim light separates the body from space or the backdrop without a hard ring.
5. Lab: the stand reads as a physical object; the body's shadow falls on it; both dials are legible; the glass rim is visible but does not hide the body.
6. Studio: hero framing; the floor shadow is soft; at High the backdrop is clearly out of focus.
7. Exploded: the cut faces and labels read as in Realistic, on the stand.
8. Phone: the tag, the plaque line and the chapter bar do not overlap the title or the switch.

## 10. Testing
- **Unit (M2c.1):** the icosphere (counts, base vertices, unit length, winding, a pinned checksum); the codec (round trips); OKLab (known colours); k-means (fixtures with known clusters, determinism, empty clusters, ties, the no-data entry); grids (box average with NoData, bilinear with NaN, neighbour fill); heights and the relief rule; the Earth sea; the Venus tint; the giants' rows and coverage; the Sun's granules; serialization (byte-identical twice, no timestamp); the budget; the index merge and its checks; the placement guards.
- **Unit (M2c.2):** the style store, URL and key; the model store; the mesh arrays and `exhibitRadiusAt`; the material's shader contract; the tags, the drawer lists and the citation order; pins with lift.
- **Unit (M2c.3):** the stage mapping; the Studio view in the store, URL and keys; the stand geometry and placement; the dial faces; the light directions; the shadow frustum; the presets; the Medium ladder; the chapter scene mapping; the Studio turn.
- **End-to-end:** `e2e/exhibit.spec.ts` (toggle, URL, key, old links, tag, drawer, Explore, pins, chapters) and `e2e/exhibit-staging.spec.ts` (Lab, Exploded, Studio, keys, URL, plaque, reduced motion, Realistic fallback); goldens; `layout.spec.ts` checks; `quality.spec.ts` leak test with Exhibit staging.
- **Perf (local, real GPU):** `npm run perf` with the Exhibit views (§7.2).

## 11. Out of scope
Stylized rings; interactive dials; a staged overview; moons and dwarf planets (M3: their models come with their data); a finer mesh or readable terrain; Exhibit textures at 4k and 8k (there are none); sound; WebGPU.

## 12. My calls, for the user to check
1. **Two layers:** the Exhibit style keeps the time-accurate scene; staging is a single-body showroom in Explore, lit by studio lights, with the true orientation kept.
2. **Data format:** one shared level-5 icosphere (10,242 vertices, 20,480 faces), Int16 heights per vertex, a palette index per face.
3. **A separate `npm run exhibit`**, and `npm run data:offline` checks and merges the committed files instead of rebuilding them, so it still works without the 4.6 GB cache.
4. **One new source:** the Magellan global topography for Venus (67 MB). Venus's colours are radar brightness in an illustrative warm tint.
5. **Relief at about 3 % of the radius** (k = max(1, floor(0.03 R / span))), shown on screen.
6. **8 colours** per body, k-means in OKLab, with a fixed start and no random seed.
7. **Unmapped areas are grey** (`#4a4a4a`), not filled: Venus's radar gaps, Uranus's south and Neptune's north, Saturn's dark equatorial band.
8. **The Sun's palette** comes from its illustrative display colour and is labelled illustrative; its granules are a fixed integer hash.
9. **Budget:** 64 KiB per file, 640 KiB in all.
10. **The rings stay Realistic** in Exhibit; clouds and Venus's deck are hidden; Earth's and Mars's atmosphere shells stay outside staging.
11. **The Exhibit lines are always in the drawer,** so citation numbers never change with the style.
12. **Studio is a fifth Explore view** (`view=studio`, key 5) and a fourth tab, Exhibit only; the Surface tab reads Lab in Exhibit.
13. **The dials only show** the date and the relief factor; the cited values sit on the plaque.
14. **Medium in staging:** shadow map 1024, Fresnel-only glass, no depth of field, with the fixed ladder of §7.3 if the Lab misses the budget. Strong depth of field and refraction are High only.
15. **Chapters in Exhibit** play staged, with the Overview in Studio, although its caption names the Sun, which Studio hides (captions state cited facts, not the screen).
16. **Placement guards** compare each model with the committed Realistic maps (colour, and relief through the normal maps), plus feature guards; each must fail a mirror, a half turn and a flip, with thresholds that separate them.
17. **Studio entry pose:** 35° of azimuth, 18° up, 1.15 times the Surface distance.

## 13. Amended while building

### December 3, 2026 · placement and Hubble coverage

The committed 1k maps and the level-5 models use different sampling scales. The native 1k colour and relief comparisons still run for every mapped body listed in §4.7. The measured midpoints for Venus colour, Earth relief and Mars relief are 0.4228, 0.2367 and 0.2505. Correct placement must score above the applicable midpoint and every tested transform must score below it.

Three native comparisons could rank the orientations but had less than 0.15 clearance on each side of a midpoint. Jupiter's belts resemble each other across the equator. Its individual 1k pixels also include weather detail absent from a latitude-only model. The additional guard compares the model against each 1k row's mean OKLab lightness. Its correct and flipped scores are 0.9791 and 0.6352, with a midpoint of 0.8072. Mercury and the Moon retain crater relief at finer scales than their Exhibit meshes can represent. For these bodies the additional guard averages the normal components of the 1k map into the same 360 × 180 cells as the Exhibit input before comparing slopes. Mercury's midpoint is 0.2610 and the Moon's is 0.2350. Each additional comparison clears its midpoint by at least 0.15 in both directions. The native comparisons still require the correct orientation to outrank each transform, and the named-feature guards remain in force. See [[2026-11-28-m2c1-stylized-data]] for all scores.

The 2024 OPAL Jupiter product also has gaps at both poles. Its 135 unmapped faces use the sentence “Grey: polar latitudes without imagery in the Hubble map.” Saturn has 705 unmapped faces across its equatorial band and south polar cap. Its sentence reads “Grey: gaps in the map's equatorial band and polar imagery.” Uranus has mapped faces throughout the specified +5° to +80° band.


### December 6, 2026 · Exhibit style verification

The label and drawer now distinguish a ready model from a one-colour placeholder during loading or failure. Descriptions of relief, map gaps and hidden effects follow what is drawn. E1 passed on Intel UHD. E2 varied for Exhibit Earth across samples, and the full sweep missed E5 for Realistic Chapters. The ten new goldens, comparison of 40 Realistic views and measured results are recorded in [[2026-11-28-m2c2-exhibit-style]].

December 6 repeat, same Intel UHD and Medium preset. chapters 12.41 ms GPU, 16.7 ms frame median and 16.7 ms frame p95. exhibit-earth 14.21 ms GPU, 16.7 ms frame median and 33.3 ms frame p95.

### December 8, 2026 · Staging verification

The Medium ladder stays at step 0. Lab, Exploded and Studio measured 11.92, 13.79 and 12.63 ms median GPU time on Intel UHD. Auto settled at Medium in all three. High stage views use the frame pacer with GPU timing enabled after Lab and Studio exceeded the 250 ms animation callback budget in the first sweep. The final maximum High submission gaps were 120.0, 133.4 and 148.5 ms. The three Realistic controls stayed within 0.3 ms of their H2 baselines. [[2026-11-28-m2c3-exhibit-staging]]
