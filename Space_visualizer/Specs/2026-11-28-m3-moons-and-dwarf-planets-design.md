---
title: M3 Moons and dwarf planets — Design Spec
date: 2026-11-28
status: written on the builder's judgement (the user, 2026-11-28: the next ten steps "should have a plan of implementation ready"); for the user to read
amends: "[[2026-10-04-m2-cinematic-and-rich-bodies-design]]"
milestone: M3
tags: [spec, m3, moons, dwarf-planets, views]
---

# M3 Moons and dwarf planets — Design Spec

Back to [[Home]] · Program: [[2026-11-27-next-ten-steps]] (Steps 6 to 9) · Milestones: M2 spec §3 ([[2026-10-04-m2-cinematic-and-rich-bodies-design]]) · First plan: [[2026-11-28-m3-0-foundations]] · Decision: [[0013-moon-and-dwarf-planet-positions]] · Handbook: [[Rules]], [[Code quality and requirements]]

## 1. Intent
The M2 spec §3 gives M3 as "dwarf planets, major moons, top-down, from-body and fly views, layers, search". The M1 spec defined the major moons as "all moons of planets and dwarf planets with mean radius ≥ 150 km, plus Phobos and Deimos". The program plan proposes a shorter list and splits M3 into a design step and three build steps.

**How this spec was made:** the user asked (2026-11-28) for the next steps to have their plans ready before they are built. There was no brainstorming round. Every choice here is the builder's call, and §17 lists them. The source checks and the position trials in §5 and §16 were done for this spec on 2026-11-28.

**The split** (the dispatch of 2026-11-28 amends program Step 6, which was design only):

| Step | Section | Branch | Stacks on | What |
|---|---|---|---|---|
| 6 | **M3.0 Foundations** | `m3-0-foundations` | `m2c3-exhibit-staging` | The position pipeline for every M3 body, with a measured accuracy each; the catalogue and schema changes a moon needs; the floating-origin and depth checks for far bodies; the source notes and ADRs. No new body is drawn yet. |
| 7 | **M3.1 Views and search** | `m3-1-views-search` | `m3-0-foundations` | Top-down, from-body and fly views; a search box over every body and landmark; a layers panel. |
| 8 | **M3.2 Major moons** | `m3-2-major-moons` | `m3-1-views-search` | The eleven moons of §3, with facts, details, imagery, Explore and chapters. |
| 9 | **M3.3 Dwarf planets** | `m3-3-dwarf-planets` | `m3-2-major-moons` | Pluto with Charon, Ceres, Vesta, Eris, Makemake and Haumea; far orbit lines; the top-down view frames the Kuiper belt. M3 is complete after it. |

Only the M3.0 plan is written now (the user, 2026-11-28: draft the first five steps only). The M3.1 to M3.3 plans are written from this spec when their steps start.

**Success criteria for M3 as a whole**
- Every body in §3 is drawn where JPL Horizons puts it, within its measured error, and the drawer shows that error.
- Every body has a cited drawer, and the Explore and chapter code works for it with no special case (the all-files tests cover the new files as they are).
- Each body has an official map, or a placeholder that says there is none.
- The three new views and search work by mouse, keyboard and touch, with reduced-motion paths and phone layouts.
- Old links keep their meaning. Auto still settles at Medium in the Earth view, Explore and chapters (the H1 numbers).

## 2. Goals, non-goals, anti-goals
**Goals**
- Eleven moons of the planets, plus Charon, Pluto, Ceres, Vesta, Eris, Makemake and Haumea (§3).
- A position for each from JPL Horizons, compressed and measured ([[0013-moon-and-dwarf-planet-positions]]).
- One body model: a moon is a `Body` with a parent and a position relative to its parent; its details use the M2b.1 schema as it is.
- Views to see the systems: top-down for the layout, from-body for the sky, fly for free movement.
- Search over every body and landmark, and a layers panel.

**Non-goals**
- The other moons of 150 km or more (Tethys, Dione, Rhea, the five large moons of Uranus, Proteus, Nereid) and the dwarf planets' small moons. They follow the same path later (§15).
- Terrain (displaced surfaces). Maps are colour; relief stays a normal map where an official DEM exists.
- Rings for the dwarf planets (Haumea's ring), and the irregular shapes of small moons beyond a triaxial ellipsoid.
- Positions outside 1800 to 2051 for the new bodies.

**Anti-goals (a failure even if it works)**
- A body placed by a model whose error is not measured and shown.
- A map, shape or colour presented as official when it is not.
- A per-body `if` in the drawer, Explore or chapters.
- A moon drawn inside its parent's inflated sphere, or labels that bury the planets.
- A new view that cannot be left with Esc, or that traps the keyboard.

## 3. The bodies
| Body | Category | Parent | NAIF id | Horizons command, centre | Section | Map (§7) |
|---|---|---|---|---|---|---|
| Phobos | moon | Mars | 401 | `401`, `500@499` | M3.2 | Viking mosaic |
| Deimos | moon | Mars | 402 | `402`, `500@499` | M3.2 | placeholder |
| Io | moon | Jupiter | 501 | `501`, `500@599` | M3.2 | Galileo and Voyager colour |
| Europa | moon | Jupiter | 502 | `502`, `500@599` | M3.2 | Galileo and Voyager |
| Ganymede | moon | Jupiter | 503 | `503`, `500@599` | M3.2 | Galileo and Voyager colour |
| Callisto | moon | Jupiter | 504 | `504`, `500@599` | M3.2 | Galileo and Voyager |
| Mimas | moon | Saturn | 601 | `601`, `500@699` | M3.2 | Cassini (to check) |
| Enceladus | moon | Saturn | 602 | `602`, `500@699` | M3.2 | Cassini ISS |
| Titan | moon | Saturn | 606 | `606`, `500@699` | M3.2 | Cassini ISS (near-infrared) |
| Iapetus | moon | Saturn | 608 | `608`, `500@699` | M3.2 | Cassini and Voyager |
| Triton | moon | Neptune | 801 | `801`, `500@899` | M3.2 | Voyager 2 (part global) |
| Pluto | dwarf-planet | Sun | 999 | barycentre `9`, `500@10` (the table file is `pluto.json` with `bodyId: 'pluto'`) | M3.3 | New Horizons |
| Charon | moon | Pluto | 901 | `901`, `500@999` | M3.3 | New Horizons |
| Ceres | dwarf-planet | Sun | 2000001 | `1;`, `500@10` | M3.3 | Dawn |
| Vesta | asteroid | Sun | 2000004 | `4;`, `500@10` | M3.3 | Dawn |
| Eris | dwarf-planet | Sun | 20136199 | `136199;`, `500@10` | M3.3 | placeholder |
| Makemake | dwarf-planet | Sun | 20136472 | `136472;`, `500@10` | M3.3 | placeholder |
| Haumea | dwarf-planet | Sun | 20136108 | `136108;`, `500@10` | M3.3 | placeholder |

- **The list is the program plan's, kept** *(my call)*. It has the four Galilean moons, the largest moon of Saturn and the three most studied by Cassini, Neptune's Triton, both moons of Mars, and the five IAU dwarf planets.
- **Vesta is an asteroid, not a dwarf planet.** It stays in M3.3 because Dawn mapped it like Ceres. Its category is `asteroid`, so the interface never calls it a dwarf planet *(my call)*.
- **Charon is a moon of Pluto**, so it comes with Pluto in M3.3, as the dispatch says.
- The NAIF ids of the small bodies are the SPK ids (2000001, 20136199 and so on); PCK00011 uses 2000001 and 2000004 for Ceres and Vesta. The plan records which id each table uses.

## 4. Approaches
- **A. Foundations first, then views, then bodies (chosen).** M3.0 builds and measures every position, and the schema, before any body is drawn. M3.1 builds the views on today's bodies. M3.2 and M3.3 then add data and look work only. Each step is testable on its own, and a position problem is found before any look work rests on it.
- B. One step per body group, each with its own positions and views. Simpler to describe, but the position format and the barycentre rule would be built twice, and the views would wait for the moons.
- C. Views and search last. The moons would arrive with no top-down view to check their layout, and search would be written for a catalogue it never saw grow.

## 5. Positions
The decision and the trials are in [[0013-moon-and-dwarf-planet-positions]]. In short:

### 5.1 Two table formats, both compressions of Horizons
- **Moons: ellipse segments** (new). The table is a run of equal segments. Each segment holds one precessing ellipse in the ecliptic J2000 frame about the parent's centre: semi-major axis, eccentricity, inclination, the node and its rate, the longitude of periapsis and its rate, and the mean longitude with its rate and its acceleration. The time is measured from the segment's middle. The position is the Kepler ellipse at that time.
- **Sun-orbiting bodies: Chebyshev**, the 0008 format, centred on the Sun (`centreId: 'sun'`). The Pluto system barycentre has its own table; Pluto's centre is derived (§5.4).
- The Moon keeps its table, its fallback and its numbers ([[0008-moon-chebyshev-table]]).

### 5.2 Targets, fixed before the fit
- **Moons:** the maximum held-out error is at most 1 arcminute as seen from the parent's centre, or 5 km, whichever is larger. The semi-major axis in that rule is the JPL mean-elements `a` of each moon, so every target is a fixed number now, before any fit runs:

  | Body | a (km, JPL mean elements) | Target (km) |
  |---|---|---|
  | Phobos | 9,375 | 5.0 |
  | Deimos | 23,457 | 6.8 |
  | Io | 421,800 | 122.7 |
  | Europa | 671,100 | 195.2 |
  | Ganymede | 1,070,400 | 311.4 |
  | Callisto | 1,882,700 | 547.7 |
  | Mimas | 186,000 | 54.1 |
  | Enceladus | 238,400 | 69.3 |
  | Titan | 1,221,900 | 355.4 |
  | Iapetus | 3,561,700 | 1,036.1 |
  | Triton | 354,800 | 103.2 |
  | Charon | 19,600 | 5.7 |

- **Why 1 arcminute:** it is about the finest detail an eye resolves. At that error a moon's place seen from its parent, or its shadow on the parent (Io: 123 km on a 71,492 km Jupiter, 0.17 % of the radius), cannot be told from the true one in any view the app has. The 5 km floor keeps Phobos (1 arcminute is 2.7 km) within half its own 11 km mean radius without a table several times larger.
- **Sun-orbiting bodies:** at most 1 km.
- **The choice:** for each body the pipeline tries a fixed list of settings and keeps the **smallest file that meets the target**. A trial that does not converge is recorded as a miss (an infinite error), not an abort.
- **When every setting misses** (the ladder, in order):
  1. Finer ellipse segments from the same samples: 4 periods, then 2 periods (only where a segment still has at least 6 fitted samples; Phobos stops at 4).
  2. For the slower moons (Ganymede, Callisto, Titan, Iapetus, Triton, Charon): a Chebyshev table as for the Moon (segments of half and one period, degree 10 and 12), from a second fetch at a sixty-fourth of a period.
  3. **Last resort: stop the step and ask the user,** with the measured numbers. The choices to offer: accept the measured figure (shown in the drawer), or a shorter span for that moon, marked out of range outside it.

  A miss over 3 times the target stops at once, at whatever rung. **The data test fails on any miss** the user has not accepted.
- **Sizes, from the format** (10 numbers, about 130 bytes, per ellipse segment; 251 years): Phobos 2.3 MB at 16 periods and 4.7 MB at 8; Mimas 0.8 MB, Deimos 0.6 MB, Enceladus 0.5 MB and Io 0.4 MB at 16 periods; every other moon under 0.3 MB; each Sun-orbiting table 0.1 to 0.6 MB. The expected total is about 6 to 7.5 MB. **The budget is 8 MB for the eighteen files.** Phobos is expected over the 1.5 MB per-file line; that is a ruling, as in 0008 (accuracy wins). Another file over 1.5 MB, or a total over 8 MB, is also a ruling.

### 5.3 Span and dates outside it
- Every new table starts at **1800-01-04 00:00 TDB** (JD 2378499.5) and covers **at least 2051-01-01 00:00 TDB** (JD 2470172.5). Horizons has no Pluto or Charon before 1800-01-03 and no Triton before 1800-01-02.
- **The last segment is whole.** The span (91,673 days) is not a multiple of any segment length, so the last segment runs past 2051-01-01. The pipeline fetches Horizons rows to the end of the longest trial's last segment, as the Moon script does, so the last segment has as many samples as the others and the whole stored range is measured. The table's range is what it stores (start plus segments times length).
- **Outside its table a new body is not drawn** (the M1 spec rule for `table` bodies, §4.5 and §8). Its position is its parent's (or the Sun's) so the camera has somewhere to go, and its state says so (`tableId: 'none'`). The label, the orbit line and the body hide. The header and drawer say "Position known from 1800 to 2051 only". The status bar reads out of range, as for the Moon today.
- The status bar rule is unchanged: any table body outside its table makes it read out of range. The tables share the start and end within one segment, so the status changes for every body at nearly the same time (between 1800-01-01 and 1800-01-04 only the Moon is in range).

### 5.4 Barycentres
- A planet whose own position is a **system barycentre** (the JPL approximate elements are measured against the Horizons system barycentres, [[0004-measured-accuracy]]) is drawn at the barycentre minus the sum, over its modelled moons, of each moon's mass ratio times its offset. A moon's mass ratio is its GM over the system GM, both from [[NAIF GM DE440]] (`BODY501_GM` over `BODY5_GM` and so on).
- Earth already does this with one moon; the rule becomes general, so a parent with four moons is shifted once, by the sum (carry-over row 150).
- Pluto: the table is the Pluto system barycentre; Pluto is drawn at the barycentre minus Charon's mass ratio (`BODY901_GM` over `BODY9_GM`, 105.88 / 975.5 = 0.1085) times Charon's offset, about 2,130 km. Pluto's small moons are not modelled; their share of the mass is under 0.001 % (`BODY9_GM` is 975.5 against 869.61 + 105.88).
- A moon outside its table adds no shift; its parent sits at the barycentre.
- The planets' own `represents` becomes `system-barycentre` in M3.2, when their moons arrive (Earth keeps `earth-moon-barycenter`).

### 5.5 Orbit lines
- **A moon:** its segment's ellipse at the date, one revolution, starting at the moon. It is exact for the model and needs no sampling.
- **A Sun-orbiting body:** the osculating ellipse from the table's position and velocity at the date, with the Sun's GM (`BODY10_GM`). Eris takes 557 years to go round, longer than the table, so a sampled path is not possible. The drawer says the line is the orbit at this date.
- The Moon keeps its sampled path.

### 5.6 Accuracy in the app
- Each table's check file holds two summaries: the held-out samples and three dense windows (§5.7). The body's `horizonsCheck` combines them: the sample count is the sum of both counts, and each maximum (distance, and angle seen from the centre) is the larger of the two. M3.0 provides the function that does this; M3.2 and M3.3 call it when they add each body.
- The drawer shows it for the body, in the same sentence form as the Moon's ("1800–2051: JPL Horizons, fitted as precessing ellipses. Measured against Horizons at <n> times: up to <x> km and <y>″ as seen from <parent>'s centre."). A second line says what the figure is: "This is the error of the app against JPL Horizons, not against the sky."
- **Small bodies (M3.3):** Ceres, Vesta, Eris, Makemake and Haumea come from Horizons small-body solutions fitted to their observations (Eris is solution "JPL#103"). For them the drawer adds the solution's own uncertainty from the JPL Small-Body Database (its condition code and the span of observations), so the 1 km fit figure is never read as the body's real accuracy.
- A parent shifted by its moons gets a `centreCheck` against the Horizons body centre (599, 699, 899, 999) at the reference dates inside 1800 to 2050 (M3.2 and M3.3). Earth's radial-only `centreCheck` (carry-over row 154) is put right then.

### 5.7 Sampling and the download
- Moons: one fetch per moon of positions relative to the parent's centre at a fixed step: a sixth of the orbital period, rounded down to whole minutes, and never under 120 minutes. Even samples are fitted and odd samples held out. Three dense windows (two periods long, at a hundredth of a period) start at JD 2385000.5, 2433282.5 and 2461317.5 (the M1 reference dates inside the span) and catch peaks the sparse samples miss. One state vector (position and velocity) at the start gives the fitter its first guess.
- Sun-orbiting bodies: 2-day steps for all six, fitted on even samples (4 days apart) and held out on odd. Every trial then has at least degree + 1 fitted samples in every segment (64 days at degree 10 has 16); a test checks this for every trial of every body.
- About 3.6 million rows in all (3.3 million for the moons), about 400 MB in `pipeline/raw/`.
- **The download can resume.** Each chunk is its own cache file. A chunk already cached from the same URL is used without asking the network, so a rerun after a failure fetches only the missing chunks. An answer that is an error or too short is never cached. `--offline` rebuilds from the cache.
- **Politeness:** one request at a time, 400 ms apart. HTTP 429 and 503 (and other 5xx answers and timeouts) are retried after the `Retry-After` time when the answer gives one, otherwise after 5, 10, 20, 40, 80 and 160 seconds; after six retries the run stops and names the chunk. One real chunk of 20,000 rows is tried in the pilot before the full run.

## 6. Catalogue and schema
- **A moon is a `Body`** with `category: 'moon'`, `parentId` set to its planet (or Pluto) and a `satellite` orbit (relative to its parent's centre, ecliptic J2000, km). This is the Moon's model.
- **The `satellite` orbit gains** a table `kind` (`chebyshev`, the default, or `ellipse-segments`) and a nullable `meanElements` (null means the body is not drawn outside its table).
- **A new `table` orbit** for a Sun-orbiting body: the table file and its range and check, what it represents (`body` or `system-barycentre`), and the GM used for the osculating orbit line. A table file's `bodyId` is always the id of the body that owns the orbit, even when the table describes a system barycentre (Pluto's file is `pluto.json`, `bodyId: 'pluto'`).
- **Shape:** `shape` gains an optional `triaxialRadiiKm` for the bodies PCK00011 gives three radii (Phobos 13.0, 11.4, 9.1 km; Deimos 7.8, 6.0, 5.1 km; Vesta). The drawn shape uses it from M3.2; Haumea has no PCK entry and stays a sphere with a note.
- **Rotation:** PCK00011 covers every moon in §3, Pluto, Charon, Ceres and Vesta. Eris, Makemake and Haumea have no rotation model; `rotation` is null for them (the schema allows it), the map is not oriented, and from-body is off for them.
- **Details:** the M2b.1 schema (interior, atmosphere or exosphere, field, missions, discovery, features, landmarks, fields). The [[2026-12-15-session-m3-3-dwarf-planets#Task 6, catalogue and details|December 15 amendment]] adds a cited `reported` discovery account when a source gives no exact day or no agreed discoverer. The new files must pass the all-files tests of details and chapters with no special case. Generic code replaces the Earth-only checks: the header subtitle "Moon of <parent>", km distances for any non-star parent, and the barycentre lines of the drawer (carry-over row 158). The Phase chip stays for the Moon only *(my call: a phase seen from Earth means little for Io)*.
- **Exhibit style:** each new body gets stylized data from the M2c.1 pipeline where it has an official map (and a DEM where one exists), and the M2c "no data" path where it has none, so Exhibit never shows a blank body.

## 7. Imagery
The products were checked in the USGS bucket listing on 2026-11-28 ([[USGS moon and dwarf planet mosaics]]).
- **Official maps:** Io, Europa, Ganymede, Callisto (Galileo and Voyager), Enceladus, Titan, Iapetus (Cassini), Triton (Voyager 2), Phobos (Viking), Pluto and Charon (New Horizons), Ceres and Vesta (Dawn). Mimas has a Cassini archive whose contents M3.2 checks first.
- **Honest notes:** Titan's map is near-infrared through the haze, not what an eye would see; Triton, Pluto and Charon were seen in part, and the filled areas are labelled. A greyscale map shows grey; it is not coloured *(my call)*.
- **Placeholders:** Deimos, Eris, Makemake and Haumea get a plain shaded body in their display colour (the schema already marks every display colour `illustrative`, and the drawer says so) with the drawer line "No official global map of <name> exists. The body is drawn in a plain colour." (Mimas joins them if its archive has no usable global map.)
- **Checks:** each map gets a placement guard (a named feature where the Gazetteer puts it, as in `pipeline/textures/placement.test.ts`) and the M2 budget check. The TIFF reader is hardened with the products that need it (carry-over rows 21 to 23, 160).

## 8. Facts and details
- **Facts:** the NSSDCA fact sheets (Mars Fact Sheet for Phobos and Deimos, the Jovian, Saturnian and Neptunian satellite fact sheets, the Pluto Fact Sheet, the asteroid fact sheet for Ceres and Vesta) and JPL's Planetary Satellite Physical Parameters. Eris, Makemake and Haumea have no NSSDCA sheet; their facts are quoted sentences from their NASA Science pages, each checked by the build like a mission quote.
- **Descriptions:** the NASA Science page of each body (the eleven pages in §16 answered on 2026-11-28; the others are checked when their step adds them).
- **Named features:** the USGS Gazetteer for every body it covers, top 200 by size, as today, with landmarks curated per body.
- **Details:** curated and quoted as in M2b.1 and M2b.3; an interior where an official page or a trusted paper states one (Europa's ocean, Ganymede's field, Enceladus's ocean); `null` where none does.
- **Missions:** Galileo, Juno, Cassini–Huygens, Voyager, New Horizons, Dawn and the Mars missions that imaged Phobos, each quoted.
- The details fixes the carry-over gives to M3 come with this data (rows 112, 118 to 126, 128, 131, 145, 147, 159, 163, 167, 191 to 193, 216, 235, 236, 255).

## 9. Views (M3.1)
Built on today's bodies, so they are ready when the moons arrive. Outside Explore, keys 1 to 5 pick the view (M1 spec §6); Esc goes back to Orbit; Explore keeps its own keys.

| View | Key | URL (`cam=`) | What it does |
|---|---|---|---|
| Orbit | 1 | `orbit` | As today. |
| Follow | 2 | `follow` | As today. |
| Top-down | 3 | `top` | Looks down on the target (the Sun by default) from ecliptic north. Drag pans, the wheel or a pinch zooms, no rotation. Orbit lines are brighter and every body has a label. A "Fit" button frames every drawn orbit around the target. |
| From-body | 4 | `ground` (with `lat=` and `lon=`, degrees, east-positive) | Stands on the target at a latitude and longitude, 2 m above its mean radius, oriented by its rotation model, so the sky turns as it should. Drag (or arrow keys) looks around. The ground near the eye is a fine local cap textured with the body's map, so the horizon is not a facet of the globe mesh. The Sun, the planets and the moons are where the ephemeris puts them. Off for bodies with no solid surface shown (the Sun, the giants, Venus) and with no rotation model. |
| Fly | 5 | `fly` | Free flight. W, A, S, D move, R and V go up and down, the arrow keys or a drag look, Shift goes faster. Speed scales with the distance to the nearest surface. The camera stops at 1.2 radii from any body. Touch: one finger looks, two fingers move forward and back. |

- **Keys:** Q, E, F, X, C and T keep their meaning in every view (W, A, S, D, R and V are free today). In Fly the movement keys do not stop the tour or pause chapters by themselves; leaving Fly does.
- **Reduced motion:** view changes cut; Fly has no easing or inertia; the from-body view does not drift.
- **Phone:** each view has a 390 × 844 layout and an overlap check. Fly shows two on-screen buttons (forward, back) beside the bottom bar.
- **Old links:** without `cam=` the app opens in Orbit, as today. `view=` stays Explore's.
- **Sky guard:** with the from-body view, an end-to-end sky-orientation guard is added (carry-over row 38).

## 10. Search and layers (M3.1)
- **Search:** a box in the header ("Search bodies and places", key `/`). It matches folded names (`foldText`, so "Chang'e" and accents work) of every catalogue body and every landmark, grouped as Sun, Planets, Dwarf planets, Moons, Asteroids, Places. Arrow keys move, Enter picks, Esc closes. A body selects it; a landmark opens Explore on its body's Surface with that feature, as `feature=` does. At most 20 results show.
- **Index:** `npm run data` writes `public/data/solar-system/search.json` (body ids, names, categories, parents; landmark ids, names and bodies). It is small and loads at startup, so search works before any details file loads. A test checks that it lists every catalogue body and every landmark in the details files.
- **Layers:** a Layers group in the control panel: Orbits, Moon orbits, Labels, Pins (Explore Surface), Field lines (Explore Fields), Stars. All are on by default. URL `hide=orbits,labels,…` turns layers off; without it nothing changes.
- **Labels:** with many moons, the declutter is reworked: priority by category (the Sun, planets, dwarf planets, moons), hysteresis, viewport clipping and panels counted as cover (carry-over rows 87 to 90, 157).

## 11. Far bodies: floating origin and depth (M3.0, M3.3)
[[0003-floating-origin-and-log-depth]] holds. M3.0 checks it at the new distances, with numbers:
- **Camera-relative precision:** a body at 100 AU, seen from 1.2 of its radii, is placed to under 1 × 10⁻⁴ of its radius after the float64 to float32 step.
- **Depth:** the logarithmic depth buffer separates a moon from its parent in the views where both are drawn larger than a pixel; the check computes the smallest separation the buffer resolves at each distance (far plane 10¹³ km) and compares it with the closest pair in §3 (Charon and Pluto, 19,600 km).
- **Orbit lines:** a line built relative to the camera passes through its body (its first vertex is the body) at 100 AU, to under 1 × 10⁻⁴ of the body's radius.
- **Range:** the camera's 5 × 10¹¹ km limit and the 10¹³ km far plane cover Eris at aphelion (about 97.5 AU, 1.46 × 10¹⁰ km) and a top-down frame of the Kuiper belt.
M3.3 adds the look checks: Kuiper belt orbit lines in the top-down view, and the bodies' labels at those distances.

## 12. What each step delivers
### M3.0 Foundations (`m3-0-foundations`)
- The ellipse-segment format (schema, evaluator, range), the `table` orbit, the general barycentre rule, `tableId: 'none'` outside a table, and orbit paths for both formats, all in `src/core` with tests.
- `loadCatalog` loads both formats, in parallel, and names the file that fails.
- The pipeline: Horizons position queries for any body and centre, a precessing-ellipse fitter, a body list for the eighteen tables of §3, and `npm run ephemerides` that fetches, fits, measures, picks and writes. The eighteen tables and their check files are committed, and a data test re-measures each against its committed samples, including the worst sample of each summary.
- The floating-origin and depth checks of §11.
- Carry-over rows 150, 153, 155 (the `moon.json` path and the empty-cell parse), 156.
- Source notes and ADRs: [[0013-moon-and-dwarf-planet-positions]], [[USGS moon and dwarf planet mosaics]], and updates to [[JPL Horizons]] and [[NAIF GM DE440]].
- **Done when:** every table meets its fixed target, or the user has accepted its measured figure (§5.2 ladder); the measured accuracy of each is in the plan's Execution record and the ADR; the app is unchanged for today's bodies (all tests and goldens pass).

### M3.1 Views and search (`m3-1-views-search`)
- The three views, the `cam=`, `lat=`, `lon=` and `hide=` parameters, the search box and index, the layers panel, the label rework.
- Carry-over rows 38, 87 to 90, 157, 217, 221 (search is also a keyboard path to the pins).
- **Done when:** each view has end-to-end tests and a golden (one a phone), search finds every catalogue body and landmark, and `npm run perf` holds the H1 numbers.

### M3.2 Major moons (`m3-2-major-moons`)
- The eleven moons: catalogue entries on their tables, facts, details, maps, Exhibit data, the barycentre switch for Mars, Jupiter, Saturn and Neptune with centre checks, readable-scale hiding for many moons, triaxial shapes, moon shadows on the giants (eclipse code already takes the nearest bodies as occluders; carry-over rows 31, 42, 161).
- Goldens: Jupiter's system, Saturn's system (carry-over row 9 on the rings is checked here, and row 43 on Uranus's rings), one Explore and one chapter on a moon, a phone view.
- **Done when:** every moon is drawn at the right place within its measured accuracy, has a cited drawer, passes the all-files tests, and Auto holds the H1 numbers.

### M3.3 Dwarf planets (`m3-3-dwarf-planets`)
- Pluto (with its barycentre shift) and Charon, Ceres, Vesta, Eris, Makemake and Haumea: catalogue entries, facts, details, New Horizons and Dawn maps, placeholders for the other three, osculating orbit lines, the far look checks of §11.
- **Done when:** as M3.2, and the top-down view frames the Kuiper belt bodies. M3 is complete.

## 13. Testing
- **Core:** the ellipse evaluator against a constructed orbit; segment edges and the last instant; the general barycentre rule (one moon, four moons, a moon outside its table); `tableId: 'none'` outside the span; orbit paths through the body; the osculating conic against a known two-body orbit.
- **Pipeline:** the fitter on synthetic precessing, circular and retrograde orbits; the Horizons parser on an error answer and a short chunk; the setting choice; a committed-data test for every table.
- **App:** the loader with both formats, a missing file and a wrong body id; the app unchanged for today's bodies (all unit, end-to-end and golden tests).
- **M3.1 to M3.3:** end-to-end tests and goldens per view, search and body group; `layout.spec.ts` overlap checks on the phone; reduced-motion tests; `npm run perf` per step.

## 14. Performance
- M3.0 draws nothing new. Its per-frame change is `systemState` reusing its map. The plan runs `npm run perf` once to show the H1 numbers hold.
- M3.1 to M3.3 each run `npm run perf` against the H1 numbers: on the dev machine's Intel UHD, Auto settles at Medium in the Earth view, Explore and chapters, and Medium uses at most 14 ms of GPU time with the Sun off screen. Eighteen more bodies, labels and orbit lines are the risk; the readable-scale hiding and the label declutter are the levers.
- Startup: the new tables add about 6 to 7.5 MB (§5.2). M3.2 measures the load; if the first frame comes more than 1 s later than before, the tables load per system when it is first in view.

## 15. Out of scope
The rest of the moons of 150 km or more and the dwarf planets' small moons (a later step on the same path: Tethys, Dione and Rhea already have USGS maps); positions before 1800 or after 2051 for the new bodies; terrain; Haumea's ring and shape model; asteroids and comets beyond Vesta (M4); spacecraft (M6).

## 16. Sources checked on 2026-11-28
- **JPL Horizons API:** answers for every command and centre in §3. "No ephemeris for target "Charon" prior to A.D. 1800-JAN-03", the same for Pluto, and "prior to A.D. 1800-JAN-02" for Triton. Io, Phobos, Titan and Iapetus answered at 1800-01-01; all answered at 2051-01-09. The Pluto barycentre (command `9`) is DE441; Ceres, Vesta, Eris, Makemake and Haumea are small-body solutions (for example "JPL#103" for Eris).
- **JPL Planetary Satellite Mean Elements** (cached page): "Warning! These mean orbital parameters are not intended for ephemeris computation. Accurate ephemerides should be obtained from our Horizons system." Frames: Moon ecliptic; Phobos, Deimos, the Galilean and Saturnian moons Laplace; Triton and Charon equatorial.
- **NAIF GM DE440** (cached kernel): `BODY4_GM`, `BODY5_GM`, `BODY6_GM`, `BODY8_GM`, `BODY9_GM`, `BODY999_GM`, `BODY401_GM` to `BODY402_GM`, `BODY501_GM` to `BODY504_GM`, `BODY601_GM` to `BODY608_GM`, `BODY801_GM`, `BODY901_GM`, `BODY2000001_GM` (Ceres), `BODY2000004_GM` (Vesta), `BODY20136199_GM` (Eris, 1.0989E+3), `BODY20136108_GM` (Haumea, 2.656E+02), `BODY10_GM`. No GM for Makemake. So Eris and Haumea have a cited mass for M3.3.
- **NAIF PCK00011** (cached kernel): radii and prime meridians for 401, 402, 501 to 504, 601, 602, 606, 608, 801, 901, 999, 2000001 and 2000004; none for the other three dwarf planets.
- **USGS mosaics:** see [[USGS moon and dwarf planet mosaics]].
- **NSSDCA:** the Jovian, Saturnian and Neptunian satellite fact sheets, the Pluto Fact Sheet (it names Charon), the asteroid fact sheet (it names Ceres and Vesta) and the Mars Fact Sheet (Phobos 0.31891 d) all answered. Their rows were not read yet.
- **JPL SBDB API:** answers for Eris with its absolute magnitude and rotation period only (no diameter or mass).
- **JPL Planetary Satellite Physical Parameters** (https://ssd.jpl.nasa.gov/sats/phys_par/) answered; rows not read yet.
- **NASA Science pages** for Io, Titan, Phobos, Triton, Charon, Pluto, Ceres, Vesta, Eris, Makemake and Haumea answered.
- **USGS Gazetteer** target pages for Io and Ceres answered.

## 17. My calls, for the user to check
1. **The body list** is the program plan's: eleven moons of the planets, then Pluto, Charon, Ceres, Vesta, Eris, Makemake and Haumea. The rest of the M1 definition (moons of 150 km or more) waits for a later step.
2. **Vesta is labelled an asteroid,** and stays in M3.3 for its Dawn maps.
3. **Moons use fitted precessing ellipses,** not Chebyshev tables or JPL mean elements (the sizes and errors in [[0013-moon-and-dwarf-planet-positions]]).
4. **The moon target is 1 arcminute seen from the parent, or 5 km,** fixed per moon in §5.2; Sun-orbiting bodies 1 km. A miss goes down the ladder of §5.2; the last resort is to ask the user.
5. **Outside 1800 to 2051 the new bodies are not drawn,** with a note; the Moon keeps its fallback.
6. **Every planet with modelled moons is drawn off its system barycentre** by the sum of its moons' shares; for the giants that is at most a few hundred km, far below the approximate elements' own error, and it keeps the rule the same for every parent.
7. **Dwarf planets' orbit lines are osculating ellipses** at the date.
8. **About 400 MB of Horizons rows** are downloaded for M3.0, cached per chunk so a rerun fetches only what is missing.
9. **Views:** keys 3, 4 and 5; `cam=`, `lat=`, `lon=`; from-body off for the Sun, the giants and Venus; Fly on W, A, S, D, R and V.
10. **Search covers bodies and landmarks,** not the 200 Gazetteer features per body (those stay in Explore's list), from a small index built by `npm run data`.
11. **Layers are all on by default; `hide=` turns them off,** so old links are unchanged.
12. **The Phase chip stays for the Moon only.**
13. **Greyscale maps stay grey,** and placeholders say there is no map.
14. **M3.0 commits the eighteen tables before their bodies exist,** so the accuracy of each is known before any look work.

## 18. Amended while building

### Mimas fit plane (December 8, 2026)

Mimas keeps the ten-number precessing ellipse segments in §5.3. Its file adds `fitPole`, a fixed unit vector in ecliptic J2000 coordinates. The fitter sums the cross products of consecutive training positions and normalizes the result. It expresses the training positions and initial velocity in that plane. The x axis is the projection of ecliptic +X onto the plane, using +Y as the reference when the pole is within the `abs(x) > 0.9` threshold. The y axis is the pole crossed with the local x axis. The evaluator rotates the result back into ecliptic J2000 for positions and orbit lines. Files without a pole retain the ecliptic fit frame.

JPL also describes Mimas’s mean elements in a local Laplace plane. The pole used by this fit is estimated from the cached Horizons training vectors. Odd rows and all dense positions stay in their original ecliptic frame for validation. [JPL satellite mean elements](https://ssd.jpl.nasa.gov/sats/elem/)

### Full-span publication (December 10, 2026)

Deimos, Europa and Ganymede use orbital-harmonic segments of 32, 16 and 32 periods respectively. Europa and Ganymede include terms derived from the other Galilean moons' periods. Each satellite path samples one orbital period. Iapetus uses the Chebyshev fallback. Phobos retains its 5 km limit and has a 2,438,099-byte file allowance. The common 8,000,000-byte budget and all eighteen distance targets hold. [[0013-moon-and-dwarf-planet-positions#Published measurements|Published measurements]]

### M3.1 views (December 11, 2026)

- **From-body height.** The eye stands 2 m above the body's ellipsoid surface at the site, not above its mean radius. The ellipsoid follows the drawn shape, so the eye never sinks into the ground.
- **From-body sky.** This view hides the orbit lines and turns depth of field off. From the ground, the orbit lines drew as coloured streaks along the ecliptic, and depth of field focused on the ground under the eye.
- **From-body ground.** The fine cap is textured with the body's map. At about 2 km per texel, the map shows no detail from 2 m, so the ground reads as a smooth plane. The cap still removes the faceted horizon.
- **Top-down labels.** Top-down keeps the normal label declutter: when labels overlap, the higher-priority label wins. "Every body has a label" means that no label hides for size or distance in Top-down. In the full-system frame at 1280 × 720, the inner orbits are under 50 px across, so only a few labels show until the user zooms.
- **Performance views.** The 14 ms Medium target uses From-body with the Sun behind the observer. From-body with the Sun on the horizon is recorded only, like the other views with the Sun in frame.

### M3.2 major moons (December 13, 2026)

- **Maps.** The archived Cassini/DLR Mimas global GeoTIFF passed the projection and terrain checks. Deimos uses an illustrative colour. See [[USGS moon and dwarf planet mosaics]].
- **Visibility and selection.** Readable scale uses 24 CSS pixels of projected orbital radius. A selected moon with a known position stays visible. Top-down keeps the M3.1 label exception. Selection, Explore or a drawn radius of 4 CSS pixels enables maps.
- **Startup.** The production comparison stayed within the one-second limit. Keep the referenced orbit tables at startup.
- **Reference views.** The Jupiter and Saturn systems are recorded for performance comparison. The Earth, Explore and chapter acceptance criteria stay in force. The transit date and screenshots are recorded in [[2026-12-11-m3-2-major-moons]].

### M3.3 dwarf planets (December 15, 2026)

- **Top-down.** Fit projects the six Sun-centred table paths at the same 361 vertices as the line renderer. It keeps the existing margin and honours a link with an explicit distance. Charon stays on the Moon orbits layer.
- **Positions.** Keep the barycentre fit, Pluto centre check and orbit solution quality separate. [[0013-moon-and-dwarf-planet-positions#M3.3 implementation]]
- **Appearance.** Pluto, Charon, Ceres and Vesta use greyscale mosaics in both styles. Empty areas are grey. Eris, Makemake and Haumea keep illustrative colours and have no published rotation model in the catalogue. Haumea uses a sphere without a ring. [[USGS moon and dwarf planet mosaics]]
- **Availability.** Makemake has no mass entry. A partial discovery record retains its wording. Charon has no interior model. A missing atmosphere record produces “No data available”. The phone sheet keeps the selected surface pin visible.
