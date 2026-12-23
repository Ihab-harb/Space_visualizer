# Setup and running guide

This guide covers everything needed to install, run, test and refresh the data for the Solar System Visualizer on a fresh machine. For an overview of the project, see the [README](../README.md).

## 1. What to install

| Tool | Version | Why | Check with |
|---|---|---|---|
| [Node.js](https://nodejs.org/) | **24.15 or newer** (24.x LTS recommended) | Runs the dev server, tests and data pipeline. `package.json` requires ≥ 24; the jsdom test library asks for ≥ 24.15. | `node --version` |
| npm | Comes with Node.js (11.x) | Installs dependencies, runs scripts | `npm --version` |
| [Git](https://git-scm.com/) | Any recent version | Clone the repository | `git --version` |
| A web browser with **WebGL** | Current Chrome, Edge, Firefox or Safari, with hardware acceleration on | Shows the 3D scene | Visit [get.webgl.org](https://get.webgl.org/) |

The repository includes the textures needed to run the app. To rebuild them, allow space for about 6.25 GB of source imagery plus temporary files and outputs. The HD build uses an 8 GB Node heap. We recommend 16 GB of RAM.

Everything else (React, Three.js, Vite, test tools) is installed by npm in step 2. No database, server or API key is needed: the app runs entirely in the browser from data files committed to the repository.

## 2. Get the code and install dependencies

```bash
git clone https://github.com/Ihab-harb/Space_visualizer.git
cd Space_visualizer
npm install
```

To run the end-to-end browser tests (optional), also download Playwright's Chromium once:

```bash
npx playwright install chromium
```

## 3. Run the app

```bash
npm run dev
```

Vite prints a local address, normally <http://localhost:5173/>. Open it in your browser. The page reloads automatically when you edit the code. Stop the server with `Ctrl+C`.

### Production build

```bash
npm run build     # type-checks, then writes an optimized static site to dist/
npm run preview   # serves dist/ locally to try the production build
```

The contents of `dist/` can be hosted on any static web host.

## 4. Using the app

| Action | How |
|---|---|
| Rotate the view | Drag with the left mouse button (one finger on touch screens) |
| Pan | Right-drag, or Shift + drag |
| Zoom | Mouse wheel, or pinch |
| Select a body | Click the body or its label: the header (top left) shows its facts and narrative |
| Centre the view on a body | Double-click it, or press **Centre view** in the header |
| Orbit view / Follow view | Control panel (top right), or keys **1** / **2**; **Esc** returns to Orbit |
| Keep a body's surface still under the camera | In Follow view, tick **Rotate with body** in the control panel |
| Real sizes instead of enlarged bodies | **True scale** in the control panel |
| Control time | Bottom bar: Reverse, Play/Pause, Speed (real time up to 1 year per second), **Now**, or drag the 1800-2050 timeline |
| Facts, imagery and sources | **Facts & sources** in the header, or key **F**; click a `[n]` in the header to jump to that source |
| Guided tour | **Tour** in the bottom bar, or key **T**; any key, click, wheel or touch stops it |
| Venus radar map | Select Venus, open the drawer (**F**) and switch on **Show Magellan radar** (or open `?target=venus&radar=1`) |
| Show real asteroids and comets as dots | **Layers → Populations** in the control panel, or a link with `pop=all` or a list such as `pop=belt,comets` |
| Find out what a dot is | Click it: a ring marks it and the header shows its name, orbit and sources. **Centre view** turns the camera to it. A link with `obj=` and JPL's number opens on one, such as `?obj=20099942` |
| Show spacecraft and their paths | **Layers → Spacecraft** in the control panel, or a link with `craft=all` or a list such as `craft=cassini,juno` |
| Go to a flyby or a landing | Search for the mission, then choose one of its moments |
| See a spacecraft from a few metres away | Select it, then choose **Close-up**. **Centre view** goes back |
| Find an asteroid or comet by name | Type in the search box (key **/**) and choose **Search asteroids and comets**, the last row, the first time |
| Jump to a date | Type `YYYY-MM-DD` or `YYYY-MM-DD HH:MM` (UTC) and press **Go**. Use negative years for BC (0 = 1 BC, −1000 = 1001 BC). Supported years: −4712 to 9999. Dates before 15 Oct 1582 use the Julian calendar. |

The bottom bar can show amber notes. One means the date is outside 1800–2050, where JPL's lower-accuracy long-range elements are used. Outside 3000 BC–AD 3000, positions are extrapolated. The other, "Not shown (no known position at this date)", names the bodies that have no position then. The moons and the dwarf planets cover 1800 to 2050, and the asteroids and comets cover 1980 to 2062. A third note appears when the populations are on and the date is outside their twenty years. Others report a failed download, with a Retry button.

## 5. Tests and checks

| Command | What it does |
|---|---|
| `npm test` | Runs all unit tests once (Vitest) |
| `npm run test:watch` | Re-runs unit tests as you edit |
| `npm run typecheck` | Checks TypeScript types without building |
| `npm run e2e` | Runs end-to-end tests in headless Chromium (Playwright); starts the dev server automatically if it isn't running. The full run has 345 tests and takes about 45 minutes with `-- --workers=3`. `-- e2e/filters.spec.ts` runs one file. |

### Golden views

`npx playwright test e2e/golden.spec.ts` writes screenshots to `test-results/golden/`. The URL parameters `jd`, `date`, `pause`, `target`, `dist`, `az`, `azSun`, `el` and `tier` also work in the browser for sharing a view.

### Quality, effects and the performance probe

Use the Quality control (key **Q**) and Camera effects toggle (key **E**) in the control panel, or the URL parameters `quality=auto|high|medium|low` and `fx=0|1`. `radar=1` turns on the Venus radar view.

Run `npm run build` first. The startup test serves the production bundle in `dist/` through Vite preview. To run only this test, use `npx playwright test -c playwright.perf.config.ts e2e-perf/startup.spec.ts`. It alternates five cold loads of the original ten bodies with five of the full catalogue. The increase in median time to the first frame must be at most 1,000 ms. The first frame can appear before all maps have loaded. A visible body requests its maps at a drawn radius of 4 CSS pixels. Selection and Explore also trigger loading.

`npm run perf` runs Chromium on a real GPU at 1600 × 900. It measures Earth, the overview, the Sun, Explore, chapters, camera and Exhibit views, and the Jupiter and Saturn systems. The URLs are in `e2e-perf/perfViews.ts`. Each view settles for 6 s before the harness records 6 s of animation frames at High, Medium and Low. Auto is sampled every 500 ms for 45 s. Each view must settle in the last 5 s and meet the one-probe and direction checks. Auto must finish at Medium or High except in the Exhibit overview, From-body facing the Sun and the Jupiter and Saturn systems, where the final level is recorded. A separate test selects Earth after the overview and checks recovery to Medium or High.

The timer-off cases disable GPU timing in the four Explore views, chapters and the five Exhibit views that use Explore. At High and Medium they require the maximum gap between actual scene submissions to stay within 250 ms, including both sample boundaries. The harness also records animation callback intervals. Medium reuses its stationary flare texture for up to 0.1 s between colour updates.

Per-pass tests wrap each composer pass in a GPU timer query for 8 s. Effect breakdowns remove effects at run time in the Earth view. The select-and-deselect test measures the interaction hitch. To run one case, use `npx playwright test -c playwright.perf.config.ts -g "frame time sun at medium"`.

The console and `test-results/perf/perf.json` record frame-time statistics in `views` and `breakdown`, CPU/GPU measurements in `cost`, pass medians in `perPass`, and the sampled levels, changes, probes, final level and last reading in `auto`. The `timerOff` entries include submitted scene counts, submission intervals and `maxSubmissionGapMs`. Results survive worker restarts. Copy the JSON before the next normal Playwright run clears the results directory.

Use `node --import tsx e2e-perf/performanceReport.ts` to turn the saved measurements into a Markdown table. Pass a path to another `perf.json` as the last argument to inspect an archived run.

The report uses the unrounded GPU medians for comparisons. The Realistic Sun and overview use the 16 ms H2 limit. From-body facing the Sun and the Exhibit overview are recorded separately. The remaining views use the 14 ms reference. Frame median and p95 are measured between animation callbacks at Medium. The six original H1 Sun-offscreen views have a 16.7 ms median and 33.4 ms p95 limit. The H2 Sun and overview have the same median limit. Other views record frame times for comparison.

Auto and submission checks follow the scope in `perfViews.ts`. The two gap columns show the largest measured gap across High and Medium with the timer on and off. Incomplete rows flag missing GPU, frame, Auto or applicable gap measurements. Keep repeat reports separate. Check Playwright itself for other failures, including startup, recovery and visual checks.

The probe rejects software renderers, including SwiftShader and llvmpipe. If Chromium selects software rendering, try headed mode or an installed Chrome channel in `playwright.perf.config.ts`. The D3D11 flag is specific to Windows. A full run has 168 checks and takes about an hour on the Intel UHD. Run it separately from `npm run e2e`.

The frame-cost log resets just before each frame-time measurement window. Late GPU results from the warm-up frames are discarded. The GPU query runs from frame callback priority 0.9 to 1.1 around the effect composer's render at priority 1. CPU timing covers the callbacks from priority −3 to 2. The separate per-pass measurements use one GPU query per composer pass.

To run the 20 timer-off cases, use `node node_modules/@playwright/test/cli.js test -c playwright.perf.config.ts -g "timer off"`. The Playwright helper hides the timer-query extension before startup. In the JSON, `frames` counts callbacks and `rendered` counts scene submissions.

## 6. Refreshing the data (optional)

The app reads `public/data/*.json`, which is generated from official sources and committed to the repository, so you do **not** need to run the pipeline to use the app.

| Command | What it does | Needs internet |
|---|---|---|
| `npm run data` | Downloads the JPL, NASA NSSDCA, NASA NAIF and NASA Science sources, the USGS Gazetteer zips for Mercury, Venus, Mars and the Moon (about 12 MB, plus about 24 MB for the Moon) and the curated mission and interior pages; validates them (every curated sentence must be on its page), measures accuracy against the Horizons reference, and rewrites `public/data/` including the per-body details files. If anything fails, nothing is written. | Yes |
| `npm run data:offline` | Same, using only the copies cached in `pipeline/raw/` by the last online run. The Gazetteer zips and the curated pages must be in that cache too, so run `npm run data` once first. | No |
| `npm run horizons:reference` | Re-downloads the 105 JPL Horizons reference positions (72 barycentre samples, 9 Earth-centre samples and 6 centre samples each for Mars, Jupiter, Saturn and Neptune) used to test and measure accuracy (`pipeline/reference/`). Run `npm run data` afterwards to update the measured accuracy shown in the app. | Yes |
| `npm run eros:albedo` | Rebuilds the Eros layer from the shape kernels and the USGS mosaic. Run after `npm run shapes`. | Yes (first run) |
| `npm run shapes` | Rebuilds the three shape files from pinned NAIF kernels. Add `-- --offline` to use the local kernels. | Yes (first run) |
| `npm run small-bodies` | Rebuilds seven M4 tables and their reports from JPL SBDB and Horizons. Add `-- --offline` to replay the cache. | Yes (first run) |
| `npm run spacecraft` | Checks the quotes in `pipeline/reference/spacecraft.json`, then downloads the seven paths from Horizons (one request at a time) and tests them at dates it did not use. Writes `public/data/solar-system/spacecraft/` and `pipeline/reference/spacecraft-check.json`. A rerun reads the replies in `pipeline/raw/spacecraft/`. Run `node scripts/sources-register.mjs` afterwards. Add `-- --offline` to use the cache only. |
| `npm run spacecraft:models` | Downloads NASA's 3D models at one fixed version (about 15 MB), checks each file's digest and each size against its quote, and writes one small file per spacecraft in `public/data/solar-system/spacecraft/models/`. Run `npm run spacecraft -- --offline` afterwards: it puts the new files in the index. Add `-- --offline` to use the cache in `pipeline/raw/spacecraft-models/`. | Yes (first run) |
| `npm run populations` | Downloads the population orbits and names from the JPL SBDB Query API (about 30 MB) and each comet's yearly states from Horizons, then compares 200 objects and every comet with Horizons. Writes `public/data/solar-system/populations/` and `pipeline/reference/populations-check.json`. Run `npm run data:offline` and `node scripts/sources-register.mjs` afterwards. Add `-- --offline` to replay the cache. The first run takes about 25 minutes, most of it for the 1,474 comets. An interrupted run continues from the cache. | Yes (first run) |
| `npm run ephemerides` | Builds the 18 M3 tables and their validation files from JPL Horizons. Use `-- --only=phobos,deimos` for a subset or `-- --offline` to replay the full local cache. The measured Horizons cache occupies about 0.91 GB, including the trial queries. The full offline replay took about four minutes on the development machine. Download time depends on Horizons throttling. Interrupted runs reuse matching completed chunks. Check files live in `pipeline/reference/ephemeris-checks/`. | Yes (first run) |
| `npx tsx pipeline/scripts/fetchPlutoCentre.ts` | Refreshes the six independent Pluto centre samples (Horizons 999). Add `--offline` for a cached replay. Run `npm run data:offline` afterwards to compare the corrected centre with these positions. | Yes (first run) |
| `npm run moon:ephemeris` | Downloads the Moon's geocentric vectors from JPL Horizons (1800 to 2051, 3-hour steps, in 1,826-day chunks cached in `pipeline/raw/`), fits the Chebyshev table and writes `public/data/solar-system/ephemeris/moon.json` and `pipeline/reference/horizons-moon-check.json`, with the measured error. The first run takes about 20 minutes. `npm run moon:ephemeris -- --offline` refits from the cache with no network. Run `npm run data` afterwards. | Yes (first run) |

The app ships with the fitted tables. To refresh the M4 orbits, run `npm run small-bodies`, then `npm run data:offline` if the catalogue inputs are cached, or `npm run data` for a first catalogue build. Run `node scripts/sources-register.mjs` after updating the catalogue. Check the reports in `pipeline/reference/small-bodies/` with the corresponding files in `public/data/solar-system/ephemeris/`. Review each new solution, maximum error and segment join. Keep each report with its matching table. The fit uses separate dates for validation. [Orbit corrections](../Space_visualizer/Decisions/0014-small-body-orbit-corrections.md) records the measurements and date range.

To refresh the five M3.3 small-body solutions, run `npm run ephemerides -- --only=ceres,vesta,eris,makemake,haumea`. The build matches each JPL Small-Body Database orbit ID to every Horizons response header before fitting. If JPL changes the solution, refresh the vector set for that body together. Keep the condition code separate from the table error measured in kilometres. See [JPL Small-Body Database](../Space_visualizer/Data%20Sources/JPL%20Small-Body%20Database.md).

Review the resulting `git diff` before committing refreshed data.

Existing flat cache entries remain readable. New downloads store their bodies in `<cacheName>.generations/` and publish `<cacheName>.current.json` to select the current body. Use the pipeline cache readers when consuming the cache from code. Identical downloads reuse a body on filesystems that support hard links. Older generations are retained for readers that already obtained their paths.

### Refreshing the textures

See the Imagery section of the README: `npm run textures`, `npm run textures:hd`, `npm run textures -- --offline` and `npm run textures:verify`.

Ten moon products add about 1.30 GB to the source cache. USGS supplies individual TIFFs for Phobos, Io, Europa, Ganymede, Callisto, Enceladus, Titan, Iapetus and Triton. Mimas uses the global GeoTIFF inside `Cassini_DLR_Mimas.zip`. The build checks map orientation and projection. Deimos uses its display colour. New Horizons and Dawn supply another four greyscale maps for Pluto, Charon, Ceres and Vesta. The pipeline treats missing pixels before downsampling. The vault note [USGS moon and dwarf planet mosaics](../Space_visualizer/Data%20Sources/USGS%20moon%20and%20dwarf%20planet%20mosaics.md) lists the products and limits.

HD tiers (4k/8k) are only requested when their files exist at the moment the dev server or build starts, so **restart `npm run dev` after `npm run textures:hd`**.

### Mission geometry

The browser and normal builds use the committed files. Only regenerating them needs Python with NumPy and SpiceyPy. In a virtual environment with Python 3.14, run `python -m pip install numpy==2.5.5 spiceypy==8.4.0`, then `npm run shapes`. The converter caches the three reviewed kernels in `pipeline/raw/shapes/`. To replay them use `npm run shapes -- --offline`. Check the digests and the [product review](../Space_visualizer/Data%20Sources/NAIF%20asteroid%20shapes.md) before changing versions. To rebuild the optional Eros map, run `npm run eros:albedo` after the shapes. Allow about 304 MB of downloads for the 512Q kernel and the cylindrical filter 4 ZIP entries. The converter uses HTTP byte ranges and verifies SHA-256 before using cached files. For subsequent runs use `npm run eros:albedo -- --offline`. Run `python pipeline/scripts/test_eros_albedo.py` to check projection conventions, masks and orientation controls. Only the 512 KiB display grid and a reference label are versioned for this layer. A changed source requires review before updating the pinned hashes.

Run `npm run data:offline` with cached catalogue inputs and `npm test` to check publication and references.

For a **new** curated asteroid, build its orbit and report, then run `npm run exhibit -- --offline` before the catalogue build. The Exhibit step uses the shared illustrative colour for a new body without imagery. The catalogue requires an Exhibit reference for every body.

## 7. Troubleshooting

| Symptom | Fix |
|---|---|
| "3D graphics are not available" | WebGL is off or unsupported. Turn on hardware acceleration in the browser settings and update the browser and graphics driver. |
| "Could not load the data" | `public/data/` is missing or invalid. Run `git checkout -- public/data` to restore the committed files, or `npm run data` to regenerate them. |
| `npm install` prints `EBADENGINE` warnings | Your Node.js is older than a dependency wants. Upgrade to Node.js 24.15 or newer. |
| Port 5173 already in use | Vite picks the next free port and prints it; use that address. |
| `npm run e2e` says the browser is missing | Run `npx playwright install chromium`. |
| `npm run data` fails with a network error | A source may be temporarily down. Run `npm run data:offline` to rebuild from the cache, or try again later. The committed data stays unchanged on failure. |
| Texture build fails a validation (for example the Mars peak check) | The source product may have changed layout. Run `npm run textures:verify`, and see the vault's Data Sources notes. |
| Very slow in a VM or remote desktop | There is probably no real GPU. Auto drops straight to Low when frames over 250 ms come back to back: three in a row, or at least two in a row totalling more than 1 s (any normal frame resets the count). This cannot happen in the first 5 s after start-up or after choosing Auto; the median rule (steps down above 20 ms) starts after a 3 s warm-up. Low can still be slow on a software renderer: force it from the start with `?quality=low`, and add `&fx=0` to turn camera effects off. |
| Tour stops immediately | Any key, click, wheel or touch ends it by design. Start it with **T** or the Tour button and leave the mouse and keyboard alone. |
| Black planets | A shader failed to compile. Check the browser console for `THREE.WebGLProgram`, and report the GPU and browser. |

## 8. Where things are

| Path | Contents |
|---|---|
| `src/core/` | Astronomy and data logic in pure TypeScript: time scales, orbit calculations, rotation models, data schemas |
| `src/state/` | App state (time, selection, view, loaded catalogue) |
| `src/scene/`, `src/camera/` | 3D scene and camera views (React Three Fiber) |
| `src/ui/` | Interface: header, control panel, facts drawer, bottom bar, hotkeys |
| `pipeline/` | Data pipeline: downloads, parsers, validation, Horizons reference |
| `public/data/` | Generated data the app loads |
| `e2e/` | End-to-end browser tests |
| `Space_visualizer/` | Project documentation as an [Obsidian](https://obsidian.md/) vault: design spec, plans, architecture notes, data-source notes, decisions, changelog. The notes are plain Markdown and also readable on GitHub. |

### Rebuilding Exhibit data

Run `npm run textures`, then `npm run exhibit`, then `npm run data:offline`. If the source rasters are already cached, `npm run exhibit -- --offline` builds all 35 models without a network connection. The Exhibit build reads `public/textures/imagery.json` directly. Regenerate the textures first when adding a product. The large inputs live under `pipeline/raw/textures/`. The 35 models and `index.json` are committed under `public/data/solar-system/exhibit/`. A normal catalogue rebuild reads these small files and checks their hashes before writing.
