---
title: Changelog
tags: [log]
---

# Changelog

Back to [[Home]]

## 2026-10-04
- Design brainstormed and drafted: [[2026-10-04-solar-system-visualizer-design]].
- Vault structure set up: Home, Specs, Changelog.
- Spec approved. M1 implementation plan written: [[2026-10-04-m1-foundation]].
- Planning research: JPL Horizons checks showed JPL's published 1800–2050 accuracy for Neptune is optimistic (up to ~4.5× in direction, ~7× in distance), so the spec now requires showing measured accuracy. Rotation models will come from NASA NAIF's machine-readable `pck00011.tpc` (IAU 2015 values).

## 2026-10-04 — M1 Foundation implemented
- Sun and eight planets at real positions for any date (JPL approximate elements; error measured against JPL Horizons and shown in the app), IAU-oriented ellipsoids, orbit lines, labels.
- Orbit and Follow camera views (with "Rotate with body"), smooth log-distance transitions; Readable / True-scale modes.
- Time controls (real time to 1 year/s, reverse, go-to-date for −4712 to 9999, accuracy warnings).
- Info panel: NASA descriptions, physical and orbital facts, every value with a numbered citation and source list; live distances; accuracy lines.
- Data pipeline: JPL, NSSDCA, NAIF and NASA Science sources, validated; see [[pipeline]]. 280 unit tests, 5 end-to-end tests.
- Fixed during the visual check: labels stuck in a corner (frame ordering with drei Html), label roots remounting at startup, labels drawn over panels.
- Known limits: Earth drawn at the Earth–Moon barycentre (Moon arrives in M2); illustrative colours (official textures in M3).
## 2026-10-04 — M1 final review
- Independent review: ready with fixes, no critical issues. Fixed: co-rotating Follow kept the body upright (it used to rock by its axial tilt), the Sun's panel now shows distance and light time from Earth, light time never reads `8 min 60 s`, light time and accuracy figures carry citations, leaving Follow keeps orbiting the followed body, scrolling over labels zooms.
- Deferred minor items are listed in the M1 execution ledger and should be picked up in M2 planning.

## 2026-10-04 — Repository docs
- Added `README.md` (project description, quick start, data sources) and `docs/SETUP.md` (requirements, running, testing, refreshing data, troubleshooting). Set the GitHub repository description and topics.

## 2026-10-04 — M2 design
- Feedback after M1: richer per-body detail first, and much more advanced graphics (reference: sael.net and advanced Opus 5.5 projects).
- Brainstormed and drafted [[2026-10-04-m2-cinematic-and-rich-bodies-design]]: M2a cinematic graphics and Realistic mode, M2b rich body detail, M2c Exhibit mode; later milestones renumbered M3–M7.
- M2 spec approved.

## 2026-10-05 — M2a.1 plan
- Wrote [[2026-10-04-m2a1-imagery-and-shading]] (18 tasks). M2a is split in two: M2a.1 covers imagery and Realistic shading; M2a.2 will cover effects, adaptive quality and the new interface.
- Planning research:
  - verified every imagery source URL and size (Blue Marble, Black Marble, GEBCO, USGS Mars Viking/MOLA and Mercury MESSENGER, Hubble OPAL, NASA SVS Deep Star Maps);
  - worked out the star map's orientation from catalogue stars;
  - confirmed that three's EXR loader runs in Node;
  - confirmed that the NSSDCA ring fact sheets give official ring radii, optical depth and albedo.
- Scope rulings, recorded in the plan:
  - one Blue Marble month and the latest OPAL map per planet;
  - Moon imagery moves to M2b and the Venus radar view to M2a.2;
  - KTX2 is deferred (WebP tiers are used instead).

## 2026-10-05 — M2a.1 Imagery and Realistic shading implemented
- Official imagery from 13 sources (NASA Blue Marble, Black Marble, clouds, GEBCO; USGS Mars and Mercury; Hubble OPAL giant-planet maps; NASA Deep Star Maps sky), built into WebP tiers by `npm run textures` ([[0006-webp-tiers-ktx2-deferred]]). About 13.1 MB committed.
- Custom WebGL2 shaders per body type: terminator, Lommel-Seeliger and GGX, Earth night lights and cloud shadows, atmosphere scattering, eclipses ([[0005-webgl2-custom-shaders]]).
- Saturn and Uranus rings from NSSDCA ring tables with ring and planet shadows; illustrative Venus clouds, Sun surface and corona.
- NASA Deep Star Maps sky with credit.
- Shareable URL views (`jd`, `date`, `pause`, `target`, `dist`, `az`, `azSun`, `el`, `tier`).
- Info panel Imagery section: every layer cited, procedural visuals labelled illustrative.
- Six golden screenshots in `Assets/m2a1-golden/`; an e2e pixel guard on the Earth view. Details in [[scene]] and [[pipeline]].
- Final-review fixes: no impossible texture tiers (imagery.json lists only what the build produces; OPAL tiers never exceed their source width), a shared ref-counted texture cache (night, clouds and ring textures upload once), exaggerated relief labelled illustrative, Saturn outer ring edge is the cited F ring radius (139,826 km).

## 2026-10-05 — M2a.2 plan
- Wrote [[2026-10-05-m2a2-cinematic-effects-and-quality]] (10 tasks): the effects stack (bloom, god rays, lens flare, streaks, depth of field, exposure, filmic tone mapping, chromatic aberration, vignette, grain), the Camera-effects toggle, the High/Medium/Low/Auto quality presets with the frame-time controller, and the M2a.1 carry-over texture fixes.
- The remaining M2a scope is split into its own section, M2a.3: the interface redesign (spec §4), Tour mode and the Venus radar toggle. Each section gets its own PR.
- Planning research: postprocessing 6.39 supports the logarithmic depth buffer for depth of field and god rays. The built-in lens-flare occlusion raycast is unreliable at solar-system scale, so the plan computes Sun visibility in float64 in core.

## 2026-10-07 — M2a.2 Cinematic effects and adaptive quality implemented
- Post-processing stack: bloom, god rays and lens flare, anamorphic streaks, depth of field, scene-driven exposure, AgX tone mapping, chromatic aberration, vignette and grain. See [[render]].
- Quality presets (High, Medium, Low) and an Auto mode that follows spec §5; Quality control and Camera-effects toggle in the top bar, keys **Q** and **E**, URL parameters `quality=` and `fx=`. HD texture tiers are requested only if present in the build.
- [[0007-tone-mapping-and-exposure]]: AgX chosen over ACES, plus the exposure rule and two checklist waivers (cloud shadows in golden 1; flare and rays on the close-up Sun, checked on the far-Sun view instead).
- Real-GPU probe `npm run perf`. On this machine (integrated Intel UHD) Auto settles at Low; High and Medium miss 16.7 ms. God rays plus flare are the most expensive pass, then depth of field. Numbers in [[render]].
- Carry-overs for M2a.3 and M2b recorded in [[2026-10-05-m2a1-carry-over]].
- Final-review fixes:
  - Auto drops straight to Low on sustained long frames (it stayed at High at 1 fps). It backs off a step-up that is reversed, ignores hidden frames, and restarts from the initial level when Auto is entered.
  - A tier change loads the wanted tier directly, with no 1k flash.
  - Depth of field stays mounted, so selecting no longer rebuilds the composer: the hitch went from 367 ms to none.
  - Low runs as one pass, and the unused MSAA backbuffer is gone.
  - Q and E ignore modifier keys and auto-repeat.
  - God-ray masking by bodies was traced to the composer's `autoClear` and left for a ruling.
  - Details in [[render]].

## 2026-10-07 — M2a.3 plan written
- Implementation plan: [[2026-10-07-m2a3-interface-and-tour]], awaiting review. Twelve tasks:
  - the two M2a.2 residuals first: Auto dropping to Low on start-up hitches, and god rays not masked by bodies;
  - the spec §4 interface: header with cited chips and narrative, glass control panel, facts & sources drawer, bottom bar with timeline and Tour, decluttered pill labels;
  - Tour mode (spec §5);
  - the Venus Magellan radar view (USGS C3-MDIR mosaic, public domain, verified 2026-10-07);
  - phone layout and motion polish, then e2e coverage, goldens and docs.

## 2026-10-08 — M2a.3 Interface redesign, Tour and Venus radar implemented
- **Interface (spec §4):** a header that shows the overview or the selected body (cited chips and a narrative built only from cited facts), a frosted-glass control panel, a facts and sources drawer (**F**), a bottom bar with the date, time controls, Go to date, Tour button and a 1800-2050 timeline, and pill labels that declutter. Header and drawer share one citation numbering. Keys: **1**/**2**/**Esc**, **T** tour, **Q** quality, **E** effects, **F** drawer, all owned by `hotkeys.ts`. See [[ui]].
- **Tour:** the Sun, the planets by distance, then the overview: 5 s flights and 7 s dwells on the lit side, selecting each body. Any input exits; reduced motion means cuts; time is never changed. See [[camera]].
- **Venus radar:** the USGS Magellan C3-MDIR mosaic as a drawer toggle (`?radar=1`), labelled as radar and not visible light, with a Maxwell Montes orientation check (ratio 1.68). New source note [[USGS Venus Magellan C3-MDIR Mosaic]]; see [[pipeline]].
- **Phone layout:** compact header and bottom bar, the drawer as a sheet between them, a collapsible Controls dropdown; panels never overlap (layout tests at 390x844, 800x1000, 1024x768, 1100x800 and 1280x720; the control panel collapses behind Controls at 1140 px and narrower and the drawer sits under the header at 940 px and narrower).
- **Final review fixes:** the header and control panel no longer overlap at tablet widths; Space/Enter on the Tour button stops the tour; 2 during the tour ends in Follow; the Venus radar view is tagged on screen and its notes match what is shown; hotkeys work after the slider or a checkbox had focus; F needs a selection; header and drawer live values update at 4 Hz.
- **M2a.2 residuals fixed first:** Auto counts only consecutive long frames and cannot drop in the first 5 s ([[render]]); god rays are masked by bodies (composer `autoClear={false}`, proxy at 1.02 R, golden `3d-sun-partial`; [[0007-tone-mapping-and-exposure]]).
- Twelve golden screenshots in `Assets/m2a3-golden/`; new end-to-end tests for the header, Tour, labels, the drawer and the layout matrix. Carry-over: [[2026-10-05-m2a1-carry-over]] (done items marked; "From M2a.3" lists what was deferred).

## 2026-10-10 — Stacked PRs, M2b.1 design, and chat history in the vault
- **Pull requests:** M2a.2 and M2a.3 were pushed as stacked PRs, #3 (base `m2a1-imagery`) and #4 (base `m2a2-cinematic`). #2 stays M2a.1 only.
- **M2b split:** M2b (rich body detail) was brainstormed and split into five sections: M2b.1 data, M2b.2 the Moon, M2b.3 cutaway and charts, M2b.4 pins and fields, M2b.5 chapters.
- **M2b.1:** the spec [[2026-10-10-m2b1-body-details-design]] was approved, and the plan [[2026-10-10-m2b1-body-details]] was written after checking the real source formats. At the user's request, Tasks 1–4 were done first: the schema and checks, the fact-sheet parser, the Gazetteer readers and the quote checks.
- **Vault process:** `Sessions/` was started, because the user wants the chat history kept in the vault. [[Start here]] was added for new chats: goals, working agreements, process, environment and current state. Execution rulings are now copied into each plan's "Execution record" before scratch files are deleted.

## 2026-10-16 — M2b.1 Body details data implemented
- **Cited details for all nine bodies** (the Sun and eight planets), one file each in `public/data/solar-system/details/<id>.json`, loaded on demand when a body is selected and never at startup. Model and checks in `src/core/details` ([[core]]); the store in [[state]]; the drawer sections in [[ui]].
- **Content:**
  - **Interior:** layers for the Sun, Mercury, Earth and Mars from curated official pages, each with its source sentence checked by the build. The other five planets show none, because no official numeric source exists.
  - **Atmosphere** (all bodies, the Sun's photosphere included) and **magnetic field** (a dipole, "no global field" or a note) parsed from the NSSDCA fact sheets.
  - **Key missions:** 43 mission entries (39 distinct missions: Voyager 1 and 2 and a few others repeat across bodies), in launch order, from official NASA, ESA and JAXA pages, plus a discovery entry for every body except Earth and the Sun. Apollo 8 is not listed under Earth: it orbited the Moon, so it moves to the Moon in M2b.2.
  - **Named features:** the 200 largest approved Gazetteer features for Mercury, Venus and Mars (the drawer shows the top 10 and the total).
- **Pipeline:** fact-sheet parser, a zip and `.dbf` reader written in the repo (no dependency), the Gazetteer selector, the quoted-reference checks and `buildDetails`; see [[pipeline]]. The sources are [[NSSDCA Planet Fact Sheets]], [[USGS Gazetteer of Planetary Nomenclature]] and [[NASA mission and science pages (curated)]]. `npm run data` now also fetches about 12 MB of Gazetteer zips and the curated pages; `npm run data:offline` rebuilds from the cache.
- **Citations:** details sources are numbered after the existing ones, so no number shown before the details load ever changes. The header gains a cited details sentence (main gas, field). A moon now reads "orbits <parent>", not "circles the Sun" (carry-over item done).
- **Failure handling:** a missing or failing details file shows "Details unavailable" with Retry; the rest of the drawer keeps working.
- **Tests:** 690 unit tests (after the whole-branch fix wave); `e2e/details.spec.ts` (three end-to-end tests: no details request at startup, Mars shows all five cited sections, a blocked file shows the unavailable state). Screenshots in `Assets/m2b1/`.
- **Whole-branch review fixes:** the Interior rows show each bound in the form its source states it (for example Mars core "from radius 1,500–2,100 km to the centre", Sun core "from 25 % of the radius to the centre", Earth mantle "from 30 km deep to radius 3,485 km"), never a derived kilometre figure; each bound records its `from` and stated numbers in the data (the stored radii are unchanged for the M2b.3 cutaway); Mars' core state "liquid" now cites the InSight page. Numbers no longer gain digits (Mercury's dipole reads 0.002; ppm uncertainties read "± 1,000"). The header says "aligned with its spin axis" for a 0° tilt; Mercury's Atmosphere shows no column-abundance basis line. Each source page is listed once (four duplicate pairs merged), Gazetteer citations link the web page rather than the zip, Parker Solar Probe, Solar Orbiter, SOHO and Ulysses are typed orbiter as their pages say, and the Discovery line no longer shows the unquoted method.
- Carry-over: [[2026-10-05-m2a1-carry-over]] ("From M2b.1" lists what was deferred).
- **Pull request:** `m2b1-details` was pushed as PR #5, stacked on #4 (base `m2a3-interface`). The stack #1 → #5 is open and not merged.

## 2026-10-16 to 2026-10-29 — Cloud sessions plan (not committed yet)
- **Cloud notes:** a plan for using Claude Code cloud sessions to speed up the work: [[Cloud sessions]] (the guide a cloud session reads first), [[2026-10-16-cloud-task-queue]] (ten self-contained jobs, Q1–Q10, in parallel waves) and [[2026-10-16-cloud-sessions-setup]] (GitHub App, an environment with Node 24 and Chromium, a network allowlist for the science sites, CI). Linked from [[Start here]] and Home.
- **Repo files:** on 2026-10-29 the repo-root `CLAUDE.md`, a cloud-only `SessionStart` hook (`.claude/settings.json`, `scripts/cloud-session-start.sh`) and a local branch `cloud-setup` were added.
- **Status:** none of this is committed or pushed yet. No app code has changed since M2b.1. See [[2026-10-29-session-vault-check]].

## 2026-10-30 — M2b.2 The Moon implemented
- **The Moon at its real position** for 1800 to 2051: JPL Horizons geocentric vectors compressed to a Chebyshev table (16-day segments, degree 12, 1.88 MB), within 0.904 km (0.4792 arcsec) of Horizons on 366,720 held-out samples. Outside that range the JPL mean elements give the position; they are off by up to about 175 degrees at the far dates, and the app shows that number. Decision: [[0008-moon-chebyshev-table]]. Code: `chebyshev`, `meanElements`, `system`, `phase` in [[core]].
- **Earth moved off the barycentre:** it now sits at the Earth-Moon barycentre minus 0.0121506 times the Moon's offset (mass ratio from [[NAIF GM DE440]]). A new Earth centre check against Horizons reads 2,190 km (11.8 arcsec), which is Earth's own approximate-barycentre error.
- **Header and drawer:** subtitle "Moon of Earth · 384,400 km", a Phase chip, distances in km (`formatKm`), "The Moon orbits Earth every 27.3 days at an average 384,400 km" (no more "0.00 AU"), accuracy lines for the table and the mean elements, and citations for Earth's barycentre sources. See [[ui]].
- **Scene:** a lunar orbit line, a rule that hides a moon while readable-scale inflation puts it inside its parent's drawn disc, a 3 px minimum, a Tour stop; Lommel-Seeliger shading with relief, earthshine, a copper eclipse tint and an eclipse-aware atmosphere shell. See [[scene]].
- **Details:** exosphere number densities (9 gases, upper limits), crust, mantle and core from NASA's Moon pages, the Moon's weak field, 12 missions (Apollo 8 moved here), and the Gazetteer's largest Moon features. No Discovery section: no official sentence found.
- **Imagery:** [[NASA SVS CGI Moon Kit]] colour (LROC) and relief (LOLA, x2, illustrative); 17.5 MB committed. Reader fix: sharp rescaled unsigned 16-bit greys, so a repo reader handles them.
- **Sources and pipeline:** [[JPL Planetary Satellite Mean Elements]], [[NAIF GM DE440]], [[NSSDCA Moon Fact Sheet]]; `npm run moon:ephemeris` (about 20 minutes first run); the Horizons reference grew from 72 to 81 vectors. See [[pipeline]].
- **Tests:** 797 unit tests, typecheck clean, 93 end-to-end tests. Six Moon golden views in `Assets/m2b2/`, with the tuned shading values, in [[2026-10-29-m2b2-moon]].
- Whole-branch review done (entry below); pushed on 2026-10-30 as PR #6. Open questions are in [[2026-10-29-session-m2b2-moon]]. Carry-over: [[2026-10-05-m2a1-carry-over]] ("From M2b.2").

## 2026-10-30 — M2b.2 whole-branch review fixes
- The Moon is no longer hidden when Earth is behind it close up; hiding applies only when readable-scale inflation causes the overlap.
- Outside the Horizons table the Moon's distances, phase and light time cite the mean elements, and the status bar reads out of range.
- The Moon's orbit line uses one model, so it has no kink at the table edge.
- The held-out sample count is 366,720 (it counted samples past the table end before). Doc fixes in [[0008-moon-chebyshev-table]], [[core]] and [[scene]]. Details: [[2026-10-29-m2b2-moon]].

## 2026-11-06 — M2b.3 Explore mode implemented
- **Explore** (header button, key **X**, or `?target=<id>&explore=1&view=whole|exploded|section`): one body fills the screen and the normal interface steps aside until the body has closed. Views: Whole, **Exploded** (caps lift apart, up to 1.8 body radii) and **Half-section** (a flat cut turned 45 degrees from the camera). Keys 1, 2, 3 switch views, Esc closes the chart and then leaves. Time pauses and returns as it was; the camera returns to where it was.
- Floating labels with leader lines for each layer (name, state, cited bound, `[n]`, Estimate or Illustrative size tags), a layer card with sources, numbered dots and a Layers list on phones.
- **Composition chart:** a bottom strip with the top gases, and a full ranked-bar chart on one log scale with a table view. The Moon's exosphere has its own axis (upper limits).
- **Interiors for Venus, Jupiter, Saturn, Uranus and Neptune** (every body now has one): layer names, states and compositions from NASA, sizes from four peer-reviewed papers where they could be cited, marked **Estimate**. Uranus and Neptune have no citable sizes and read "Layer sizes are not to scale". Decision [[0009-peer-reviewed-papers-for-estimates]]; the papers and rejected candidates are in [[Peer-reviewed papers (interior estimates)]].
- Schema: interior layers gain `estimate` and `sizeKind` (`cited`, `estimate`, `illustrative`); illustrative layers have no bounds and share the radius evenly (`resolveLayerRanges`). The pipeline accepts paper sources (`kind`, `doi`, `journal`, `quoteUrl`; trusted journals, open-copy hosts), with the same quote check.
- Scene: a shader-space cut, caps and cut faces per layer, analytic picking, other bodies dimmed to 25 %, rings hidden, the Sun's flare and rays faded in any Explore session. Interior colours are illustrative (labelled) and use a small bounded negative in the saturation push so amber survives AgX.
- Tests: 988 unit tests, typecheck clean, 118 end-to-end tests passed before the last fix rounds, 25 targeted after. Six golden views in `Assets/m2b3/`.
- Spec [[2026-10-30-m2b3-explore-interior-design]] (approved, with "Amended while building" notes), plan [[2026-10-30-m2b3-explore-interior]] (rulings and research log in its Execution record), session [[2026-10-30-session-m2b3-explore]]. Carry-over: [[2026-10-05-m2a1-carry-over]] ("From M2b.3").
- **Status:** on branch `m2b3-explore`, stacked on `cloud-setup` (PR #7). Not pushed; no PR is open.

## 2026-11-14 — M2b.3 whole-branch review fix wave
- **Depth ruler** beside the Half-section cut: surface (0 km) to the centre, a tick at each layer boundary with its cited depth and `[n]`; paper bounds say Estimate; hidden on phones.
- **Soft bands for dilute cores:** Jupiter's dilute core and Saturn's diffuse core carry a cited, quote-checked `gradual` boundary and are drawn with a soft band and no line; the layer card says the soft edge is illustrative. The data records the cited radius the bounds were converted with (`interior.radiusKm`) and fails above 8 layers.
- Explore shows loading, "No interior data yet" and "Could not load the interior." with Retry. The facts drawer's interior rows carry the Estimate and Illustrative size tags.
- Esc steps back chart, card, then Explore. Other bodies take no clicks in Explore; pan is ignored; a turned phone reframes the body. The interface fades out and back in. Every `[n]` in Explore names its source and points at a Sources list in the chart panel.
- While open, Saturn's black map band and the Uranus and Neptune map streaks are filled (Explore only); drawn layers tile the radius, so Mars's core shows no seam.
- New goldens: Saturn Half-section, Uranus Exploded. Details in the plan's "Whole-branch review".
- Scoped re-review (2026-11-15): approved with minors, fixed. The ruler's and labels' `[n]` name their source on hover; the citation lists cover the interior radius, gradual sentences and the chart note; Saturn's metallic hydrogen card says its soft lower edge comes from a research paper; focus stays in Explore when Retry or the card goes away.

## 2026-11-15 — M2b.4a Feature pins implemented
- **Explore has two tabs, Surface and Interior.** Explore opens on Surface, seen from the sunlit side (35 degrees off the Sun's direction). Interior holds Exploded and Half-section and reopens the one used last. Keys: **1** Surface, **2** Exploded, **3** Half-section; **Esc** steps back the chart, the layer card, the feature card, the feature list, then Explore. URL: `view=surface|exploded|section` (`view=whole` still works) and `feature=<id>`. See [[ui]], [[state]], [[camera]].
- **Landmark pins on the globe:** a white dot on each landmark and, on the facing side, its name beside the globe with a thin leader; cyan when selected; numbered dots on phones. Clicking a pin or a name turns the view to it (0.8 s; a cut under reduced motion) and opens a card: the type with its plain meaning, the official sentence, size, position, what it is named for and the approval year, each cited. See [[scene]].
- **All features list with search:** every feature in the data (the 200 largest per body plus the landmarks; "Landmarks (21)" for Earth), landmarks first, then largest first; the search ignores case and accents. A non-landmark picked from it gets a temporary pin.
- **Landmarks:** Mercury 16, Venus 16, the Moon 16, Mars 17, Earth 21, each with a quote-checked sentence from NASA, USGS or ESA; 35 type meanings from the USGS descriptor terms. Earth positions come from USGS GNIS (13 in the United States, 8 in Antarctica); the NGA GEOnet Names Server could not be reached, so Earth has none elsewhere (open for the user). Decision [[0010-names-databases-for-earth-positions]]; data note [[Earth names databases (GNIS, GNS)]].
- **Mercury data fix:** the Gazetteer's file lists some features twice. The build now keeps one row per feature (200 distinct features for Mercury); the approved total went from 614 to 606, and the facts drawer's Mercury list changed with it. The build fails on a duplicate feature id. See [[USGS Gazetteer of Planetary Nomenclature]].
- **Placement guards** in `npm test` prove, on the committed maps, that pins land on their features on Mercury, Venus (radar), the Moon, Mars and Earth, and fail a mirrored or half-turned map. This closes the old Venus mirror item. See [[pipeline]].
- **Venus shows its radar map on Surface**, with the "Radar view · not visible light" tag in the overlay; the user's own setting returns on leaving.
- **Fix:** hidden interior phone dots were drawn at the top-left corner (a CSS `display` rule beat the `hidden` attribute).
- **Tests:** 1,197 unit tests, typecheck clean, 144 end-to-end tests (one full run: 137 passed; six canvas-wait timeouts under machine load passed on a re-run, and one new layout assertion was corrected). Six new golden views in `Assets/m2b4a/`; the eight M2b.3 Explore goldens re-shot in `Assets/m2b3/`.
- Spec [[2026-11-15-m2b4a-feature-pins-design]] (approved, with "Amended while building" in §12a), plan [[2026-11-15-m2b4a-feature-pins]] (rulings and research logs in its Execution record), session [[2026-11-15-session-m2b4-pins]]. Carry-over: [[2026-10-05-m2a1-carry-over]] ("From M2b.4a").
- **Status:** on branch `m2b4a-pins` (from `main`). The whole-branch review is still to do. Not pushed; no PR is open.

## 2026-11-16 — M2b.4a Task 12: Earth landmarks from other official sources
- The user, after the NGA GEOnet Names Server could not be reached: "it didn't work use other official sources that have similar data". Rule widened in [[0010-names-databases-for-earth-positions]] (second decision): a government agency or intergovernmental names dataset with coordinates, fetchable with no key, licence allowing use with attribution; a national source only for its own country.
- **Earth has 43 landmarks** (was 21, all kept as they were): 12 volcanoes from NOAA NCEI's Volcano Locations Database, 4 undersea features from the IHO-IOC GEBCO Gazetteer of Undersea Feature Names, 4 Canadian places from Natural Resources Canada, 2 New Zealand places from LINZ. Every continent and the Atlantic and Pacific now have landmarks; Australia does not (no licence stated for its gazetteer). The list reads "Landmarks (43)".
- The pipeline's names databases are now a registry (`NAMES_SOURCES`); each record must be cited on its own database's host, and a national record must lie in its country by its own territory field. GNS stays in the registry, not in use.
- Two new Earth placement guards (Hudson Bay, Fujisan); a mirror or half-turn is now caught by at least two guards.
- Tests: 1,231 unit tests, typecheck clean, end-to-end `features` and `golden` 44 of 44; the Earth golden re-shot. Data source note [[Earth names databases (GNIS, GNS)]]; the research log is in the plan's Execution record ("Task 12").

## 2026-11-16 — M2b.4a after the PR: size note and feature light
- The four new Earth position sources are accepted by the user ("use the new sources"). The build scratch folder is deleted.
- Feature cards say why two sizes show when the quoted sentence and the Size row differ (ten cards).
- A selected feature on the night side gets a soft, illustrative pool of light.
- A test proves that dragging turns the globe in Explore. The opening view is unchanged.
- Left for later by the user: closing the list on pick; Tab reaching the pins.
- Earth landmarks show their common name, with the database's name beside the position (ten cards). The feature light is labelled "Feature light · illustrative" while it shows.

## 2026-11-19 — M2b.4a Task 13: Australia and better landmark sentences
- The user: "keep australia", "fix the weak scentences". Australian positions now come from Geoscience Australia's Composite Gazetteer of Australia, under Geoscience Australia's site licence (CC BY 4.0; the dataset states none). Only records of a state or mainland territory count. Decision [[0010-names-databases-for-earth-positions]] (third decision); source note [[Earth names databases (GNIS, GNS)]].
- **Earth has 49 landmarks:** Uluru, Kati Thanda-Lake Eyre, Shark Bay, K'gari, Wolfe Creek Crater and Gosses Bluff added. Uluru is a new placement guard.
- **Better sentences** for Kandinsky, Apollodorus, Mendelssohn, Elysium Planitia, Meteor Crater, Yellowstone Caldera, Aoraki/Mount Cook, Mount Pinatubo and Whakaari / White Island. Dropped for want of a good official sentence: Nathair Facula, Fonteyn (Mercury, now 14), Sif Mons (Venus, now 15). Kept for the user: Gula Mons, Sapas Mons, Mare Imbrium, Meridiani Planum.

## 2026-11-19 — Project handbook
- New `Handbook/` in the vault, at the user's request ("fully document the methodology and general structure as well as code quality and requirements used in this project, everything used as a rule everything used as a source and the logic behind every decision and every source"): [[Handbook]], [[Methodology]], [[Structure]], [[Code quality and requirements]], [[Rules]], [[Sources register]], [[Decision register]].
- The sources register is generated from the committed data by `scripts/sources-register.mjs` (216 sources in 10 families, each with what it supplies).

## 2026-11-19 — Weak sentences and the online data build
- Apollodorus has a better landmark sentence; five other weak sentences were checked again and kept, with reasons in [[2026-11-15-m2b4a-feature-pins]].
- `npm run data` passes online again: Venera 7 and 13 cite the NSSDCA Venus Exploration Timeline; an empty page no longer overwrites the cache; fetches time out after two minutes.

## 2026-11-19 — M2b.4b spec and plan
- Spec [[2026-11-19-m2b4b-fields-and-aurora-design]] and plan [[2026-11-19-m2b4b-fields-and-aurora]]: a Fields tab with field lines, a magnetopause, particles and aurora. Written on the builder's judgement at the user's request; not built yet.
- Task 1 field geometry is reviewed and fixed. Field-line feet and aurora ovals sit on flattened planets. A tilt with no stated direction draws nothing. The magnetopause tail can stop at a set length. See the plan's Execution record.

## 2026-11-20 — M2b.4b Fields and aurora implemented
- **Explore has a third tab, Fields** (key **4**, URL `view=fields`). It draws the explored planet's magnetic field: lines from the cited tilt, turning with the planet; flowing particles; a magnetopause whose nose faces the Sun at its quoted distance; aurora ovals about the magnetic poles. The shapes, particles and colours are illustrative and labelled "Field lines · illustrative shape" and "Aurora · illustrative". Low quality draws half the lines and no particles; reduced motion stops all motion. See [[scene]], [[ui]], [[state]], [[camera]].
- **A Fields card** with every number cited: dipole strength, tilt (Earth's dipole pole), offset ("not drawn"), surface field, the magnetopause as quoted, and the aurora latitude where stated. Bodies with no global field show their cited sentence; Mars adds a sentence on its crustal magnetism.
- **New curated data:** `pipeline/reference/fields.json`, quote-checked like the other curated files. Earth's magnetopause (6 to 10 radii) and oval latitude (65 to 70 degrees); Jupiter's magnetopause (three to seven million km, from the Voyager fact sheet); aurora sentences for Earth, Jupiter, Saturn, Uranus and Neptune. No NASA or ESA page states a magnetopause distance for Mercury, Saturn, Uranus or Neptune, so none is drawn. 222 sources. Data note [[Magnetosphere and aurora sentences (curated)]].
- **Tilt directions:** Jupiter's tilt longitude is read west and Neptune's east, from NASA pages; Uranus's names the southern end of the axis (from the model's coefficients). Uranus and Neptune's cards say "direction as at the Voyager 2 flyby".
- **Tests:** 1,375 unit tests in 131 files, typecheck clean; the focused end-to-end set passed 128 of 128 in one run. Four new golden views in `Assets/m2b4b/`.
- Spec [[2026-11-19-m2b4b-fields-and-aurora-design]] ("Amended while building" in §12), plan [[2026-11-19-m2b4b-fields-and-aurora]] (rulings in its Execution record), session [[2026-11-19-session-m2b4b-fields]]. Carry-over: [[2026-10-05-m2a1-carry-over]] ("From M2b.4b").
- **Status:** on branch `m2b4b-fields` (from `m2b4a-pins`). Not pushed; no PR is open.

## 2026-11-20 — M2b.4b final review fixes
- **Fields framing:** choosing Fields turns the view so the Sun is to the side: the magnetosphere is seen side-on, with the tail across the screen. The frame is capped at 12 radii, so Jupiter opens on its inner shells with its globe clearly visible; zooming out shows its whole field. The frame fits the screen both ways. Zooming in reaches the cloud tops and the aurora. On a phone the body sits in the free area above the card. See [[camera]].
- **Fields card:** the Sources list now lists every source the card cites, also the aurora and note sentences; Venus, Mars, the Moon and the Sun now have a list.
- **Small fixes:** "No field data yet" for a body with no details file; Venus's radar tag on Fields when the radar toggle is on; the quote checker no longer reads a temperature as an angle; comments and one end-to-end check tightened.
- **Tests:** 1,405 unit tests in 131 files, typecheck clean; the focused end-to-end set: 128 of 128 passed in one run (17.6 min). The four Fields goldens re-shot in `Assets/m2b4b/`.
- Plan [[2026-11-19-m2b4b-fields-and-aurora]] ("Final review fix wave"); spec §12. A scoped re-review is still to do.

## 2026-11-27 — M2b.5 Chapters and the mission timeline implemented
- **Chapters:** Explore can play a short tour of the body. Key **C** (or the **Chapters** button in the bottom bar, or `chapter=overview|surface|interior|fields|missions`) starts it. A body gets up to five chapters (Overview, Surface, Interior, Fields, Missions), only those it has data for. Each beat sets an Explore scene and shows one caption of 6 to 16 seconds. Every number in a caption has a `[n]` link, and a caption has its own Sources list. No new data was added.
- **Controls:** a bar with Previous, Play or Pause, Next, a chapter list and a close button. While playing, the cards and the strip are hidden and the camera drifts at 1.5 degrees a second. Any key, click, drag, wheel or touch pauses; Esc only pauses. On a phone an open card, chart or missions panel hides the bar.
- **Mission timeline:** a **Missions** button in Explore opens a panel with one bar per mission on a time axis (launch, arrival, end; an open end for a mission still operating), each cited.
- **Tests:** 1,507 unit tests, typecheck clean; the focused end-to-end set passed 140 of 140 (24.1 min). Four goldens in `Assets/m2b5/`.
- Spec [[2026-11-26-m2b5-chapters-design]] (§12), plan [[2026-11-26-m2b5-chapters]] (rulings in its Execution record), session [[2026-11-26-session-m2b5-chapters]]. Carry-over: [[2026-10-05-m2a1-carry-over]] ("From M2b.5").
- **Final review (2026-11-27):** the whole-branch review found no Critical issue. Its fix wave: the Missions panel scrolls the marked row into view; interior layer names are cited, and every caption must have a cited part; the Earth Fields caption says "Dipole pole"; Venus no longer repeats a quote; "sample return" is spelled out; the Chapters button has `aria-keyshortcuts`; an import cycle is gone. The scoped re-review found every finding addressed. 1,518 unit tests, typecheck clean; chapters, golden and layout end-to-end 110 of 110.
- **Status:** on branch `m2b5-chapters` (from `m2b4b-fields`). Not pushed; no PR is open.

## 2026-11-28 — H1 Performance complete
- **Auto settles at Medium** on the dev machine (Intel UHD) in the Earth view, the Explore views and chapters playing. Before, it settled at Low in the normal views and stayed at High in Explore on a false 16.7 ms reading.
- **Measured first.** `npm run perf` covers eight views at each preset, Auto per view (45 s) and the effect breakdown. A frame-cost probe (GPU time per frame and per pass from the GPU timer; CPU time otherwise) runs in every build. The read-out hook and per-pass timing are dev only.
- **The flare returns early when hidden** and the god rays skip their sub-passes at opacity 0: the rays and flare pass fell from about 31 ms to 5.6 to 8.7 ms where the Sun is off screen. High looks the same (the golden guards pass).
- **Presets:** MSAA, resolution scales, depth of field, streaks and flare ghosts are preset values. **Medium has no MSAA, no depth of field and no streaks** (a change to the M2 quality table; the Medium GPU median in the Earth view fell from 61.5 to 13.9 ms). Medium keeps the flare ghosts.
- **Auto reads the GPU time:** it steps down on the larger of frame time and GPU time, steps up on GPU headroom, allows one designed probe, skips moving Explore transitions for at most 4 s, and steps down above 20 ms (was 18).
- **Small costs:** one cached reduced-motion query, no per-frame allocation in the orbit lines, `useSunFx`, the depth-of-field focus and Auto's median.
- **Freezes:** the 1 to 6 s Explore frames were a pacing backlog, not shader compiles. With the GPU timer on there is none over 250 ms, so no warm-up was written. Without the timer at High they remain; that case and the Sun-in-view cost at Medium moved to H2.
- **Targets:** T4, T5 and T6 met. T1 missed in `overview`, T2 by 0.9 ms in `explore-exploded`, T3 missed (`sun`: 38.0 ms GPU).
- **Tests:** 1,573 unit tests, typecheck clean; `npm run perf` 57 passed (23.0 min); 42 goldens passed. Six real-GPU screenshots in `Assets/h1/`.
- **Final review:** no Critical issues; two Important (Auto blocked a level for the whole session; a context loss turned the GPU timer off for good). One fix wave fixed both and nine smaller items; the scoped re-review found all eleven addressed. Tests after the wave: 1,582 unit tests, `npm run perf` 57 passed, e2e 38 of 39 (the Fields leave test moved to H2).
- Spec [[2026-11-27-h1-performance-design]] (§12), plan [[2026-11-27-h1-performance]] (rulings in its Execution record), session [[2026-11-27-session-h1-performance]]. Carry-over: [[2026-10-05-m2a1-carry-over]] ("From H1"). Architecture: [[render]].
- **Status:** H1 is complete: the whole-branch review, the fix wave and the scoped re-review are done; not pushed. On branch `h1-performance` (from `m2b5-chapters`).

## 2026-11-29 — Push, plans for Steps 2 to 6, H2 paused
- **Pushed (2026-11-28, the user: "push the code"):** PR #10 (`m2b4b-fields` into `m2b4a-pins`), PR #11 (`m2b5-chapters` into `m2b4b-fields`) and PR #12 (`h1-performance` into `m2b5-chapters`). PR #9 is still open. Nothing is merged. `h2-carry-over` is not pushed.
- **Plans written ahead and checked:** M2c Exhibit ([[2026-11-28-m2c-exhibit-design]]; plans [[2026-11-28-m2c1-stylized-data]], [[2026-11-28-m2c2-exhibit-style]], [[2026-11-28-m2c3-exhibit-staging]]; ADRs [[0011-exhibit-stylized-models]], [[0012-exhibit-staging-showroom]]; source [[USGS Venus Magellan Global Topography]]) and M3.0 ([[2026-11-28-m3-moons-and-dwarf-planets-design]], [[2026-11-28-m3-0-foundations]], [[0013-moon-and-dwarf-planet-positions]], [[USGS moon and dwarf planet mosaics]]). Step 6 is now "M3.0 Foundations", not "M3 design". Steps 7 to 10 have no plan.
- **H2 carry-over, Tasks 1 and 2:** the fetch layer (9534dc9, review clean: a cached file is used only when it came from the same URL) and the parser and build checks (0096dfd, not reviewed: unreadable dipole lines, reversed ranges and stale details files fail loudly). 1,602 unit tests, typecheck clean.
- **Stopped by the user (2026-11-29):** implementation paused. Nothing is built past H2 Task 2. See [[2026-11-28-session-push-plans-pause]] and [[2026-11-27-next-ten-steps]] (Rulings P7 and P8).

## 2026-11-29 to 2026-11-30 — H2 resumed

Reviewed the parser and build checks, fixed keyboard and focus handling in chapters and the facts drawer, and corrected Fields and tour camera handoffs. Verification and subsequent tasks are tracked in [[2026-11-28-session-h2-carry-over]].

## 2026-12-01 — H2 rendering and Explore transitions

- Medium renders the Sun’s flare at quarter resolution. The overview dropped from 37.03 to 13.65 ms GPU and Sun from 38.03 to 15.53 ms in the comparison on Intel UHD. See [[2026-11-28-session-h2-carry-over]].
- The timerless renderer paces GPU submissions. A stalled frame advances an Explore transition by up to 100 ms. All 50 repeated exit checks passed.
- [[2026-10-05-m2a1-carry-over]] now tracks all 301 review items by their original IDs.

## 2026-12-03 — H2 verification and Exhibit data

- On Intel UHD, reusing stationary Medium flare frames brought overview to 12.21 ms GPU and Sun to 14.64 ms. All eight Auto views settled at Medium. High Explore Exploded took 3.99 ms longer than its H1 baseline.
- The pacing and cache fixes address the three independent review findings. The longest timer-off scene-submission gap was 85.5 ms. All 168 focused browser cases passed. See [[2026-11-28-session-h2-carry-over]].
- The Exhibit data implementation is underway in the sibling worktree on `m2c1-stylized-data`. See [[2026-11-28-m2c1-stylized-data]].

## December 3, 2026 — Exhibit data

All ten models are in the catalogue, backed by fifteen source rasters and an illustrative solar palette. Three offline builds produced identical files. All 1,750 unit tests passed. [[2026-12-02-session-m2c1]]

## December 3, 2026 — Exhibit style in the app

The Style controls, S key and `style=exhibit` links now show the ten faceted models. Surface pins follow model relief, and the drawer gives the data sources and exaggeration factor. The initial browser run passed all nine cases. [[2026-12-03-session-m2c2]]


On December 5 the full Exhibit style suite passed. Ten Exhibit screenshots were added and 40 Realistic screenshots compared with H2. The hardware sweep, including two budget misses, is in [[2026-11-28-m2c2-exhibit-style]]. Work continued on [[2026-11-28-m2c3-exhibit-staging]].

## December 6, 2026 — Exhibit staging

Lab, the staged interior views, Studio and chapter staging are in the main checkout. The first Intel UHD measurements met the fixed Medium budgets in all three staged Earth views. The High captures exposed glass glare, and review found two lighting and shadow issues. The checkpoint records the screenshots, measurements and remaining work. [[2026-12-06-session-m2c3]]

## December 8, 2026 — Exhibit staging verified and ephemeris pilot measured

M2 staging passed its visual, browser and hardware checks. High staging paces scene submissions and rebuilds room reflections after context restoration. Twelve reviewed captures are in `Assets/m2c3/`. The M3 foundations branch now loads both table formats. Titan met its target. The Mimas pilot reached the accuracy decision in the plan. [[2026-11-28-m2c3-exhibit-staging]] · [[2026-12-08-session-m3-pilot]]

### Mimas pilot resolved

Mimas now has a full-span Horizons table. A 32-orbit ellipse fit in its mean orbital plane has a 38.894 km maximum held-out error and uses 418,871 bytes. Both the 54.1 km target and 1.5 MB budget are met. Titan and Mimas are ready for later catalogue integration. [[2026-12-08-session-m3-pilot]]

## 2026-12-10 — M3.0 positions

Published and checked eighteen position tables covering 1800 through 2050. Deimos, Europa and Ganymede use orbital harmonics, Mimas uses its fitted mean plane, and Phobos has its own size allowance. The app catalogue still contains ten bodies. [[2026-12-10-session-m3-0-foundations]]

## 2026-12-11 — M3.1 views and search

Added Top-down, From-body and Fly cameras, keyboard search, and six layer controls. [[2026-12-11-session-m3-1]]

## 2026-12-14 — M3.2 major moons

Eleven additional moons bring the catalogue to 21 bodies and 284 sources. Ten new moons have official surface maps. Deimos uses an illustrative colour. The app renders the measured moon shapes, places four parents at corrected centres, and shows moon shadows and ring shading. Surface maps load on demand. The first production comparison measured a median increase of 75.4 ms for the eleven moons. [[2026-12-11-session-m3-2]]

## 2026-12-15 — M3.3 positions and framing

Prepared the seven orbit records, verified Pluto’s centre and matched the five numbered bodies to their JPL solutions. Implemented dated ellipse lines, Top-down Fit and cited accuracy text. Published all seven bodies, bringing the total to 28 with 317 cited sources. Pluto, Charon, Ceres and Vesta now have greyscale maps in both styles. Surface detail cards leave room for the selected pin on phones. [[2026-12-15-session-m3-3-dwarf-planets]]

## 2026-12-15 — M4.1 curated small bodies

Added Eros, Itokawa, Pallas, Psyche, Halley and 67P. The catalogue has 34 entries. Search by designation or filter by group. Both styles show the six additions as illustrative spheres. The drawer separates the cited element epoch, source uncertainty and measured agreement with Horizons. [[2026-12-15-session-m4-1-small-bodies]] · [[0014-small-body-orbit-corrections]]

## 2026-12-16 — M4.2 filters and presets

Added categories, radius, Sun distance, period, discovery year, parent and per-property unknown options. The match count, search, scene and Fit follow the same selection. Added three built-in presets and named local presets with shareable settings. [[2026-12-16-session-m4-2-filters]]

## 2026-12-16 — M4.2 small-body products

Inspect the measured shapes of Eros and Itokawa from Facts & sources. Added Ryugu with JPL solution 270. The catalogue has 35 bodies and 326 cited sources. The orbital views still use labelled illustrative spheres for the seven M4 objects. [[2026-12-16-session-m4-2-small-body-products]]

## 2026-12-16 — Hayabusa2 shape

Ryugu joins Eros and Itokawa in the on-demand 3D shape viewer. The JAXA map guide is available from the viewer and Imagery. The 35-body catalogue now cites 328 sources. [[2026-12-16-session-m4-2-ryugu-products]]

## 2026-12-16 — Eros reflectance

Added the optional **950 nm albedo** view to Eros’s measured shape. It shows relative near-infrared brightness with explicit gaps. The 35-body catalogue now cites 329 sources. [[2026-12-16-session-m4-2-eros-registration]]

## 2026-12-16 — Medium rendering

Reduced the cost of lighting and interior textures. Surface, Exploded, Section and Chapters returned below 14 ms median GPU time on the reference machine. The controls, quality settings and catalogue are unchanged. [[2026-12-16-session-m4-2-medium-render]]

## 2026-12-18 — M4.2 review and release check
- Reviewed M4.2 and fixed five bugs: camera pivots hidden by a filter, an Orbit preset loaded while following, Top-down zoom lost to a distance filter, shortcuts reaching the scene behind a window, and presets overwritten between tabs.
- Full browser and GPU suites run. One target missed: Exploded at Medium, 14.24 ms against 14 ms. [[2026-12-16-m4-2-regression]]

## 2026-12-18 — Exploded margin and older sections
- Exploded at Medium went from 14.24 to 13.12 ms. Distant rings take fewer samples and grain finer than a pixel is skipped.
- Saturn's rings no longer glare in Exhibit Studio.
- Reviewed M3.2 tasks 8 to 14, M3.3 and M4.1. Fixed the camera for dates with no known position, a false accuracy warning and the cutaways of three-axis bodies. [[2026-12-18-m4-2-exploded-margin]]

## 2026-12-19 — Branches pushed, documentation audit
- Pushed sixteen branches, from `h2-carry-over` to `m4-2-exploded-margin`. No new PRs.
- Corrected outdated numbers, thresholds and statuses in the README, the setup guide, `CLAUDE.md`, the Handbook and the architecture notes. [[2026-12-19-session-push-and-docs]]

## 2026-12-19 — The Moon outside 1800 to 2051
- The Moon is hidden on dates without an accurate position, as the other moons are. The rough JPL mean elements and their source are gone. 328 sources. [[0008-moon-chebyshev-table]]

## 2026-12-19 — M5.1 Bulk populations
- 99,527 real asteroids and Kuiper belt objects from the JPL SBDB Query API, in five groups under Layers. Shown from 8 June 2016 to 8 June 2036 with the measured error. [[2026-12-19-m5-1-populations]]
- "Position known from" notes now give exact dates.

## 2026-12-20 — M5.2 Comets, names and picking
- 1,168 comets join the populations, each with an ellipse every two years from JPL Horizons. Ninety percent lie within 0.03° of Horizons. [[2026-12-20-m5-2-comets-and-picking]]
- Click any of the 100,695 dots to see its name, orbit and facts. Search finds them by name or number, and `obj=` opens a link on one.
- The orbit solver no longer stops short on nearly parabolic orbits.

## 2026-12-22 — M6.1 Spacecraft
- Voyager 1 and 2, New Horizons, Cassini, Juno, Parker Solar Probe and Webb on their paths from JPL Horizons, with flybys measured from the planet. [[2026-12-22-m6-1-spacecraft-paths]] · [[0016-spacecraft-paths-from-the-planet]]
- Each has a card with its distances, speed, cited moments and accuracy. Choosing a moment goes to that date and place.
- Switches in Layers, search, links with `craft=`, presets, and a "See it" button in the Missions list. 338 sources.

## 2026-12-23 — Neptune's far north
- North of about 32° Hubble's map of Neptune is empty and showed black with coloured streaks, right under Voyager 2's path. It now takes the colour of the nearest mapped latitude in every Realistic view. Facts & sources says so. [[2026-12-22-session-m6-spacecraft#Open for the user]]

## 2026-12-23 — M6.2 Spacecraft models
- **Close-up** on a spacecraft's card shows NASA's own 3D model at real size, lit by the Sun, for all seven. The files load only when needed. [[2026-12-23-m6-2-spacecraft-models]] · [[NASA 3D Resources]]
- Cassini carries Huygens until 24 December 2004. Directions, and New Horizons' colours, are illustrative and labelled. 349 sources.
