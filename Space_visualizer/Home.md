---
title: Home
tags: [index]
---

# Solar System Visualizer

A 3D, time-accurate solar system in the browser — every fact cited to an official source — designed to grow to stars and galaxies.

**New chat or new contributor? Read [[Start here]] first**, then the latest note in `Sessions/`. For how the project is made (method, structure, standards, every rule, source and decision), see the **[[Handbook]]**. (Cloud sessions are shelved since 2026-11-15; [[Cloud sessions]] is kept for reference.)

## Handbook
- [[Handbook]]: [[Methodology]] · [[Structure]] · [[Code quality and requirements]] · [[Rules]] · [[Sources register]] (generated) · [[Decision register]]

## Specs
- [[2026-10-04-solar-system-visualizer-design|Design spec (2026-10-04)]] — approved
- [[2026-10-04-m2-cinematic-and-rich-bodies-design|M2 spec: cinematic graphics and rich bodies]] — approved
- [[2026-10-10-m2b1-body-details-design|M2b.1 spec: body details data]] — approved
- [[2026-10-29-m2b2-moon-design|M2b.2 spec: the Moon]] — drafted for the user to review
- [[2026-10-30-m2b3-explore-interior-design|M2b.3 spec: Explore mode, interior cutaway and composition charts]] — approved
- [[2026-11-19-m2b4b-fields-and-aurora-design|M2b.4b spec: magnetic fields and aurora]] — written on the builder's judgement (the user: "use your own judgement and dive in"); for the user to read; "Amended while building" in §12
- [[2026-11-26-m2b5-chapters-design|M2b.5 spec: chapters and the mission timeline]] — written on the builder's judgement (the user, 2026-11-26: "use your judgement"); for the user to read; calls in §11; "Amended while building" in §12
- [[2026-11-15-m2b4a-feature-pins-design|M2b.4a spec: feature pins]] — approved 2026-11-15, with "Amended while building" notes (§12a; mockups in `Assets/m2b4a/`)
- [[2026-11-27-h1-performance-design|H1 spec: performance]] — written on the builder's judgement (the user, 2026-11-27: "start implementing each step after the other"); for the user to read; calls in §11; "Amended while building" in §12
- [[2026-11-28-m2c-exhibit-design|M2c spec: Exhibit mode (stylized models, style, staging)]] — models, style and staging complete. Design decisions are in §12
- [[2026-12-19-m5-populations-design|M5 spec: bulk populations]] — written on the builder's judgement (the user: "dive in everything is good to go"); for the user to read; calls in §8
- [[2026-12-22-m6-spacecraft-design|M6 spec: spacecraft]] — approved 2026-12-22; calls in §9, amendments in §10 and §11
- [[2026-12-20-m5-2-comets-and-picking-design|M5.2 spec: comets, names and picking]] — written on the builder's judgement after the user agreed to the scope; for the user to read; calls in §8
- [[2026-12-15-m4-small-bodies-design|M4 spec for the user to read]] covers curated asteroids and comets, then broader filters.
- [[2026-11-28-m3-moons-and-dwarf-planets-design|M3 spec: moons and dwarf planets (split M3.0 to M3.3)]] — complete through M3.3. See the amendments and performance results.
- [[2026-11-28-h2-carry-over-design|H2 spec: carry-over triage and fixes]] — written on the builder's judgement (the user, 2026-11-27: "start implementing each step after the other"); for the user to read; the triage table in §4, calls in §9, "Amended while building" in §10

## Plans
"Complete locally" below means built and verified but not merged. Every branch up to `m6-spacecraft` is on GitHub since December 23. `neptune-north-fill` and `m6-2-spacecraft-models` are local. PRs #9 to #12 are open.

- [[2026-12-23-m6-2-spacecraft-models|M6.2 Spacecraft close-up models]] · [[2026-12-23-session-m6-2-models#Handoff|Current handoff]]
- [[2026-12-22-m6-1-spacecraft-paths|M6.1 Spacecraft paths, moments and facts]] · [[2026-12-22-session-m6-spacecraft#Handoff|Previous handoff]]
- [[2026-12-20-m5-2-comets-and-picking|M5.2 Comets, names and picking]] · [[2026-12-20-session-m5-2-comets-and-picking#Handoff|Previous handoff]]
- [[2026-12-19-m5-1-populations|M5.1 Bulk populations]] · [[2026-12-19-session-push-and-docs#Handoff|Previous handoff]]
- [[2026-12-18-m4-2-exploded-margin|M4.2 Exploded margin and older sections]] · [[2026-12-18-session-m4-2-exploded-margin#Handoff|Previous handoff]]
- [[2026-12-16-m4-2-regression|M4.2 review and release check]] · [[2026-12-16-session-m4-2-regression#Handoff|Previous handoff]]
- [[2026-12-16-m4-2-medium-render|M4.2 Medium rendering]] · [[2026-12-16-session-m4-2-medium-render#Handoff|Previous handoff]]
- [[2026-12-16-m4-2-eros-registration|M4.2 Eros registration]] · [[2026-12-16-session-m4-2-eros-registration#Handoff|Previous handoff]]
- [[2026-12-16-m4-2-ryugu-products|M4.2 Hayabusa2 shape and map review]] · [[2026-12-16-session-m4-2-ryugu-products#Handoff|Previous handoff]]
- [[2026-12-16-m4-2-small-body-products|M4.2 Shapes and Ryugu]] · [[2026-12-16-session-m4-2-small-body-products#Handoff|Previous handoff]]
- [[2026-12-16-m4-2-filters|M4.2 Catalogue filters and presets]] · [[2026-12-16-session-m4-2-filters|Session]]
- [[2026-10-04-m1-foundation|M1 Foundation]] — complete (merged, PR #1)
- [[2026-10-04-m2a1-imagery-and-shading|M2a.1 Imagery and Realistic shading]] — complete (merged, PR #2)
- [[2026-10-05-m2a1-carry-over|M2a.1 carry-over items]] — open (M2a.3 items done; M2b and M2c items remain)
- [[2026-10-05-m2a2-cinematic-effects-and-quality|M2a.2 Cinematic effects and adaptive quality]] — complete (merged, PR #3)
- [[2026-10-07-m2a3-interface-and-tour|M2a.3 Interface redesign, Tour and Venus radar]] — complete (merged, PR #4)
- [[2026-10-10-m2b1-body-details|M2b.1 Body details data]] — complete (merged, PR #5)
- [[2026-10-29-m2b2-moon|M2b.2 The Moon]] — complete (merged, PR #6)
- [[2026-10-30-m2b3-explore-interior|M2b.3 Explore mode, interior cutaway and composition charts]] — complete (merged, PR #8)
- [[2026-11-15-m2b4a-feature-pins|M2b.4a Feature pins]] — complete on branch `m2b4a-pins` (eleven tasks, whole-branch review, fix wave and re-review done 2026-11-15; Task 12 added and reviewed 2026-11-16); pushed and PR #9 opened against `main` on 2026-11-16 (the user: "go ahead")
- [[2026-11-19-m2b4b-fields-and-aurora|M2b.4b Magnetic fields and aurora]] — complete on `m2b4b-fields` (2026-11-20): eight tasks, whole-branch review, fix wave and scoped re-review done; pushed 2026-11-28 as PR #10 (into `m2b4a-pins`). See [[2026-11-19-session-m2b4b-fields]].
- [[2026-11-26-m2b5-chapters|M2b.5 Chapters and the mission timeline]] — implemented 2026-11-26 to 2026-11-27 (nine tasks, branch `m2b5-chapters`); the whole-branch review, its fix wave and a scoped re-review are done (2026-11-27); pushed 2026-11-28 as PR #11 (into `m2b4b-fields`). See [[2026-11-26-session-m2b5-chapters]].
- [[2026-11-27-next-ten-steps|Program: the next ten steps]] — All ten steps are complete locally. [[2026-12-15-session-m4-1-small-bodies#Handoff to M4.2|Next section]]
- [[2026-11-27-h1-performance|H1 Performance]] — 2026-11-27 (nine tasks, branch `h1-performance`); H1 complete: the whole-branch review, the fix wave and the scoped re-review are done; pushed 2026-11-28 as PR #12 (into `m2b5-chapters`). See [[2026-11-27-session-h1-performance]].
- [[2026-11-28-h2-carry-over|H2 Carry-over triage and fixes]] — review findings addressed. [[2026-11-28-session-h2-carry-over]] records the 168 browser checks, eight Auto results and remaining High GPU timing miss.
- [[2026-11-28-m2c1-stylized-data|M2c.1 Stylized meshes and palettes]] — all ten models verified on `m2c1-stylized-data`. [[2026-12-02-session-m2c1]]
- [[2026-11-28-m2c2-exhibit-style|M2c.2 Exhibit style in the app]] — implemented and reviewed locally. Ten screenshots are in `Assets/m2c2/`. [[2026-12-03-session-m2c2]]
- [[2026-11-28-m2c3-exhibit-staging|M2c.3 Exhibit staging]] — Lab, interior views and Studio are implemented. Final measurements and all twelve reviewed images are in [[2026-11-28-m2c3-exhibit-staging]] and `Assets/m2c3/`.
- [[2026-11-28-m3-0-foundations|M3.0 Foundations]] is implemented locally. All eighteen tables meet their accuracy targets within 7,560,495 bytes. M3.1 builds views and search on the current ten bodies. [[2026-12-10-session-m3-0-foundations]]
- [[2026-12-10-m3-1-views-search|M3.1 Views and search]] is complete locally. It adds three cameras, six layers and keyboard search across ten bodies and 111 landmarks. [[2026-12-11-session-m3-1]]
- [[2026-12-15-m4-1-small-bodies|M4.1 Curated small bodies]] brings the catalogue to 34 bodies and 323 sources. [[2026-12-15-session-m4-1-small-bodies#Reviewed views|Reviewed views]] · [[0014-small-body-orbit-corrections#Measurements|Orbit measurements]]
- [[2026-12-15-m3-3-dwarf-planets|M3.3 Dwarf planets]] finished with 28 bodies and 317 sources. Pluto, Charon, Ceres and Vesta have official maps in both styles. [[2026-12-15-session-m3-3-dwarf-planets#Reviewed views|Eleven reviewed views]] · [[2026-12-15-session-m3-3-dwarf-planets#Handoff to Step 10|M4.1 handoff]]
- [[2026-12-11-m3-2-major-moons|M3.2 Major moons]] is complete locally with 21 bodies and ten new moon maps. All 254 browser cases and 162 performance checks passed. [[2026-12-11-session-m3-2#Reviewed views|Seven reviewed views]] · [[2026-12-11-session-m3-2-major-moons|Handoff to M3.3]]
- [[2026-11-26-roadmap-next-five-steps|Roadmap: the next five steps]] — proposed 2026-11-26; Steps 3 to 5 replaced by the ten-step program
- [[2026-10-16-cloud-sessions-setup|Cloud sessions setup]] — shelved
- [[2026-10-16-cloud-task-queue|Cloud task queue]] — shelved

## Architecture
- [[Overview]]
- [[core]]
- [[state]]
- [[scene]]
- [[render]]
- [[camera]]
- [[ui]]
- [[pipeline]]

## Data Sources
- [[JPL Approximate Positions of the Planets]]
- [[JPL Horizons]]
- [[JPL Small-Body Database]]
- [[JPL SBDB Query API]]
- [[NASA 3D Resources]]
- [[NAIF asteroid shapes]]
- [[NSSDCA Planetary Fact Sheet]]
- [[NSSDCA satellite fact sheets]]
- [[JPL satellite physical parameters]]
- [[NSSDCA Sun Fact Sheet]]
- [[NAIF PCK00011]]
- [[NASA Science pages]]
- [[IERS leap seconds]]
- [[NASA Delta T polynomials]]
- [[NASA Blue Marble Next Generation]]
- [[NASA Black Marble]]
- [[NASA Blue Marble Clouds]]
- [[NASA GEBCO Topography and Bathymetry]]
- [[USGS Mars Viking Color Mosaic]]
- [[USGS Mars MOLA DEM]]
- [[USGS Mercury MESSENGER Mosaics]]
- [[USGS Venus Magellan C3-MDIR Mosaic]]
- [[Hubble OPAL Global Maps]]
- [[NASA SVS Deep Star Maps 2020]]
- [[NSSDCA Ring Fact Sheets]]
- [[NSSDCA Planet Fact Sheets]]
- [[USGS Gazetteer of Planetary Nomenclature]]
- [[NASA mission and science pages (curated)]]
- [[NASA SVS CGI Moon Kit]]
- [[JPL Planetary Satellite Mean Elements]] (retired 2026-12-19)
- [[NAIF GM DE440]]
- [[USGS Venus Magellan Global Topography]]
- [[USGS moon and dwarf planet mosaics]]
- [[NSSDCA Moon Fact Sheet]]
- [[Peer-reviewed papers (interior estimates)]]
- [[Earth names databases (GNIS, GNS)]]
- [[Magnetosphere and aurora sentences (curated)]]

## Decisions
- [[0002-react-three-fiber]]
- [[0003-floating-origin-and-log-depth]]
- [[0004-measured-accuracy]]
- [[0005-webgl2-custom-shaders]]
- [[0006-webp-tiers-ktx2-deferred]]
- [[0007-tone-mapping-and-exposure]]
- [[0008-moon-chebyshev-table]]
- [[0009-peer-reviewed-papers-for-estimates]]
- [[0010-names-databases-for-earth-positions]]
- [[0011-exhibit-stylized-models]]
- [[0012-exhibit-staging-showroom]]
- [[0013-moon-and-dwarf-planet-positions]]
- [[0014-small-body-orbit-corrections]]
- [[0015-bulk-populations-on-webgl2]]
- [[0016-spacecraft-paths-from-the-planet]]

## Assets
- [[2026-12-23-session-m6-2-models#Reviewed views|Spacecraft close-ups]] in `Assets/m6-2/`.
- [[2026-12-22-session-m6-spacecraft#Reviewed views|Spacecraft at their planets]] in `Assets/m6-1/`.
- [[2026-12-20-session-m5-2-comets-and-picking#Reviewed views|Comets and a picked object]] in `Assets/m5-2/`.
- [[2026-12-19-session-push-and-docs#Reviewed views|Populations]] in `Assets/m5-1/`.
- [[2026-12-18-session-m4-2-exploded-margin#Reviewed views|Exploded, Studio, Vesta and the date note]] in `Assets/m4-2-exploded-margin/`.
- [[2026-12-16-session-m4-2-medium-render#Reviewed views|Interior and eclipse checks]] on the reference desktop and phone viewport.
- [[2026-12-16-session-m4-2-eros-registration#Reviewed views|Eros in near-infrared]] on desktop and phone.
- [[2026-12-16-session-m4-2-ryugu-products#Reviewed views|Ryugu’s measured shape]] on desktop and phone.
- [[2026-12-16-session-m4-2-small-body-products#Reviewed views|Eros, Itokawa and Ryugu]] in `Assets/m4-2-products/`.
- [[2026-12-16-session-m4-2-filters#Reviewed views|M4.2 screenshots]] in `Assets/m4-2/` show the controls, saving a preset and Jupiter’s four moons.
- [[2026-12-15-session-m4-1-small-bodies#Reviewed views|M4.1 screenshots]] in `Assets/m4-1/` include four desktop and three phone views.
- M3 screenshots: `Assets/m3-1/` (cameras), `Assets/m3-2/` ([[2026-12-11-session-m3-2#Reviewed views|moons]]) and `Assets/m3-3/` ([[2026-12-15-session-m3-3-dwarf-planets#Reviewed views|dwarf planets]])
- Exhibit screenshots: `Assets/m2c2/` (style) and `Assets/m2c3/` (staging)
- M2a.1 golden screenshots: `Assets/m2a1-golden/` (six PNG views)
- M2a.2 golden screenshots: `Assets/m2a2-golden/` (nine golden views plus the phone view, AgX, `quality=high&fx=1`)
- M2a.3 golden screenshots: `Assets/m2a3-golden/` (twelve views: the ten M2a.2 views redone with the new interface, plus `0b-venus-radar` and `5b-phone-drawer`; `quality=high&fx=1`)

- M2b.1 screenshots: `Assets/m2b1/` (Mars Interior and Atmosphere, Jupiter Magnetic field; each at 1280x720 and 390x844)
- M2b.2 golden screenshots: `Assets/m2b2/` (six Moon views: quarter, full, Earth and Moon, the 2024 solar eclipse, the 2025 lunar eclipse, overview with the Moon hidden; `quality=high&fx=1`)
- M2b.3 golden screenshots: `Assets/m2b3/` (eight Explore views: Earth Exploded, Earth Half-section, Jupiter Half-section, the Sun Exploded, the Moon Half-section, phone Earth Exploded, Saturn Half-section, Uranus Exploded; `quality=high&fx=1`, reduced motion; plus the three design mockups; all eight were re-shot in M2b.4a, because the Explore entry direction changed)
- M2b.4a golden screenshots: `Assets/m2b4a/` (six Surface views: Mars, the Moon with Tycho's card, Earth with North America, Venus radar, Mars with the list open, phone Mars; `quality=high&fx=1`, reduced motion; plus the two design mockups)
- M2b.4b golden screenshots: `Assets/m2b4b/` (four Fields views: Earth, Jupiter, Uranus, phone Earth; `jd=2461317.5`, `quality=high&fx=1`, reduced motion)
- H1 real-GPU screenshots: `Assets/h1/` (six views shot on the Intel UHD at High with effects: Earth and Jupiter Half-section, Mars Surface, Earth and Jupiter Fields, the Venus chapter bar; `quality=high&fx=1`, reduced motion)
- M2b.5 golden screenshots: `Assets/m2b5/` (four chapter views while playing: Earth Overview, Mars Interior, Venus Missions, phone Mars Surface; `quality=high&fx=1`, reduced motion). The goldens hold the beat timer (timers of 4 s or more are held), because SwiftShader screenshots take longer than a beat.

## Log
- [[Changelog]]

## Sessions

- [[2026-12-23-session-m6-2-models]] records Neptune's far north and the M6.2 models.
- [[2026-12-22-session-m6-spacecraft]] records the push, the M6 research and the M6.1 build.
- [[2026-12-20-session-m5-2-comets-and-picking]] records the comets, the solver fix, picking, search and the review.
- [[2026-12-19-session-push-and-docs]] records the push of all branches, the documentation audit, the Moon outside 1800 to 2051 and the M5.1 build.
- [[2026-12-18-session-m4-2-exploded-margin]] records the Exploded speed work, the Studio rings and the review of M3.2 to M4.1.
- [[2026-12-16-session-m4-2-regression]] records the M4.2 review, five fixes and the full browser and GPU runs.
- [[2026-12-16-session-m4-2-medium-render]] records the four Medium improvements and the remaining checks.
- [[2026-12-16-session-m4-2-eros-registration]] records the Eros shape comparison, filter 4, masks and 329 sources.
- [[2026-12-16-session-m4-2-ryugu-products]] records the third measured shape, map checks and 328 cited sources.
- [[2026-12-16-session-m4-2-small-body-products]] covers the two measured shape models and Ryugu. The catalogue has 35 bodies and 326 sources.
- [[2026-12-16-session-m4-2-filters]] covers property filters, missing values and saved presets.

- [[2026-12-15-session-m4-1-small-bodies]] closes the programme and records the handoff to M4.2.

- [[2026-12-10-session-m3-validation]], [[2026-12-09-session-m3-mean-plane]], [[2026-12-08-session-m3-sweep]] and [[2026-12-08-session-m3-pilot]] record how the eighteen M3 position tables were fitted, with the Phobos size decision.

- [[2026-12-06-session-m2c3]] — staging checkpoint, first hardware measurements and remaining fixes.
- [[2026-11-28-session-h2-carry-over]] — H2 implementation and Intel UHD acceptance results through December 3.

Chat history with Claude Code and Codex. Each session records requests, decisions and open questions.
- [[2026-10-04-session-m1-to-m2a3|2026-10-04 to 2026-10-16: M1 to M2b.1]]
- [[2026-10-29-session-m2b2-moon|2026-10-29 to 2026-10-30: M2b.2 the Moon]]
- [[2026-10-30-session-m2b3-explore|2026-10-30 to 2026-11-06: M2b.3 Explore mode]]
- [[2026-11-15-session-m2b4-pins|2026-11-15: M2b.4 design talk and the M2b.4a feature pins build]]
- [[2026-11-19-session-m2b4b-fields|2026-11-19 to 2026-11-20: M2b.4b fields and aurora]]
- [[2026-11-26-session-roadmap|2026-11-26: progress check and the next five steps]]
- [[2026-11-27-session-ten-steps|2026-11-27: the ten-step program]]
- [[2026-11-27-session-h1-performance|2026-11-27 to 2026-11-28: H1 performance (Step 1)]]
- [[2026-11-28-session-push-plans-pause|2026-11-28 to 2026-11-29: the push, plans for Steps 2 to 6, and the pause]]
- [[2026-11-26-session-m2b5-chapters|2026-11-26 to 2026-11-27: M2b.5 chapters and the mission timeline]]
- [[2026-10-16-session-cloud-plan|2026-10-16: cloud sessions plan]]
- [[2026-10-29-session-vault-check|2026-10-29: vault check]]
