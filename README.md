# Solar System Visualizer

A 3D, time-accurate model of the Solar System that runs in the browser. Every planet is drawn where it really is on the date you choose, and every fact shown comes from an official source (NASA, JPL, IAU) with a citation you can follow.

The Solar System is the first "region" of a project designed to grow outward later: to nearby stars, the Milky Way and other galaxies.

## Features

- **Real positions for any date** from 4713 BC to AD 9999, computed with JPL's [Approximate Positions of the Planets](https://ssd.jpl.nasa.gov/planets/approx_pos.html). The code is tested against [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/), and the app shows each planet's *measured* accuracy, not only the published figure.
- **True orientation and shape:** each planet is tilted, spun and flattened using the IAU rotation models and radii published by NASA/JPL [NAIF](https://naif.jpl.nasa.gov/).
- **Time controls:** play, pause, reverse, speeds from real time up to 1 year per second, and jumping to any date. The app warns when a date is outside the range where the formulas are accurate.
- **Camera views** include Orbit, Follow, Top-down, From-body and Fly. Top-down Fit frames a planet and its visible orbits. From-body puts the observer at a chosen latitude and longitude.
- **Body details (M2b.1):** for each body the drawer also shows, when an official source exists, the interior layers, atmosphere, magnetic field, key missions, discovery and the largest named features, each cited. They load only when a body is selected.
- **Facts & sources drawer:** NASA descriptions, physical and orbital facts, live distances and light travel time. Every value links to its source.
- **Readable or true scale:** enlarged bodies that stay visible, or real sizes and distances.
- **Official imagery and shading (M2a.1):** NASA, USGS and STScI surface maps, rings and sky, lit by custom shaders (terminator, night lights, clouds, atmospheres, ring shadows), each image cited in the facts & sources drawer.

- **Cinematic effects and adaptive quality (M2a.2):** bloom, god rays, lens flare, anamorphic streaks, depth of field, AgX tone mapping, scene-driven exposure and film grain, with High / Medium / Low presets and an Auto mode.

- **Interface and Tour (M2a.3):** a header with cited facts and a short narrative, a frosted-glass control panel, a facts and sources drawer, a bottom bar with a 1800-2050 timeline, decluttered body labels, a phone layout, and a guided Tour of the Sun and planets.
- **Venus radar:** the Magellan radar map of Venus's surface (USGS), as a toggle in the drawer.
- **Feature pins (M2b.4a):** in Explore, a **Surface** tab shows named landmarks on planets and moons as pins on the globe, each with an official sentence about it. An **All features** list with search reaches every named feature in the data (the 200 largest per body, plus the landmarks).
- **Fields and aurora (M2b.4b):** in Explore, a **Fields** tab draws each planet's magnetic field from its cited tilt, with flowing particles, the magnetopause at its quoted distance toward the Sun, and aurora ovals where an official sentence says the planet has aurora. The shapes are illustrative and labelled; a card cites every number.
- **The Moon (M2b.2):** at its real position for 1800 to 2051 (JPL Horizons vectors as a Chebyshev table, within 1 km), with the Earth-Moon barycentre, phase, earthshine, eclipses, NASA's Moon Kit imagery, and cited interior, exosphere and missions. Outside those years the Moon is hidden, like the other moons, because no accurate position is stored.

- **The catalogue has 35 bodies** including 13 moons, five dwarf planets, six asteroids and two comets. Each body has an Exhibit model. JPL Horizons tables for the M3 additions start on 4 January 1800 and cover 2050. The asteroids and comets cover 1980 to 2062. Outside a table’s range the app hides that body, and the bottom bar says which bodies are missing. If one is selected, the view goes to the Sun overview, or to the planet of a moon, and Explore and Chapters are unavailable for it.
- **Pluto and Charon** orbit a common centre of mass. The solar orbit line follows that centre. The globe marks Pluto itself. In Facts & sources, the error against Horizons for the orbit and the error for Pluto’s centre appear separately.
- **Surface maps** include ten moon colour maps and greyscale maps for Pluto, Charon, Ceres and Vesta. Gaps in the imagery appear grey. Deimos, Eris, Makemake and Haumea use illustrative colours.

- **Populations (M5):** 100,695 more real objects as dots, each on its own JPL orbit: near-Earth asteroids, the main belt, the Jupiter trojans, the centaurs, the Kuiper belt and 1,168 comets. They are off until you switch them on. Click a dot or search for a name to see what it is.
- **Spacecraft (M6):** Voyager 1 and 2, New Horizons, Cassini, Juno, Parker Solar Probe and the James Webb Space Telescope on their real paths from JPL Horizons. Choose a moment, such as Voyager 1 passing Jupiter, to go there. **Close-up** shows NASA's 3D model of the spacecraft at real size.

Planned additions include regions beyond the Solar System.

## Quick start

**Requirements:** [Node.js](https://nodejs.org/) 24.15 or newer (includes npm), [Git](https://git-scm.com/), and a current browser with WebGL (Chrome, Edge, Firefox or Safari, with hardware acceleration on).

```bash
git clone https://github.com/Ihab-harb/Space_visualizer.git
cd Space_visualizer
npm install
npm run dev
```

Then open the address Vite prints (normally <http://localhost:5173/>). No server, database or API key is needed: the data is committed to the repository.

**Controls:**
- Drag to rotate, right-drag or Shift-drag to pan, scroll to zoom.
- Click a body (or its label) to select it: the **header** (top left) shows its name, cited facts and a short narrative. Double-click, or press **Centre view**, to centre the view on it. Each `[n]` in the header opens the drawer at that source.
- The **control panel** (top right; on phones behind a **Controls** button) sets the camera view, scale, quality, effects and visible layers. The six layers are planetary orbits, moon orbits, labels, surface pins, field lines and stars.
- The **drawer** (**Facts & sources**, or key **F**) lists every fact, the imagery used and the numbered sources. For Venus it has a **Show Magellan radar** toggle that swaps the cloud deck for the Magellan radar map (radar backscatter, not visible light).
- The **bottom bar** has the date, Reverse, Play, Speed, Now, Go to date and a timeline from 1800 to 2050.
- **Tour** (button, or key **T**): flies from the Sun outward past each planet and ends with an overview. Any key, click, wheel or touch stops it; time is never changed.
- Keys: **1–5** Orbit, Follow, Top-down, From-body and Fly, **Esc** Orbit, **T** Tour, **Q** quality, **E** camera effects, **F** drawer, **X** Explore, **C** Chapters, **S** Realistic or Exhibit style (outside Fly).
- Choose **Style → Exhibit** to see faceted terrain and map-derived colours. Open `?target=mars&style=exhibit` to start there directly. Links without a style open in Realistic.
- **Explore** (the Explore button in the header, or key **X** with a body selected): the body fills the screen, seen from its sunlit side, and the interface steps aside. In Realistic, three tabs sit at the top: **Surface**, **Interior** and **Fields** (keys **1** Surface, **2** Exploded, **3** Half-section, **4** Fields).
  - **Surface** shows the whole globe with landmark pins: a dot on each place and, on the side facing you, its name beside the globe with a thin line. Click a pin or a name: the globe turns to it and a card opens with the official sentence about it, its size, position, what it is named for and when the name was approved, each with its source. On a phone the pins are numbered dots. **All features (N) · Search** (Earth: **Landmarks (N)**) opens a list of every named feature, landmarks first, then largest first, with a search box that ignores case and accents; picking one turns the globe to it and drops a pin. Venus shows its radar map on Surface, labelled "Radar view · not visible light". The Sun and the giant planets say "No named surface features".
  - In **Exhibit**, key **1** opens **Lab**. The model rests on a stand with date and relief dials. Its plaque cites the equatorial radius and, when available, the model's relief. **Interior** opens the layers on the same stand. Key **5** opens **Studio**, where the model turns above a floor. Reduced motion holds the camera still. Press **S** to switch styles. Switching from Studio to Realistic opens Surface.
  - **Interior** has **Exploded** (the layers lift apart) and **Half-section** (a flat cut). Click a layer or its label for a card with its facts and sources. Half-section has a depth ruler from the surface to the centre, with each cited boundary. Layer sizes that come from a research paper are marked **Estimate**; layers with no citable size are marked "Illustrative size". Interior colours are illustrative.
  - **Fields** steps back to show the planet's magnetic field: field lines from the cited tilt, turning with the planet; particles flowing along them; for Earth and Jupiter, the magnetopause facing the Sun at its quoted distance; and aurora ovals around the magnetic poles where an official sentence says the planet has aurora. The notes row says "Field lines · illustrative shape" and "Aurora · illustrative". A card shows the dipole strength, tilt, offset, surface field, magnetopause distance and aurora latitude, each cited ("not stated" or "position illustrative" where no source gives it). Venus, Mars, the Moon and the Sun draw nothing and show their cited sentence. Low quality draws fewer lines and no particles.
  - The bottom strip shows the atmosphere's top gases on every tab; "Open full chart" shows every gas on one log scale. **Esc** steps back one level: the chart, the layer card, the feature card, the feature list, the field card, then leaves Explore.

## Quality and camera effects

- **Chapters** (the **Chapters** button in the bottom bar, or key **C** with a body selected): opens Explore on the body and plays up to five short chapters (Overview, Surface, Interior, Fields, Missions), one caption per beat, built only from the cited details. Every number in a caption has a `[n]` link to its source. While they play, the cards and the strip are hidden and the camera drifts slowly. Press **S** to switch styles during the same beat. Other interaction pauses playback, including **Esc**. The bar has Previous, Play or Pause, Next, a chapter list and ✕. In Explore, the **Missions** button opens a timeline of the body's missions, one bar per mission.
- **Quality** (control panel, or key **Q**): cycles Auto, High, Medium and Low. Auto measures frame time, and GPU time where the browser reports it. It steps down when the median exceeds 20 ms and steps up after 10 s under 12 ms. Phones start at Low.
- **Camera effects** (control panel, or key **E**): turns the cinematic effects on or off. Off keeps bloom (reduced) and neutral tone mapping.
- Press **/** to search bodies and places. Type a name, move through results with the arrow keys and press Enter. Choosing a landmark opens its Surface card.
- In **Top-down**, drag to pan and scroll or pinch to zoom. **Fit** frames the orbits around the selected body or the Sun. In **From-body**, enter latitude and east longitude, then drag or use the arrow keys to look around. This view requires a mapped solid surface and a rotation model.
- In **Fly**, use WASD to move, R/V to rise or descend, Shift for speed, and drag or use the arrow keys to look. On touchscreens drag one finger to look, move two fingers up or down to travel, or hold Forward or Back.
- Camera links take `cam=orbit|follow|top|ground|fly`. For example, `?cam=ground&target=earth&lat=34&lon=35` starts on Earth. Use `hide=orbits,moon-orbits,labels,pins,fields,stars` with the layers you want to turn off.
- URL parameters: `?quality=auto|high|medium|low`, `?fx=0|1` and `?radar=1` (Venus radar view) and `?target=<body id>` (for example `?target=moon`), `?explore=1` (opens Explore on the `target` body; `dist` is ignored there), `?view=surface|exploded|section|fields|studio` (the Explore view; `view=whole` still works and means `surface`) and `?chapter=overview|surface|interior|fields|missions` (opens Explore on the `target` body, paused on that chapter's first beat; `explore=1` is implied and `chapter` wins over `view`) and `?feature=<id>` (selects a feature on Surface and opens its card; the id is the name in lower case with dashes, such as `olympus-mons` or `tycho`), for example `?quality=low&fx=0`, `?target=venus&radar=1`, `?target=moon`, `?target=earth&explore=1&view=section`, `?target=jupiter&explore=1&view=fields`, `?target=mars&explore=1&feature=valles-marineris` or `?target=mars&chapter=interior`. Open `?target=saturn&style=exhibit&explore=1&view=studio` for Saturn in Studio.

### Moon links

Use a moon ID with `?target=` or search by name in the app.

| Parent | Moon IDs |
|---|---|
| Earth | `moon` |
| Mars | `phobos`, `deimos` |
| Jupiter | `io`, `europa`, `ganymede`, `callisto` |
| Saturn | `mimas`, `enceladus`, `titan`, `iapetus` |
| Neptune | `triton` |
| Pluto | `charon` |

Open `?target=io&explore=1&feature=loki-patera` to inspect Loki Patera or `?target=europa&chapter=overview` for a guided introduction. To see Io’s shadow above Jupiter’s Great Red Spot, use `?jd=2461044.8333333335&pause=1&target=jupiter&dist=320000&azSun=23&el=8&hide=labels,orbits,moon-orbits`.

### Dwarf planets and Vesta

Search for Pluto, Ceres, Eris, Makemake, Haumea or Vesta. The **Orbits** layer controls their paths around the Sun. **Moon orbits** controls Charon. Try these paused links after the app address.

| View | Query |
|---|---|
| Pluto and Charon, including on phones | `?jd=2461317.5&pause=1&target=pluto&dist=132000&azSun=50&el=15` |
| Sputnik Planitia on Pluto | `?jd=2461317.5&pause=1&target=pluto&explore=1&feature=sputnik-planitia` |
| Butler Mons on Charon in Exhibit | `?jd=2461317.5&pause=1&target=charon&explore=1&feature=butler-mons&style=exhibit` |
| Occator on Ceres | `?jd=2461317.5&pause=1&target=ceres&explore=1&feature=occator` |

### Filters and presets

Open **Filters** or **Controls → Filters** on a phone. Check the categories you want and set any combination of minimum, maximum and parent body. The match count previews the result. **Apply filters** updates the scene, paths, labels, Top-down Fit and search together. **Esc** discards edits. Page shortcuts are off while this window or a 3D shape is open. **Reset filters** restores all bodies and keeps your camera mode and layer switches.

| Property | How matching works |
|---|---|
| Radius | Model equatorial radius in km, including half the cited diameter for spherical approximations |
| Sun distance | Heliocentric distance in AU at the simulation date. Results can change while time runs. Top-down then reframes itself until you zoom or pan. |
| Orbital period | Published period in days around the parent |
| Discovery year | Year from a structured discovery date. Antiquity and narrative accounts have no numeric year. |
| Parent body | Direct parent. **Include unknown** also admits a body without a parent. |

Bounds are inclusive. Blank ranges allow all values. Each active range excludes missing values unless you check **Include unknown** for that row. Bodies outside their position tables can still match search, but have no position to draw. Filtering a planet out keeps its moons’ positions and distances intact.

Choose **Inner planets**, **Moons of Jupiter** or **Comets**, then **Load**. **Save a preset** stores a named combination of filters, layers, camera mode, selection and any From-body site in this browser. Presets keep the current simulation time. Free camera position and zoom are outside the preset. To remove a local preset, select it and choose **Delete**, then **Confirm delete**.

Links carry filter settings. A preset name stays on this device. Use a comma between the two ends of a range.

| View | Query |
|---|---|
| Jupiter’s moons, with Jupiter hidden | `?parent=jupiter&cam=top&hide=orbits` |
| Planets within 2 AU of the Sun | `?cat=planet&distance=,2&cam=top` |
| Moons with periods up to five days, including unknown periods | `?cat=moon&period=,5&unknown=period` |
| Bodies up to 2,000 km in radius discovered from 1800 through 1900 | `?radius=,2000&year=1800,1900` |

Use `cat=star,planet,dwarf-planet,moon,asteroid,comet` to choose categories or `cat=none` for an empty selection. The optional `unknown` list accepts the active fields `radius,distance,period,year,parent`.

### Populations

Open **Layers** and switch on a group under **Populations**. Each dot is one real object, not drawn to scale. The orbits download on the first switch (about 2.7 MB).

| Group | Objects shown | Name in links |
|---|---:|---|
| Near-Earth asteroids | 15,340 | `near-earth` |
| Main asteroid belt, magnitude 15 and brighter | 65,018 | `belt` |
| Jupiter trojans | 14,535 | `trojans` |
| Centaurs | 680 | `centaurs` |
| Kuiper belt and beyond | 3,954 | `kuiper` |
| Comets | 1,168 | `comets` |

Open `?pop=all&cam=top&target=sun&dist=2600000000` to see the belt and the two trojan swarms from above, or `?pop=kuiper&cam=top&target=sun&dist=26000000000` for the Kuiper belt. Use commas for several groups, as in `?pop=belt,trojans`.

**Click a dot** to mark it, draw its orbit and read its name, distances, size and orbit, with a link to its page at JPL. **Centre view** turns the camera around it and **Follow** keeps it in the middle. You can also type a name or number such as `apophis`, `588` or `encke` in the search box and choose **Search asteroids and comets**. The names download at the first click or search (about 5 MB). A link can open on one object by its JPL number: `?obj=20099942` for Apophis, or `?obj=1000132` for Hale-Bopp.

The dots follow simple orbits that are accurate near June 2026, so they show only from 8 June 2016 to 8 June 2036. The panel gives the measured error. Each comet has eleven such orbits, one every two years, because Jupiter bends comet paths more. Objects with poorly known orbits are left out, and so are comets on an open path. The dots hide in Explore and in From-body, where they would look like stars. Saved presets remember the groups.

### Spacecraft

Open **Layers** and switch on a mission under **Spacecraft**, or type its name in the search box. The card shows how far away it is, how fast it moves, and the moments of its mission. Choose a moment to set the date and see it. In Explore, the **Missions** list has a **See it** button for these seven.

| Mission | Shown from | Until | Name in links |
|---|---|---|---|
| Voyager 1 | 5 Sep 1977 | 1 Jan 2051 | `voyager-1` |
| Voyager 2 | 20 Aug 1977 | 1 Jan 2051 | `voyager-2` |
| Cassini | 15 Oct 1997 | 15 Sep 2017 | `cassini` |
| New Horizons | 19 Jan 2006 | 31 Dec 2049 | `new-horizons` |
| Juno | 5 Aug 2011 | 2 Sep 2028 | `juno` |
| Parker Solar Probe | 12 Aug 2018 | 1 Jan 2033 | `parker-solar-probe` |
| James Webb Space Telescope | 25 Dec 2021 | 14 Dec 2031 | `webb` |

The line is bright where the spacecraft has been, faint where it will go, and dashed where JPL predicts it. Near a planet it shows the path round that planet. The diamond is a symbol, not drawn to scale. Each path downloads when you first show its spacecraft.

Choose **Close-up** on the card to stand a few metres from the spacecraft. You then see NASA's own 3D model, lit by the Sun. Drag to turn round it, scroll to move, and choose **Centre view** to go back. Cassini carries the Huygens probe until 24 December 2004. The path data does not say which way a spacecraft was turned, so its direction is illustrative. So are the colours of New Horizons.

Try `?date=1979-03-05T12:00:00&pause=1&target=voyager-1` for Voyager 1 at Jupiter, or `?craft=all&cam=top&target=sun&dist=2600000000` for all seven from above.

### Asteroids and comets

Open **Layers → Small bodies** to filter the scene, orbit lines, Top-down Fit and search together. On a phone, open **Controls** first. This shortcut leaves other categories unchanged. The main Filters panel can narrow them further. Search by name or try a numbered designation such as `433`, `2`, `1P` or `67P`.

| Filter | Bodies | Example link after the app address |
|---|---|---|
| Near-Earth asteroids | Eros, Itokawa, Ryugu | `?small=near-earth&target=eros&dist=57&pause=1` |
| Main-belt asteroids | Vesta, Pallas, Psyche | `?small=main-belt&cam=top&target=sun&dist=3500000000&pause=1` |
| Comets | 1P/Halley, 67P/Churyumov-Gerasimenko | `?small=comet&target=67p&dist=14&pause=1` |

Use `?small=none` to hide all eight. Choose **All small bodies** or omit `small` to clear this shortcut. A filter that hides the selected body clears the selection.

Select **Eros**, **Itokawa** or **Ryugu** and open **Facts & sources → View 3D shape** to inspect a measured model from NEAR, Hayabusa or Hayabusa2. Drag or use the arrow keys on the model. Zoom with the buttons, wheel or pinch. Side, End and Top use model axes. Reset restores the starting view. The default lighting is illustrative and the model is independent of the simulation date.

On Eros, select **950 nm albedo** to see relative near-infrared reflectance from NEAR MSI. Brighter greys indicate higher reflectance. Cyan marks missing data or locations where a single map sample could belong to several surfaces. Alignment is approximate. Toggle the layer off to see the relief under studio lighting again.

Search for **Ryugu** or **162173**. Its shape viewer links to [JAXA’s separate mosaics and false-colour maps](https://jlpeda.jaxa.jp/en/product/archive/detail_02/). Vesta has a Dawn map. The other seven small bodies use illustrative spheres sized from JPL diameters in the simulation. Comets show only the nucleus. Positions cover 1 January 1980 through the start of 10 May 2062 in TDB. **Facts & sources** gives the element epoch, JPL solution and measured fit error. These tracks are for visualization. They cannot predict close approaches.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the development server |
| `npm run build` / `npm run preview` | Builds the static production site into `dist/` / serves it locally |
| `npm test` | Runs the unit tests |
| `npm run typecheck` | Checks TypeScript types |
| `npm run e2e` | Runs the end-to-end browser tests (first run `npx playwright install chromium`) |
| `npm run build` then `npm run perf` | Production startup comparison and real GPU frame timings. See [setup](docs/SETUP.md) and `test-results/perf/perf.json`. |
| `npm run eros:albedo` | Rebuilds the optional Eros reflectance layer after `npm run shapes`. |
| `npm run shapes` | Rebuilds the three measured shapes. See [Python setup](docs/SETUP.md#mission-geometry). |
| `npm run small-bodies` | Rebuilds the seven corrected orbit tables and validation reports. Append `-- --offline` to use cached responses. |
| `npm run populations` | Rebuilds the population orbits, names and accuracy check from JPL. |
| `npm run spacecraft` | Rebuilds the seven spacecraft paths and their accuracy check from JPL. |
| `npm run spacecraft:models` | Rebuilds the spacecraft models from NASA's files. |
| `npm run data` | Re-downloads and validates the official source data (needs internet; optional) |

**[docs/SETUP.md](docs/SETUP.md)** has the full guide: installation, every command, how to use the app, refreshing the data, and troubleshooting.

## Data sources

| Source | Used for |
|---|---|
| [JPL Approximate Positions of the Planets](https://ssd.jpl.nasa.gov/planets/approx_pos.html) | Planet orbits and published accuracy |
| [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) | Satellite, dwarf planet, asteroid and comet positions, the orbits of the 1,168 comets in the populations, the paths of the seven spacecraft, and separate samples to measure errors |
| [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources) | The 3D models of the seven spacecraft |
| ISAS/JAXA · [Hayabusa2 Shape Model Team via JPL/NAIF](https://naif.jpl.nasa.gov/pub/naif/pds/pds4/hyb2/hyb2_spice/spice_kernels/dsk/) | Hirata, Tanaka and Nishikawa’s Ryugu SPC 49K v20200323 model. Converted to single-precision coordinates and reindexed with all original triangles. |
| USGS Astrogeology · [NEAR MSI albedo mosaics](https://astrogeology.usgs.gov/search/map/near_msi_albedo_mosaics) | D. R. Golish, J. I. Brodbeck, C. Webber, K. J. Becker, C. A. Bennett and D. N. DellaGiustina (2023). Filter 4, resampled, masked and contrast stretched for display. |
| NASA PDS and JPL/NAIF · [Eros](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/dsk/asteroids/eros/) and [Itokawa](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/dsk/asteroids/itokawa/) | Gaskell and collaborators’ 64Q mission shapes for the independent 3D viewer |
| [JPL Small-Body Database](https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html) | Orbit solutions, condition codes and observation arcs, plus elements and diameters for the seven additions |
| [JPL Small-Body Database Query](https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html) | Orbits, names, sizes and brightness of the 100,695 objects in the populations |
| [JPL Planetary Satellite Physical Parameters](https://ssd.jpl.nasa.gov/sats/phys_par/) | Mean radii and uncertainties of the eleven new moons |
| [NAIF DE440](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/gm_de440.tpc) | Gravitational parameters used to locate planet centres |
| [USGS planetary mosaics](https://planetarymaps.usgs.gov/mosaic/) | Ten colour maps and four greyscale mosaics for Realistic and Exhibit |
| [NASA NSSDCA Planetary](https://nssdc.gsfc.nasa.gov/planetary/factsheet/) and [Sun](https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html) fact sheets | Physical and orbital facts |
| [NASA/JPL NAIF PCK00011](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc) | IAU rotation models and shape radii |
| [NASA NSSDCA per-planet fact sheets](https://nssdc.gsfc.nasa.gov/planetary/factsheet/) | Atmosphere composition, magnetic field and mean radius for each planet and the Sun (body details) |
| [USGS Gazetteer of Planetary Nomenclature](https://planetarynames.wr.usgs.gov/) | Approved surface features of Mercury, Venus, Mars, Pluto, Ceres, Vesta and the moons, the landmarks' positions and the meanings of feature types |
| [USGS GNIS](https://www.usgs.gov/us-board-on-geographic-names/download-gnis-data) | The positions of Earth's landmarks in the United States and Antarctica |
| [NOAA NCEI Volcano Locations](https://www.ncei.noaa.gov/products/natural-hazards/tsunamis-earthquakes-volcanoes/volcanoes), [IHO-IOC GEBCO undersea feature names](https://www.gebco.net/data-products/undersea-feature-names), [Natural Resources Canada geographical names](https://natural-resources.canada.ca/maps-tools-publications/maps/geographical-names-canada/download-geographical-names-data), [LINZ New Zealand Gazetteer](https://www.linz.govt.nz/products-services/place-names/place-names-new-zealand) | The positions of Earth's other landmarks: volcanoes and undersea features anywhere, places in Canada and in New Zealand |
| Curated NASA, USGS, ESA and JAXA mission and science pages | Interior layers, key missions, discovery, the landmark sentences, and the magnetopause distances and aurora sentences, each stored with the exact sentence it came from; the build checks that sentence is on the page |
| [NASA Science](https://science.nasa.gov/) | Body descriptions |
| [USGS Venus Magellan C3-MDIR mosaic](https://astrogeology.usgs.gov/search/map/venus_magellan_global_c3_mdir_mosaic_2025m) | The Venus radar view |
| [IERS](https://hpiers.obspm.fr/iers/bul/bulc/Leap_Second.dat) and [NASA ΔT polynomials](https://eclipse.gsfc.nasa.gov/SEhelp/deltatpoly2004.html) | Converting between UTC and the time scale of the orbit formulas |

## Imagery

Planet surfaces, rings and the star sky come from official NASA, USGS and STScI products. Each image is cited in the app's facts & sources drawer.

- `npm run textures`: downloads the source products (about 6.25 GB, cached in `pipeline/raw/textures/`) and builds the committed 1k/2k textures in `public/textures/`.
- `npm run textures:hd`: also builds 4k/8k textures locally (not committed). Open the app with `?tier=4k` or `?tier=8k` to use them; missing tiers fall back to 2k.
- `npm run textures -- --offline`: rebuilds from the cache without network access.
- `npm run textures:verify`: checks that every source URL still responds.

Venus also has a radar layer from the [USGS Magellan C3-MDIR mosaic](https://astrogeology.usgs.gov/search/map/venus_magellan_global_c3_mdir_mosaic_2025m).

Procedural visuals (Venus clouds, Sun surface, band flow, cloud drift) are labelled illustrative in the app.

## Tech stack

TypeScript, React, [Three.js](https://threejs.org/) with [React Three Fiber](https://r3f.docs.pmnd.rs/) and drei, Zustand, Zod, Vite, Vitest and Playwright. The astronomy code in `src/core/` is plain TypeScript with no UI dependencies.

## Documentation

The design spec, implementation plans, architecture notes, one note per data source, decision records and the changelog live in [`Space_visualizer/`](Space_visualizer/Home.md). It is an [Obsidian](https://obsidian.md/) vault, but the notes are plain Markdown and readable on GitHub.

## License

No license has been chosen yet, so all rights are reserved by default. The source data comes from NASA/JPL and IERS public material; see each source's own terms.
