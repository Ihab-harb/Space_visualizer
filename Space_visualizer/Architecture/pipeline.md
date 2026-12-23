---
title: pipeline
tags: [architecture]
---

# pipeline (`pipeline/`)

Back to [[Home]] · [[Overview]]

**Commands**
- `npm run data`: fetches every source, builds, validates, then writes `public/data/`.
- `npm run data:offline`: the same, using only the cached copies in `pipeline/raw/` (git-ignored).
- `npm run horizons:reference`: refreshes `pipeline/reference/horizons-heliocentric.json` (81 Horizons vectors: 72 barycentre samples and 9 Earth-centre samples).
- `npm run moon:ephemeris`: fetches the Moon's Horizons vectors and fits the Chebyshev table (about 20 minutes the first time; `--offline` reuses the cache). See "The Moon (M2b.2)" below.

**Flow:** fetch (with cache fallback) → parse (one parser per source) → build (`buildSolarSystem`) → validate (schemas, sources resolve, no duplicates) → write. If validation or fetching fails, `public/data` is left untouched and the error names the exact field.

**Measured accuracy:** the build compares each orbit table against the Horizons reference and stores `horizonsCheck` (sample count, maximum angular and distance error), which the facts & sources drawer shows. See [[0004-measured-accuracy]].

**Sources:** [[JPL Approximate Positions of the Planets]] · [[JPL Horizons]] · [[NSSDCA Planetary Fact Sheet]] · [[NSSDCA Sun Fact Sheet]] · [[NAIF PCK00011]] · [[NASA Science pages]] · [[IERS leap seconds]] · [[NASA Delta T polynomials]]

## Textures

See [[0006-webp-tiers-ktx2-deferred]] and the M2 spec [[2026-10-04-m2-cinematic-and-rich-bodies-design]].

**Commands**
- `npm run textures`: downloads the source products into `pipeline/raw/textures/` (git-ignored, about 5 GB; a download interrupted part-way restarts from zero, because it is written to a temp file and renamed on completion) and builds the committed 1k/2k tiers in `public/textures/`. Reports "Imagery for 9 bodies from 14 sources".
- `npm run textures -- --offline`: rebuilds from the cache only.
- `npm run textures:hd`: also builds 4k and 8k locally (Node runs with an 8 GB heap).
- `npm run textures:verify`: checks that every source URL still responds.

**Modules (`pipeline/textures/`):** `manifest.ts` (the product list; every product is a `Source`), `fetchBinary.ts` (cached download), `rasters.ts` (read and resample; includes a signed 16-bit strip-TIFF reader behind `readBandFloat`, because sharp/libvips clamps signed int16 GeoTIFFs to 0, which broke the Mars elevation. It throws on BigTIFF, compressed, tiled or truncated files), `derive.ts` (normal maps, masks), `rings.ts` (ring radial profiles, 2048x2), `stars.ts` (sky), `build.ts` (tiers, budget) and `run.ts`.

**Tiers and budget:** 1k to 8k, always 2:1 equirectangular. Committed textures total about 14.1 MB against a 60 MB budget the validator enforces.

**Validations:** Earth Sahara versus Pacific brightness, Mars and Mercury DEM elevation ranges, Olympus Mons peak, sky orientation. A failed validation stops the build.

**Output:** `public/textures/imagery.json` (written by `build.ts`) is merged into `public/data` by `pipeline/run.ts` and attaches `imagery` to each body; `npm run data:offline` still writes 9 bodies and 27 sources.

**Sources:** [[USGS Venus Magellan C3-MDIR Mosaic]] · [[NASA Blue Marble Next Generation]] · [[NASA Black Marble]] · [[NASA Blue Marble Clouds]] · [[NASA GEBCO Topography and Bathymetry]] · [[USGS Mars Viking Color Mosaic]] · [[USGS Mars MOLA DEM]] · [[USGS Mercury MESSENGER Mosaics]] · [[Hubble OPAL Global Maps]] · [[NASA SVS Deep Star Maps 2020]] · [[NSSDCA Ring Fact Sheets]]

## Venus radar (M2a.3)
The Venus `radar` layer comes from [[USGS Venus Magellan C3-MDIR Mosaic]] (`usgs-venus-magellan-c3`, 176 MB GeoTIFF, 18775 x 9388 px, 2025 m/pixel, 8-bit greyscale). It is a `LAYER_JOBS` entry in `build.ts` (resized with Lanczos to the 1k/2k tiers committed; 4k with `--hd`; maxTier 4k), listed as the `venus-radar` product in `manifest.ts`. The raw download adds about 170 MB to `pipeline/raw/textures/`.

**Maxwell Montes check:** at 1k the mean over the box lon 0-7 E, lat 62-68 N must exceed 1.3 times the global mean, otherwise the build throws `venus radar orientation check failed`. Measured 198.8 against 118.6 (ratio 1.68). The box is wide, so it catches a flip or a wrong longitude origin but may not catch a small longitude mirror.

Unmapped Magellan areas are black in the source and stay black. The map is radar backscatter, not visible light, and the app says so (drawer Imagery section; toggle or `?radar=1`). The radar view hides the illustrative cloud deck and the atmosphere shell.

## Body details (M2b.1)
Built in [[2026-10-10-m2b1-body-details]] from spec [[2026-10-10-m2b1-body-details-design]]. `npm run data` also writes one cited details file per body: `public/data/solar-system/details/<id>.json` for the Sun and the eight planets (9 files, about 190 KB together), plus their new sources in `public/data/sources.json`. The shape is `BodyDetails` in `src/core/details/schema.ts` (see [[core]]).

**Flow (`pipeline/run.ts` then `pipeline/build/buildDetails.ts`):**
1. **Fetch** (with the same cache fallback as every source): the eight NSSDCA per-planet fact sheets and the Sun sheet, three Gazetteer zips (`pipeline/raw/gazetteer-<TARGET>.zip`, Mercury, Venus and Mars, about 12 MB together) and every curated page (`pipeline/raw/ref-<sourceId>.html`).
2. **Parse the sheets** (`pipeline/sources/nssdcPlanetSheet.ts`): atmosphere composition (major gases in percent, minor in ppm, notes), the dipole magnetosphere block, the Sun's photosphere composition and field note, and the volumetric mean radius. Superscripts become Unicode (10⁶), subscripts stay ASCII (CO2). A reworded strength or radius line throws; other reworded dipole lines become null (a known gap).
3. **Gazetteer** (`pipeline/lib/zip.ts`, `pipeline/lib/dbf.ts`, `pipeline/sources/gazetteer.ts`): reads the zip and `.dbf` in the repo (Node `zlib`, no dependency), keeps approved features, takes the 200 with the largest diameter, rounds coordinates to 1e-4 degrees and diameters to 1e-3 km, and records the total approved count and the cut-off diameter. Only Mercury, Venus and Mars have features; the other bodies have `features: null`.
4. **Curated references** (`pipeline/reference/interiors.json`, `missions.json`, described in `pipeline/reference/README.md`): checked by `pipeline/sources/quotedReference.ts`. A source must be on an official host (nasa.gov, usgs.gov, esa.int, jaxa.jp, isro.gov.in, cnsa.gov.cn, subdomains included). Each value has a quote of at least 6 words that must appear on the fetched page; km, percent and day-level dates must appear in the quote (a number after a "(km)" table label counts as km; each interior bound may carry its own `from`). Quotes are dropped from the output. Interiors covered the Sun, Mercury, Earth and Mars from official sources only (M2b.3 added Venus and the four giants, from NASA descriptions plus peer-reviewed papers: see "Peer-reviewed paper sources" below); missions.json holds 43 mission entries (39 distinct missions) and a discovery entry for every body except Earth and the Sun. Mission dates keep the source page's own time-zone convention.
5. **Build** (`buildDetails`): the radius R used for interior conversion and checks is the NSSDCA sheet's mean radius (the Sun keeps `facts.meanRadiusKm`). Depth becomes R minus depth, percent becomes R times p over 100. Each converted bound keeps `from` (the form its source used) and, for depth and percent, `stated` (the source's own numbers), which is what the drawer prints; the stored radii are for the M2b.3 cutaway. A layer may carry `stateSource` (a quoted sentence), written as `stateSourceId`, and `gradual` (a quoted sentence saying its outer boundary has no sharp edge; it must contain a word of `GRADUAL_WORDS` and may not sit on the outermost layer), written as `gradual: { sourceId }`. The interior records R as `interior.radiusKm` (`{ value, sourceId }`: the planet's fact sheet, or the catalogue's cited radius for the Sun and the Moon); `checkDetails` checks it and fails a file with more than 8 layers. A curated source whose URL is already registered (in the catalogue or as a fact sheet) is aliased to the registered id, so each page is listed once; missions are sorted by launch date, then name. The Gazetteer source record links the web page (`https://planetarynames.wr.usgs.gov/Page/<TARGET>/target`); the zip is only fetched. A body with no parsed field falls back to the facts table's "no global field". Only sources a details file references are added; an id collision with an existing source fails the build.
6. **Validate** (`validateDetails`, `checkDetails` from core) and write. Any error leaves `public/data` untouched.

**Checks (`src/core/details/checks.ts`):** interior layers run outside in with no gaps or overlaps (the boundary tolerance is max(40 km, 0.5 % of R)); major gases sum to at most 100.5 % and minor gases stay below 10⁶ ppm; at most 200 features, none above the approved total, with latitude in [-90, 90], longitude in [0, 360) and diameter above 0; mission dates are real and in order; dipole strength above 0, tilt in [0, 180] and offset in [0, 1]; every `sourceId` resolves.

**Offline:** `npm run data:offline` rebuilds the details from the cache with no network.

**Sources:** [[NSSDCA Planet Fact Sheets]] · [[NSSDCA Sun Fact Sheet]] · [[USGS Gazetteer of Planetary Nomenclature]] · [[NASA mission and science pages (curated)]]

## The Moon (M2b.2)
> Since 2026-12-19 there are no mean elements. Outside its table the Moon has no position, no live values and no second accuracy line. [[0008-moon-chebyshev-table#Amended 2026-12-19: no fallback]]

Built in [[2026-10-29-m2b2-moon]]. Decision: [[0008-moon-chebyshev-table]].

**Ephemeris script (`pipeline/scripts/fetchMoonEphemeris.ts`, `npm run moon:ephemeris`).** It fetches Horizons geocentric Moon vectors (command 301, centre 500@399, ecliptic J2000, TDB) in 1,826-day chunks at 180-minute steps through `fetchCached` (`pipeline/raw/horizons-moon-<startJd>.txt`, git-ignored). The even samples are fitted (`pipeline/lib/chebyshevFit.ts`). The odd samples, 3 hours from any fitted one, are held out and measure the error. It tries four settings and keeps the smallest under 1 km: 16-day segments, degree 12 (5,730 segments, 1.88 MB, max 0.904 km / 0.4792 arcsec over 366,720 held-out samples). Outputs: `public/data/solar-system/ephemeris/moon.json` and `pipeline/reference/horizons-moon-check.json` (one held-out sample per 3 days, the all-sample summary, and the Moon at the M1 reference dates). The Horizons cache name does not include the step or chunk length, so clear the cache if you change them. See [[JPL Horizons]].

**In the build.** `buildSolarSystem` adds the Moon with a satellite orbit. The table range comes from `chebyshevRange(moon.json)`, not Table 1. `mu` comes from the GM kernel ([[NAIF GM DE440]]), the mean elements are parsed from the live JPL page ([[JPL Planetary Satellite Mean Elements]]; `jplSatElem.ts` fails if the epoch is not 2000-01-01.5 or the warning is gone) and the facts come from [[NSSDCA Moon Fact Sheet]]. The build recomputes the table error over the committed held-out subset and fails if it exceeds the stored summary. Earth moves off the barycentre and gains `centreCheck` (6 samples, max 2,190 km radial, 11.8 arcsec; the bound is the Table 1 nominal, under 6,000 km, because Earth still rests on the approximate barycentre). `validateOutput` checks that the table file exists, parses, has the range the orbit states, and that its source ids resolve.

**Details.** `moon` joins `DETAIL_BODY_IDS`. `parseMoonExosphere` reads the "Estimated Composition (night, particles per cubic cm)" block of the Moon sheet into `atmosphere.numberDensity` (9 gases in `cm⁻³`, all upper limits, `kind: 'exosphere'`). The note is the sheet's caveat paragraph plus its Trace and Possible lists. The interior (crust, mantle, core) and the field sentence come from curated NASA pages; `interiors.json` gained an optional quoted `magneticField`. The Moon has 12 missions (Apollo 8 moved here from Earth) and no discovery entry (no official sentence found). The Gazetteer covers `MOON` (a 24 MB zip).

**Moon imagery (`pipeline/textures/`).** [[NASA SVS CGI Moon Kit]]: `moon-color` (LROC colour, 8k) and `moon-dem` (LOLA, 5760 x 2880, unsigned 16-bit TIFF). sharp rescales unsigned 16-bit greys to 8 bits, so `readBandFloat(..., { unsigned16: true })` reuses the strip reader. Validations: maria darker than highlands (ratio 0.68, limit 0.8) and the DEM minimum inside South Pole-Aitken. The normal map uses strength 2 (illustrative). Committed Moon textures total 17.5 MB. `npm run data:offline` now writes 10 bodies, 98 sources and 10 details files.

## Peer-reviewed paper sources (M2b.3)
Built in [[2026-10-30-m2b3-explore-interior]]. Decision: [[0009-peer-reviewed-papers-for-estimates]]. Papers used: [[Peer-reviewed papers (interior estimates)]]. Rules are in `pipeline/sources/quotedReference.ts`; the curator's guide is `pipeline/reference/README.md` ("Research papers" and "Documented exceptions").
- **Curated source fields:** a curated source gains `kind` (`'paper'`), `doi`, `journal` and `quoteUrl`. A curated layer gains `sizeKind` (`cited`, `estimate` or `illustrative`) and `estimate`, and its `outer` and `inner` become optional (required unless `sizeKind` is `illustrative`).
- **What is accepted as a paper:** `kind: 'paper'`, a DOI matching `10.xxxx/...`, `url` equal to `https://doi.org/<doi>` (https only), and `journal` in `TRUSTED_JOURNALS`. Papers skip the official-host rule; an official source may not carry `doi`, `journal` or `quoteUrl`.
- **Trusted journals (canonical titles):** Nature, Science, Nature Astronomy, Journal of Geophysical Research: Planets, Geophysical Research Letters, Icarus, The Planetary Science Journal, Astronomy & Astrophysics, The Astrophysical Journal, Annual Review of Earth and Planetary Sciences, Space Science Reviews. `canonicalJournal(name)` accepts known aliases (`JGR Planets`, `JGR: Planets`, `A&A`, `Astronomy and Astrophysics`, `ApJ`, `Astrophysical Journal`, `PSJ`, `Planetary Science Journal`, `GRL`) and normalises "&" and "and". `publisher` must equal the canonical title.
- **Open copies (`quoteUrl`):** the page the quote is checked on. Without it the DOI landing page is used. `quoteUrl` must be https and on `arxiv.org`, `ncbi.nlm.nih.gov` or `ui.adsabs.harvard.edu` (`OPEN_COPY_HOSTS`, subdomains included). The host check cannot prove the copy is the published or accepted version; the curator must, and records how in the research log. `quotePageUrl(s)` picks the page; `pipeline/run.ts` fetches it into `pipeline/raw/ref-<id>.html` like every other curated page.
- **Estimate rule:** a layer that cites a paper anywhere (size, `stateSource`, `composition` or `gradual`) must have `estimate: true`. A layer with a paper bound also needs `sizeKind: 'estimate'`, and `sizeKind: 'estimate'` needs a paper bound.
- **Illustrative layers:** no `outer` or `inner`; bounds present is an error. Each run of consecutive bound-less layers shares the room evenly (see `resolveLayerRanges` in [[core]]). No room is an error.
- **Build (`buildDetails`):** a paper's percent or depth bound is converted exactly as before (with the NSSDCA mean radius, `from` and `stated` kept). Only five fields of a paper are registered as an ordinary `Source`: title, publisher (the canonical journal title), url (the DOI link), license ("Peer-reviewed article; quoted under fair use") and the id. `kind`, `doi`, `journal` and `quoteUrl` stay in the curated file, so the app's `Source` schema is unchanged. Key order of the existing layers is unchanged, so old data builds byte-identical.
- **The five researched interiors (Task 4):** Venus (crust, mantle, core: all estimates), Jupiter (envelope and metallic hydrogen illustrative, dilute core an estimate), Saturn (envelope and metallic hydrogen illustrative, diffuse core an estimate), Uranus and Neptune (three illustrative layers each, shared in thirds, schematic only; the UI says "Layer sizes are not to scale"). Venus and the giants' layer names, states and compositions are cited to the NASA `/facts/` pages. Four papers are used. Interiors now cover all ten bodies (before, Venus and the four giants were `null`).Saturn's discovery source id was aliased by URL (`nasa-science-saturn-facts-history` became `nasa-science-saturn-facts`) because the new page entry has the same URL.
- **Fetch limits seen:** Wiley (agupubs) answers 403 and Nature pages are redirected to a cookie gate for the pipeline's user agent, so a paper on those hosts needs an arXiv or PubMed Central `quoteUrl`, or it cannot be used. ADS abstract pages answer 405. IOP pages (The Astrophysical Journal, The Planetary Science Journal) fetch fine.
- **Documented exception:** Shah et al. 2022 says "core size 2930-4350 km". The build records it as the core radius range. See the data note.

## Landmarks, names databases and placement guards (M2b.4a)
Built in [[2026-11-15-m2b4a-feature-pins]] (Tasks 1 to 5) from spec [[2026-11-15-m2b4a-feature-pins-design]] (§6). The curator's rules are in `pipeline/reference/README.md` ("Landmarks" and "Earth positions from a names database"). The research logs and measured numbers are in the plan's Execution record.
- **One row per feature (`gazetteer.ts`, Task 1):** `dedupeRows` keeps one row per Gazetteer `link` (a feature listed twice): the row whose diameter has more decimals, the first on a tie; rows without a link are never merged. `selectFeatures` dedupes first, counts `totalApproved` after it, gives every feature an id (`featureId`; a second feature with the same id gets `-<folded type>`) and refills to 200. Mercury had 614 approved rows for 606 features; its total is now 606. `findFeature(rows, name)` finds one approved feature by its exact, case-sensitive name at any size (landmarks below the 200 cut, such as Tycho at 85 km).
- **Curated landmarks (`pipeline/reference/landmarks.json`, `pipeline/sources/landmarks.ts`, Tasks 3 to 5):** sources, type meanings and, per body, landmarks in rank order. `verifyLandmarks` checks each quote like a mission quote (official host, at least 6 words, on the fetched page `pipeline/raw/ref-<id>.html`), rejects papers, checks a quoted position with `parseStatedPosition` and a size's km against its quote, rejects duplicate names, and requires the type and meaning in a type quote. A Gazetteer body's landmark takes its position, size, type, origin and year from `findFeature`; a missing name fails the build. Counts: Mercury 16, Venus 16, the Moon 16, Mars 17, Earth 21. 35 type meanings come from the USGS descriptor-terms page.
- **Names databases (`pipeline/sources/namesDatabase.ts`, Task 5):** Earth positions come from USGS GNIS. GNIS has no single-record fetch, so `run.ts` fetches the staged file for each area used (`DomesticNames_<ST>_Text.zip` or `Gazetteer_Antarctica_Text.zip`, 1 to 3 MB, cached as `pipeline/raw/names-gnis-<area>.zip`). `parseNamesRecord` reads the pipe-delimited header and record (BOM and CRLF handled; GNIS's 0,0 "unknown" is null); `findNamesRecord` finds the record by Feature ID, with other names from the Antarctica names list. Records are keyed `gnis:<id>`. The record's name must equal the landmark's (or a listed variant); its source must be on a position host (`POSITION_HOSTS` = the official hosts plus `nga.mil`, which is never accepted for a quote). The landmark's type is the record's `feature_class`, cited to GNIS (`usgs-gnis`); its position text is the record's decimal fields as written. The NGA GEOnet Names Server could not be reached, so a `gns` position fails the check. Decision [[0010-names-databases-for-earth-positions]]; data note [[Earth names databases (GNIS, GNS)]].
- **More position sources (Task 12):** the databases are a registry, `NAMES_SOURCES`, one entry per database: its `SourceSpec`, its host, its coverage, `country` for a national source, `files(recordId, area)` and `read(texts, recordId)`. Besides GNIS: `noaa-volcano` (NOAA NCEI Volcano Locations, one JSON record per id), `gebco` (the IHO-IOC GEBCO undersea names, one JSON feature per id), `nrcan` (Natural Resources Canada, one CSV record per key plus the concise code list) and `linz` (the whole New Zealand Gazetteer CSV, parsed once). `run.ts` fetches each listed file once (a zip's entries, or the text) through the cached fetchers and keys records `<database>:<id>`. `POSITION_HOSTS` is the official hosts plus the registry's hosts. `verifyLandmarks` also fails an unknown database, an `area` on a non-GNIS entry, a record cited to another database's host, and a national record outside its country by its own territory field.
- **Build (`buildDetails.ts`):** writes `landmarks` and `featureTypes` into every details file (empty for a body with none) and registers each landmark source once, appended after the existing order. `npm run data:offline` now writes 10 bodies, 183 sources and 10 details files.
- **Placement guards (`pipeline/textures/placement.test.ts`, runs in `npm test`, Tasks 2, 4 and 5):** proves on the committed 1k maps (Venus: the radar map) that a feature's Gazetteer position lands on the feature in the image, the way the mesh maps it (`uvForLonLat`). For each guard, the mean luminance of a disc at the feature (0.6 of its angular radius) is compared with a ring around it (1.3 to 2.0); the difference must be at least 0.03 in the direction of a stated physical prior (maria dark, a facula or young rayed crater bright, highlands radar-bright). Guards: the Moon (Mare Crisium, Mare Moscoviense, Mare Orientale, Tycho), Mars (Syrtis Major Planum, Hellas Planitia, Argyre Planitia), Mercury (Nathair Facula, Hokusai), Venus (Ovda, Atla and Beta Regio, Maxwell Montes). Earth uses land against water (a 0.4 degree disc; water below luminance 0.08): Lake Superior, the McMurdo Dry Valleys and Mauna Loa. On every body at least one guard fails at the mirrored longitude and at the half-turned one, so a mirrored or shifted map fails the test. All four Gazetteer maps and Earth's agree with `uvForLonLat`. This replaces the weak Venus Maxwell box check as the mirror guard (the box check stays in the texture build).

## Fields: magnetopause and aurora sentences (M2b.4b)
Built in [[2026-11-19-m2b4b-fields-and-aurora]] (Task 2) from spec [[2026-11-19-m2b4b-fields-and-aurora-design]] (§7). The curator's rules are in `pipeline/reference/README.md` ("Fields"); the pages and sentences in [[Magnetosphere and aurora sentences (curated)]].
- **Curated file (`pipeline/reference/fields.json`, `pipeline/sources/fields.ts`):** sources plus, per body, optional `magnetopause`, `aurora`, `auroraLatitude` and `note`. `verifyFields` checks official hosts, no papers, each quote on its fetched page and at least 6 words, each `from` and `to` in its quote in its unit, and `to` not below `from`. Errors name the body and the key.
- **Numbers in quotes (`quotedReference.ts`):** the unit readers accept number words one to twenty and a "million" multiplier shared across a range ("three to seven million kilometers" is 3,000,000 and 7,000,000 km). `radiiIn` reads "N radii", "N to M times the radius of …" and "times Saturn's radius"; `degreesIn` reads "degree(s)" or "°". `numbersIn` (digits only) is unchanged.
- **Build (`buildDetails.ts`, `run.ts`):** `run.ts` fetches the `fields.json` pages with the other curated pages. Every details file gets a `fields` block, all null where nothing is known; an unknown body id is an error. `noseRadii` is the upper value: a radii quote as it is; a km quote divided by the field's model radius (`magnetosphere.referenceRadiusKm`, Jupiter 71,398 km) for a dipole, else by the cited equatorial radius. The sources go through the same URL alias path, so a page already registered is listed once.
- **Counts:** `npm run data:offline` writes 10 bodies, 222 sources and 10 details files (five new sources).

## Stylized models (M2c.1)

`npm run exhibit` reads the fifteen official rasters and builds ten files in `public/data/solar-system/exhibit/`. The Sun uses its catalogue display colour. Each file records the hashes and retrieval dates of its inputs. The ten files total 418,579 bytes against the 655,360-byte budget. Each model must fit in 65,536 bytes.

`npm run data:offline` checks model hashes, lengths, palette indices, heights and citations before writing the catalogue. It reads the published models directly, so the large raster cache is only needed to rebuild them. The placement tests compare the models with committed 1k imagery and named features. [[2026-11-28-m2c1-stylized-data]]

### M3 pilot replay

`npm run ephemerides -- --only=mimas --offline` rebuilds the Mimas table and check file from the cached JPL Horizons chunks. Only the even grid positions determine its mean orbital plane and ellipse fit. The pipeline compares the quantized result with the original ecliptic positions on odd rows and in three dense windows. It chooses the smallest passing candidate and checks the file and aggregate size budgets before publication. [[2026-12-08-session-m3-pilot]]

### Published M3 ephemerides

`npm run ephemerides` generates eighteen table and check-file pairs. Use `-- --only=deimos,europa --offline` to regenerate selected bodies from matching cached queries. The generator validates each chunk, retries transient failures and stages each pair together. A rerun reuses completed downloads. The harmonic fitter uses alternate fine-grid rows for training, then checks its rounded table against withheld rows, archived positions, dense windows and additional samples near error peaks. Each check file records the query, retrieval date, sample counts, maxima, worst positions and replay samples. The public tables alone count toward the 8 MB limit. [[0013-moon-and-dwarf-planet-positions#Published measurements|Published measurements]]

### Major moon catalogue

`MOON_SPECS` in `pipeline/build/moonSpecs.ts` associates each moon with its parent, NAIF identifiers and fact-sheet row. `majorMoon` in `buildSolarSystem.ts` combines [[NSSDCA satellite fact sheets]], [[JPL satellite physical parameters]], PCK radii and rotation, NASA Science descriptions, and the measured errors from the committed Horizons table. `buildDetails` follows the catalogue. The all-files tests check details and chapter captions for all 34 bodies.

Gazetteer rows keep the stated precision of positions and diameters. A cited sentence retains its qualifiers. Missing interiors remain null. The ten maps and their projection checks are documented in [[USGS moon and dwarf planet mosaics]]. The new Exhibit models carry colour only. Deimos uses its illustrative display colour.

### M3.3 catalogue

`dwarfOrbit` connects each table to its fit report. For five numbered objects the report contains the [[JPL Small-Body Database]] solution that matched the Horizons responses. The independent Pluto centre check uses six separate positions from Horizons target 999. The catalogue build needs all seven table and check pairs.

The physical records combine fact sheets, PCK radii and rotation, the [[NAIF GM DE440]] kernel and quoted NASA descriptions. Missing quantities stay absent. The build order is textures, Exhibit, then catalogue. The Exhibit builder reads the imagery manifest directly. It excludes missing pixels before averaging the four greyscale products. See [[USGS moon and dwarf planet mosaics]].

### M4.1 catalogue

`npm run small-bodies` reads [[JPL Small-Body Database#M4.1 elements and sizes|six numbered records]] and fetches matching [[JPL Horizons#M4.1 geometric vectors|heliocentric vectors]]. `smallBodyFit.ts` fits offsets and tests the reconstructed positions. The generator uses the shared output lock and publishes each table with its check report. A replay uses `-- --offline`.

The normal catalogue build reads the committed reports in `pipeline/reference/small-bodies/`. `pipeline/build/smallBodies.ts` checks each digest, element set, solution, group and worst sample. It uses solar GM for the orbit line and the cited diameter for the display sphere. Both styles have an illustrative colour. No texture download is needed for the six additions. [[0014-small-body-orbit-corrections]]

## M4.2 products

The seven M4 orbit fits include [[2026-12-16-m4-2-small-body-products#Ryugu|Ryugu]]. New bodies without maps can now enter the Exhibit build before their first catalogue publication. It reads the shared illustrative colour when no current body exists. A mapped product still needs catalogue radii. The index follows catalogue order on both builds.

`npm run shapes` converts [[NAIF asteroid shapes]] independently of the catalogue build. The ignored cache holds the kernels. The checked-in files start with ASCII DSK1 and a little-endian uint32 designation, followed by 24,578 float32 xyz triples in km and 49,152 uint16 index triples, all little-endian. `pipeline/sources/missionShapes.ts` checks SHA-256 and designation before publishing a model reference. No Python dependency is needed to run the app or validate the committed products.

### Hayabusa2

The converter checks each surface ID independently of its centre and frame. Ryugu uses a PDS4 mission kernel with a distinct surface ID. `missionShape` returns the checked model and its sources. The optional `mapsSourceId` points to a separate map guide. It never triggers a raster download. [[NAIF asteroid shapes#Ryugu and Hayabusa2]]

### Eros MSI map

`npm run eros:albedo` uses the same Python environment and the cached 64Q geometry. It verifies a 512Q reference kernel and the detached labels and GeoTIFF for filter 4. HTTP range requests retrieve just those entries from the USGS ZIP. Replay with `-- --offline`. The grid in `public/data/solar-system/shapes/eros-albedo.bin` holds 1,024 × 512 unsigned bytes in north-first row order, east from 0°. The catalogue builder checks the display digest and reads the wavelength from the archived ISIS label. [[NAIF asteroid shapes#Eros near-infrared layer]]

## Populations (M5)

`npm run populations` runs `scripts/fetchPopulations.ts`: `sources/sbdbQuery.ts` builds and parses the requests, `build/populations.ts` applies the rules, turns Horizons states into comet ellipses, encodes the orbits and names and measures the error. `npm run data` adds the source entry from the index. [[JPL SBDB Query API]]

## Spacecraft (M6)

`npm run spacecraft` runs `scripts/fetchSpacecraft.ts`. It reads the seven missions, their moments and quotes from `reference/spacecraft.json`, checks every quote against its page, and asks Horizons for positions through its file API, up to 3,000 dates at a time. `build/spacecraft.ts` plans the parts of each path and halves an interval until the curve through its ends fits the middle. Replies are cached under the page's edition, so a rerun is quick and a new edition is fetched again. Dates the builder never used go into `reference/spacecraft-check.json`, and the tests compare the committed files with them. [[JPL Horizons#M6 spacecraft]]

`npm run spacecraft:models` runs `scripts/buildSpacecraftModels.ts`. It takes NASA's files at one commit, checks their digests, measures the part whose size NASA publishes, and stops above 5% difference. Each model is then put in metres, centred, turned with its front along +Z, joined into few parts and packed with meshopt. New Horizons is assembled from NASA's three parts for 3D printing. Only Huygens stays a separate part, so that it can leave. `npm run spacecraft` copies the results into the index. [[NASA 3D Resources]]
