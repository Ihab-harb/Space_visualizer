# Curated references

Some detail values (interior layers, missions, discovery) cannot be parsed from a table. They are curated by hand from NASA pages and stored in this folder. Every value carries the exact sentence it came from, and the build checks that sentence against the fetched page.

Types and checks live in `pipeline/sources/quotedReference.ts`.

## Files

- `dwarf-facts.json` keeps complete NASA Science sentences for seven descriptions and the physical and orbital values for Eris, Haumea and Makemake. `pipeline/sources/dwarfFacts.ts` checks them against the pages in `pipeline/build/dwarfSpecs.ts`. SI mass estimates cite both DE440 GM and JPL’s value of G.

- `horizons-pluto-centre.json` holds six Sun-relative positions for Pluto’s centre (999). Run `node --import tsx pipeline/scripts/fetchPlutoCentre.ts` to refresh or add `--offline` to replay the cached response. Compare these with the Pluto system barycentre (9) corrected for Charon’s share. Keep the reference independent of the table fit.

- `interiors.json` is an `InteriorsFile`: `sources` plus `bodies[bodyId].layers`. A body may also carry `magneticField: { sourceId, quote, text }` (used for the Moon, whose Planetary Fact Sheet row says only "No", and for the major moons): a sentence from a registered page, shown in the Magnetic field section. The build checks the quote like any other; without it the field comes from the catalogue fact or the fact sheet, and a major moon shows "not stated". Only the Moon and the major moons may carry it: on a planet or the Sun the build fails, since their field comes from the fact sheet. For the major moons it is kept to Ganymede's own field and the induced fields of Europa and Callisto (ruling, Call 13). A major moon may also carry `atmosphere: { kind: 'atmosphere' | 'exosphere', sourceId, quote }`: a sentence that says the moon has one. The build shows the sentence as the atmosphere's note, with no gas list and no numbers; it fails if a planet, the Sun or the Moon carries one. An empty `layers` array means no interior is shown.
- `missions.json` is a `MissionsFile`: `sources` plus `bodies[bodyId] = { discovery, missions }`.
- `landmarks.json` is a `LandmarksFile`: `sources`, `types` and `bodies[bodyId]` (see Landmarks).
- `fields.json` is a `FieldsFile`: `sources` plus `bodies[bodyId]` (see Fields).

Each `sources` entry is `{ id, title, publisher, url, license }` (a paper adds more; see Research papers). Every `sourceId` used in the file must be registered there.

## Rules

1. Official sources only. The source URL's host must be, or be a subdomain of, one of: nasa.gov, usgs.gov, esa.int, jaxa.jp, isro.gov.in, cnsa.gov.cn (list: `OFFICIAL_HOSTS`). That covers NSSDCA, NASA science and mission pages, and the USGS Gazetteer. No Wikipedia, no aggregators, no blogs. Source ids must be unique. If NASA does not state a value, do not record it, except for the paper rule in "Research papers" below.
2. Every recorded number needs a quote: the sentence, copied exactly from the page. Curly quotes, en/em dashes, non-breaking spaces, HTML entities and case do not matter; any other difference does. A quote must be at least 6 words long (composition and discovery quotes too); a bare phrase is not evidence.
3. Every recorded number must appear in its own quote. Check what the sentence actually says rather than what you remember.
4. Kilometres, not miles. Interior radii and depths are checked as kilometres (a number followed by `km`, `kilometer(s)` or `kilometre(s)`), or as percent for `from: 'percent'`. A range counts for its first number when the second carries the unit: `1,650-1,675 km`, `between 1,650 and 1,675 km`, `1650 to 1675 kilometers`. The range is read only when it is clearly one: a dash needs the first number not to follow a name or hyphen (so `Apollo 11 - 3,400 km` gives only 3400); `and` needs `between` before it; `to` needs `from` or `between` before it, or a first number that does not follow a name. Table rows count too: numbers directly after a `(km)` label (whitespace and `*` footnote marks only between them) are kilometres, so `Core radius (km) 3485` gives 3485 and `Core radius (km) 1830 ** 3485` gives both; a number after other words does not count. Use a quote with at least 6 words (for example include the row above it). Squared and cubed units (`km²`, `km^3`) and `km/s` are not kilometres.
5. "About" and notes: `about: true` on a bound needs a word like about, approximately, roughly, nearly or around (or `~`) in its quote. A `note` must appear word for word in its quote. Both are shown beside the number, so the sentence must say them.
6. The miles-first trap: in "a core about 2,100 miles (3,400 km) wide", 3400 passes and 2100 fails. Record 3400. Quote the sentence that has the kilometre figure; if the page gives only miles, the value cannot be recorded.
7. Radii versus diameters: the page often gives a diameter. Do not halve it yourself. Record a value only if a number in the quote is the radius or depth you store, or quote a different sentence that states it.
8. Dates are ISO (`YYYY-MM-DD`) in the data and must appear in a quote as a day-level date: `November 28, 1964`, `Nov. 28, 1964`, `28 November 1964`, `1964-11-28` (ordinal days such as `July 14th, 1965` also work). A number that follows a name is not a day: `Voyager 2 August 1977` does not state 2 August. Month and year alone (`July 1965`) never matches. One exception: the launch date of a mission whose outcome is `planned` and which the source gives only as a year is stored as `YYYY-01-01`; it matches on the bare year, provided no month sits beside that year in the quote. Arrival, end and discovery dates always need a day.
9. A value of 0 needs no quote number: a depth of 0 at the surface, or an inner radius of 0 at the centre.

## Lines that read like a name

A day-first date after "Name N - " (for example `Chang'e 4 - 7 December 2018` on the NSSDCA lunar timeline) reads to the date check as part of the name. List the full line as one quote and the part from the date on (`7 December 2018 - CNSA (China) Lunar Farside Lander and Rover`) as a second quote; both are on the page. The build enforces this: a quote that starts with a day-first date must be the end of another quote of the same mission, or carry that quote on so that the two read as one passage of the page. On its own, such a line could belong to any mission on a list page.

## Layers

`from` says what the numbers mean: `radius` (km from the centre), `depth` (km below the surface) or `percent` (percent of the body's radius, from the centre). Write the outermost layer with `from: 'depth'` and outer depth 0; the build converts depths to radii using the body's cited mean radius. A bound may carry its own `from` (`radius`, `depth` or `percent`) that overrides the layer's for that bound, for example a mantle whose outer bound is a depth and whose inner bound is a core radius; the layer-level `from` is then the outer bound's. Consecutive layers may differ at their shared boundary by up to max(40 km, 0.5% of the body radius). Set `uncertain: true` for layers the source hedges. `sizeKind` and `estimate` are optional (see Research papers). `composition` is `null` or `{ sourceId, quote, text }`, where the quote is on the page. A layer may also carry `stateSource` (`{ sourceId, quote }`, a sentence on a registered page that states the layer's state); the state is then shown with that citation, and without it the state is shown uncited. The drawer prints each bound in its own `from` with the numbers as written here, so a layer stated as 25 percent shows "25 %", never a derived kilometre figure.

A layer may carry `gradual: { sourceId, quote }`: a sentence that says the layer's outer boundary has no sharp edge (a dilute or diffuse core). The build checks it like any quote (on the page, at least 6 words), and the quote must contain one of `GRADUAL_WORDS` (gradual, dilute, diffuse, fuzzy, no clear separation, no sharp). The outermost layer may not carry it: its outer edge is the surface. The built layer keeps only `gradual: { sourceId }`, and the cutaway draws that boundary as an illustrative soft band with no line (the layer card says so). Jupiter's dilute core and Saturn's diffuse core use it.

The build also writes `interior.radiusKm` (`{ value, sourceId }`): the mean radius it converted depth and percent bounds with (the planet's fact sheet; the catalogue's cited radius for the Sun and the Moon). The depth ruler in Explore uses it for the centre and for depths it derives from radius or percent bounds.

## Research papers

Where no official source gives a number (the interiors of Venus and the giant planets), a value may come from a peer-reviewed paper. The decision and reasons are in `Space_visualizer/Decisions/0009-peer-reviewed-papers-for-estimates.md`.

1. Order of preference: an official source with a number, then an official source that names the layer plus a paper for its size, then a paper alone.
2. A paper source is `{ id, title, publisher, url, license, kind: "paper", doi, journal, quoteUrl? }`. `doi` is required (`10.xxxx/...`) and `url` must be `https://doi.org/<doi>`. `journal` must be one of `TRUSTED_JOURNALS`, by canonical title (Nature, Science, Nature Astronomy, Journal of Geophysical Research: Planets, Geophysical Research Letters, Icarus, The Planetary Science Journal, Astronomy & Astrophysics, The Astrophysical Journal, Annual Review of Earth and Planetary Sciences, Space Science Reviews) or a known alias (for example `JGR Planets`, `A&A`, `ApJ`, `PSJ`; case does not matter). `publisher` must equal the canonical title. `url` and `quoteUrl` must use https. Use `license: "Peer-reviewed article; quoted under fair use"`. `doi`, `journal` and `quoteUrl` are for paper sources only. They stay in this folder; the registered source in `sources.json` has the usual five fields.
3. The quote check runs on `quoteUrl` when given, else on the DOI page. `quoteUrl` must be an open copy of the same paper on `arxiv.org`, `ncbi.nlm.nih.gov` (PubMed Central) or `ui.adsabs.harvard.edu` (`OPEN_COPY_HOSTS`). It must be the published or accepted version of that paper. The host check cannot prove this, so the curator must. The pipeline fetches that page into the cache as `ref-<sourceId>.html`. If no copy can be fetched, do not use the value.
4. Quotes and numbers follow the same rules as above (exact sentence, at least 6 words, the number in the quote). A fraction of the radius is a `percent` bound; write the paper's own numbers and the build converts them with the cited mean radius, as for any percent bound. A range stays a range (`min` and `max`), and a dilute or gradual transition is a layer whose bound is a range.
5. Any layer that cites a paper source anywhere (a bound, `stateSource`, `composition` or `gradual`) must have `estimate: true`, or the check fails. In addition, a layer with a bound from a paper must have `sizeKind: "estimate"`, and `sizeKind: "estimate"` needs at least one bound from a paper (so a layer with an official size and only a paper state or composition has `estimate: true` and no `sizeKind`).
6. Illustrative size: if no acceptable number is found, write the layer with `sizeKind: "illustrative"` and no `outer` or `inner`. Layers in a run without bounds share the room evenly between the cited layer above and the cited layer below (the whole radius if none, so an interior of only illustrative layers is allowed). The check fails an illustrative layer with no room between its neighbours. It shows no number.
7. Do not use a preprint that was never published, a press release, an encyclopaedia or an aggregator.

### Documented exceptions

Shah et al. 2022 (Venus core): the quoted sentence says "core size 2930-4350 km", not "core radius". The paper's body, Fig. 8 and its "Core radius" table use the same values as a radius, and a diameter that large is impossible for Venus (mean radius 6,051.8 km), so the layer records it as a radius.

## Landmarks

`landmarks.json` curates the well-known named surface features that Explore draws as pins. Types and checks live in `pipeline/sources/landmarks.ts`. The general rules above apply (official hosts, exact sentences of at least 6 words, kilometres).

```
{ "sources": [ ... ],
  "types":  { "<Gazetteer type>": { "meaning", "sourceId", "quote" } },
  "bodies": { "<bodyId>": [ landmark, ... ] } }          // rank order: the order is the order shown
```

- A Gazetteer body (Mercury, Venus, the Moon, Mars and the major moons) lists `{ name, sourceId, quote }`. The name must be an approved Gazetteer feature (exact, case-sensitive, the Gazetteer's clean name). Position, size, type, origin and approval year all come from the Gazetteer row, whatever its size (the 200-feature cut does not apply). The build fails on a name that is not there.
- Any other body (Earth) lists `{ name, sourceId, quote, position, size? }`, plus `type` only for a quoted position. `position` is a names-database record (`{ kind: "names-database", database, recordId }`, plus `area` for GNIS only; read by the build from the fetched record) or numbers stated in a sentence (`{ kind: "quoted", latDeg, lonDegE, sourceId, quote }`). An optional `size` is `{ km, sourceId, quote }` and the km figure must be in the quote. A names-database landmark carries no `type`: the build takes it from the record's own class (GNIS `feature_class`, for example "Valley"; see the table below) and cites it to the names database; an empty class is a build error, and a `type` on such an entry fails the check. A quoted-position landmark has a curated plain-word `type` ("Volcano"), shown without a source number. Earth types get no entry in `types`.
- `types` give the meaning of a Gazetteer feature type, from the Gazetteer's descriptor-terms page. The quote must contain the type and the meaning. A body's details carry only the meanings of the types it uses.

Rules:

1. Two things per landmark: a sentence worth showing (an official page that says something about the feature) and an official position. The sentence never supplies the position unless it states it as numbers.
2. Positions are never read off a map or typed from memory. Each one is the Gazetteer's, a names-database record's, or numbers stated in a quoted sentence. For a quoted position the build runs `parseStatedPosition` on the quote (two numbers, each with a hemisphere letter or word, or a sign after the word latitude or longitude; degrees with optional minutes) and the stored latitude and longitude must equal what it reads. Longitudes are stored 0 to 360 east, so 112.1 W is 247.9.
3. No research papers. A `kind: "paper"` source fails the check ("papers are not allowed for landmarks"). The names databases (below) are position sources only and are never quoted.
4. A landmark name is unique within its body.

### Earth positions from a names database

Decision: `Space_visualizer/Decisions/0010-names-databases-for-earth-positions.md` (the second decision, 2026-11-16, allows other official sources). Code: the registry `NAMES_SOURCES` in `pipeline/sources/namesDatabase.ts`, one entry per database. Details, licences and examples: `Space_visualizer/Data Sources/Earth names databases (GNIS, GNS).md`.

| `database` | Source | Use it for | `recordId` | Type field | Fetched into `pipeline/raw/` |
|---|---|---|---|---|---|
| `gnis` | USGS GNIS | United States, Antarctica | Feature ID, plus `area` | `feature_class` | `names-gnis-<area>.zip` |
| `noaa-volcano` | NOAA NCEI Volcano Locations | volcanoes anywhere | volcano `id` | `morphology` | `names-noaa-volcano-<id>.json` |
| `gebco` | IHO-IOC GEBCO undersea names | undersea features anywhere | `featureId` | `genericTerm` | `names-gebco-<id>.json` |
| `nrcan` | NRCan Canadian Geographical Names | Canada only | the five-letter key | concise code term | `names-nrcan-<key>.csv`, `names-nrcan-concise.json` |
| `linz` | LINZ New Zealand Gazetteer | New Zealand only | `name_id` | `feat_type` | `names-linz-gaz.csv` (the whole file) |
| `ga-cga` | Geoscience Australia, Composite Gazetteer of Australia | Australia only | `id` (`NT_10532`) | `feature`, in sentence case | `names-ga-cga-<id>.json` |
| `gns` | NGA GEOnet Names Server | not in use | | | |

1. Prefer a names-database record; use a quoted position only when no record exists. A position stated for an image (its centre, frame or "Location:" line) is not a position for the place.
2. GNIS: `area` names the staged file that holds the record, the two-letter state or territory code (`AZ`, `HI`) or `Antarctica`. The build fetches `DomesticNames_<area>_Text.zip` (or the Antarctica zip), finds the record by id, and uses its primary point (`prim_lat_dec`, `prim_long_dec`). Only GNIS takes an `area`; on any other database it fails the check.
3. The landmark name must be the record's name, or a name the record lists. Otherwise the build fails with `earth/<name>: record <id> is named <other>`. Only the GNIS Antarctica file lists other names; a GEBCO name is its specific and generic terms together ("Challenger Deep"), with the specific term alone as a listed name. When the landmark matched a listed name, the position text adds `(<database> name: <record name>)`. Names are the database's own: NOAA writes "Fujisan" and "Popocatepetl", NRCan writes Quebec names in French, the Composite Gazetteer writes Western Australian names in capitals ("SHARK BAY").
4. To find a record, search the source by name and check the class and the place (many places share a name: there are dozens of "Crater Lake" records in GNIS; NRCan has a town and a bay called Hudson Bay). For a GNIS stream or valley the primary point is the mouth.
5. A national database is used only for its own country, checked on the record's own territory: an NRCan record needs a province or territory code (72 "Undersea Feature" and 73 "International Waters" fail), a LINZ record needs a New Zealand land district (Ross Dependency and undersea records have none), a Composite Gazetteer record needs a state or mainland territory authority (NSW, VIC, QLD, SA, WA, TAS, NT, ACT; the Antarctic `AAD` and hydrographic `AHO` records fail). Message: `earth/<name>: record <id> is outside <country> (territory "<code>"); a national names database is used only for its own country`.
6. The record's cited source must be on its own database's host (`usgs.gov`, `noaa.gov`, `gebco.net`, `natural-resources.canada.ca`, `linz.govt.nz`, `ga.gov.au`). `POSITION_HOSTS` is the official hosts plus these; the extra hosts are never accepted for a quoted sentence.
7. The point is stored with the record's own digits as `text` (`60.0, -86.0`); the card shows it with degree signs and hemisphere letters.
8. The NGA GEOnet Names Server (`database: "gns"`) is not in use: it could not be reached when Earth's landmarks were built, so a `gns` position fails the check. An unknown `database` fails the check too.
9. Adding a source: an entry in `NAMES_SOURCES` (its `SourceSpec`, host, coverage, `country` if national, `files`, `read`), a fetched record as a fixture in `pipeline/fixtures/`, tests that read it, and a section in the data-source note. The source must meet the rule in decision 0010 (an official agency or intergovernmental body, fetchable with no key, licence allowing use with attribution).

The build checks a landmark's quote like any other, and `npm run data:offline` fails on any problem. The check is `verifyLandmarks`; its messages look like `mars/Olympus Mons: quote not on page of <sourceId>: "..."`.

## Adding an entry

1. Find the NASA page. Add it to the file's `sources` if it is not there (stable URL, publisher, license).
2. Make sure its HTML is in the page cache, then copy the sentence verbatim.
3. Add the layer or mission with its numbers and dates. Mission `quotes` must together contain the launch date and, when set, the arrival and end dates.
4. Run the check (below) and fix everything it reports.

## Running the check

The build step that loads these files calls `verifyInteriors` and `verifyMissions` with the cached page text, so `npm run data:offline` fails on any problem. To run only the unit tests, use `npx vitest run pipeline/sources/quotedReference.test.ts`.

`verifyInteriors` and `verifyMissions` return a list of problems, one string each, for example:

- `mars/core outer.min: 2100 km not in quote: "..."`
- `mars/mariner-4: arrival 1965-07-15 not in any quote`
- `quote not on page of <sourceId>`, `quote too short (3 words)`, `source <sourceId> is not registered`, `source <id> is not on an official host: <host>`, `duplicate source id <id>`

An empty list means every quote is on its page and every number and date is in its quote. The build fails otherwise.

## Time zones in mission dates

Mission dates follow the cited page's own convention, which is US local time on some NASA pages and UT on others. Prefer the UT date only when the page states the UT date with its year in a form the date check accepts; otherwise record the page's main date (often US local time) and keep the quote that states it. Example of the otherwise case: the Mariner 4 page gives the flyby as July 14, 1965 (EDT) and the UT form only as "[01:00:57 UT July 15]", without a year, so the arrival is recorded as 1965-07-14 (UT was July 15). Do not convert dates yourself: the recorded date must appear in the quote.

### A common name for a names-database landmark
A landmark may be shown under the name its quoted page uses, when the names database writes the name another way ("Mount Fuji" against "Fujisan"). Put the common name in `"name"` and the record's own name in the position's `"recordName"`. The build fails unless `recordName` is exactly the fetched record's name and the common name is on the quoted page. The card shows both names.

## Fields

`fields.json` curates what the Fields view (key 4) says beyond the fact sheet: the magnetopause distance, an aurora sentence, the auroral latitude and, for Mars, a note on its crustal magnetism. Types and checks live in `pipeline/sources/fields.ts` (`verifyFields`). The general rules above apply (official hosts, exact sentences of at least 6 words). No research papers: a `kind: "paper"` source fails the check.

```
{ "sources": [ ... ],
  "bodies": { "<bodyId>": { "magnetopause"?, "aurora"?, "auroraLatitude"?, "note"? } } }
```

- `magnetopause`: `{ sourceId, quote, from, to?, unit: "radii" | "km" }`. `from` and `to` are the numbers in the quote, in its own unit. The checks read `radii` as "N radii" or "N to M times the radius of ...", and `km` as kilometres (number words one to twenty and "million" count: "three to seven million kilometers" is 3,000,000 and 7,000,000). `to` may not be below `from`. The build stores the upper value as `noseRadii`: a radii quote as it is; a km quote divided by the field's model radius (the fact sheet's cited reference radius) when the field is a dipole, otherwise by the body's cited equatorial radius.
- `aurora`: `{ sourceId, quote }`, a sentence that says the body has aurora.
- `auroraLatitude`: `{ sourceId, quote, from, to? }`, in degrees, read next to "degree(s)" or "°". Only with an `aurora`. The build requires 0 < latitude <= 90.
- `note`: `{ sourceId, quote }`, a plain sentence shown as it is.
- An absent key means no official sentence states it; the built `fields` part is then `null`. Every body has a `fields` object in its details file, all null where nothing is known. Saturn, Uranus, Neptune and Mercury have no magnetopause sentence on an official page, so none is recorded (ruling 2026-11-19).
- A source may reuse an id and URL already registered in `interiors.json` (the same page is listed once).

## Spacecraft models

`spacecraft-models.json` lists NASA's 3D models. `npm run spacecraft:models` checks it and writes `spacecraft-models-built.json`. Do not edit the second file by hand.

- `commit` is the version of the NASA 3D Resources repository. Each file has its SHA-256 digest. A file that differs stops the build.
- `size` is one published size with its quote. The model must match it within 5%.
- `readByHand` is the date a person compared the quote with the page. It is only for a PDF, which the check cannot read.
- `released` names a part that left the spacecraft, with the date and its quote.
- `facing` and `coloursIllustrative` are ours, not NASA's. The card says so.
