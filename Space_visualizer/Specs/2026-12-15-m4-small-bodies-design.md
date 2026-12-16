---
title: M4 Small bodies
date: 2026-12-15
tags: [spec, m4]
---

# M4 Small bodies

[[2026-11-27-next-ten-steps#Step 10: M4.1 Curated small bodies|Step 10]] · [[2026-12-15-m4-1-small-bodies|Implementation plan]] · [[JPL Small-Body Database]] · [[JPL Horizons]]

## M4.1 scope

Show a small set of named objects in the same scene, search and cited drawer as the planets. Keep Vesta’s Dawn map and M3.3 orbit. Add two near-Earth asteroids, Eros and Itokawa, two main-belt asteroids, Pallas and Psyche, and two periodic comets, 1P/Halley and 67P/Churyumov-Gerasimenko. Match names and numbered designations. Treat comet as a separate category even if the JPL near-Earth flag is true. Do not infer a hazard from that flag.

Use JPL’s diameter as the size of a spherical approximation. Give a clear illustrative colour and size note in both styles. A diameter gives neither a measured shape nor a map. Omit unsupported layers, poles and mission events. The orbit section should show the element epoch, JPL solution, orbital class, model span and measured error separately. The app is for visualisation, unsuitable for predicting close approaches.

## Positions and paths

Use full-precision heliocentric ecliptic J2000 elements in TDB from the [SBDB API](https://ssd-api.jpl.nasa.gov/doc/sbdb.html). Check identity, solution, units and physical size. Only bound ellipses enter M4.1. Advance mean anomaly using JPL’s daily motion. Solve with the existing elliptic Kepler solver and rotate to the ecliptic.

A fixed ellipse drifts significantly after an encounter. Add a Chebyshev correction to the propagated position. Fit the difference between that position and [Horizons geometric vectors](https://ssd.jpl.nasa.gov/horizons/manual.html) for the same solution. Require Sun 10, kilometres, TDB and ecliptic J2000. Validate independent dates between fit samples and report the largest measured difference, including uncorrected drift. Start in 1980 and cover 2061. Do not extrapolate. Derive the displayed ellipse from the corrected state at the requested date. Use the same paths in Top-down Fit. Keep floating-origin placement, readable-size dots, true scale and normal label priorities.

## Filtering and navigation

Add quick filters for comets, near-Earth asteroids and main-belt asteroids. The starting view keeps the existing catalogue visible. A filter must affect matching meshes, orbit paths, labels, Fit and search results together. Preserve the Sun and planets for context. Update the shareable query string, restore the state on load, and support keyboard operation, reset and phone panels. Resolve a selected body that becomes hidden. Keep the Orbits and Moon orbits layer switches independent.

## Verification and later scope

Compare against dates omitted from fitting. Target at most 10 km measured error on those dates. Report any exception before publishing. Keep source identity tests and offline generation. Review desktop and phone views including a comet and the two asteroid groups. Recheck performance, cold startup, citations and the complete catalogue.

M4.2 extends filtering to property ranges, unknowns and saved presets across categories. It also covers additional objects and validated map products. A non-elliptic orbit needs a separate propagation model and open path rendering. M5 owns bulk populations.

## My calls

For the user to read. Choose two new examples per group and retain Vesta’s mapped surface. Start the six new tables in 1980 so the interval includes Halley’s 1986 and 2061 returns. Keep every body visible by default. Give the filter its own URL parameter. Leave property ranges and saved presets to M4.2.

## Amended while building

The 67P drift test justified [[0014-small-body-orbit-corrections|fitting corrections]]. Itokawa and the two comets use daily fitting. The filter also offers **Hide small bodies**. The Exhibit plaque gives the source diameter. The 67P scene label uses the designation while the heading and drawer keep the full name.

## M4.2 filters and presets

[[2026-12-16-m4-2-filters|Implementation plan]] · [[2026-12-16-session-m4-2-filters|Session]]

Match any checked category and require every active property constraint. The small-body group only narrows asteroids and comets. Each property has a separate choice for unknown values. Discovery requires a structured year. Use heliocentric distance at the simulation date. Keep unavailable ephemerides searchable when the matching rules allow it. Never draw a placeholder position at the origin.

Hide excluded bodies and places in search and exclude those bodies from the drawing and Fit. Continue to calculate their positions so a moon can remain visible and navigable when its parent is hidden. Keep a way back from an empty result. Let users preview counts, cancel edits or apply the draft.

Include built-in presets and named local presets. Save filter values, camera mode, selection, observing site for From-body and layer switches. The settings travel in existing query links. Names remain local. Retain the time when loading a preset. Review the additional object and imagery work separately after the controls.

## M4.2 reviewed products

[[2026-12-16-m4-2-small-body-products|Implementation plan]] · [[NAIF asteroid shapes]] · [[2026-12-16-session-m4-2-small-body-products|Session]]

Add Ryugu as a third near-Earth example after the existing JPL identity and correction checks. Continue to distinguish orbital position from shape and orientation. Allow a measured shape to be inspected in Facts & sources without a registered texture. Keep the seven new simulation spheres labelled. An inertial orientation and a coverage review are still required before using the shapes with dated lighting and mapped surfaces.

### Hayabusa2 review

Ryugu now has a measured shape in the independent viewer. Link to the mission’s map guide separately. Leave the simulation sphere in place pending verified orientation and registration. [[2026-12-16-m4-2-ryugu-products]]

### Eros registration review

Allow an optional 950 nm reflectance layer in the independent shape viewer. Tell readers that registration is approximate, display gaps explicitly and retain the geometry without the map on failure. Leave the orbit scene, Exhibit and time-based orientation unchanged. [[2026-12-16-m4-2-eros-registration]]
