---
title: JPL satellite physical parameters
publisher: NASA/JPL Solar System Dynamics
url: https://ssd.jpl.nasa.gov/sats/phys_par/
used-for: [satellite mean radii, radius uncertainties]
tags: [data-source]
---

# JPL satellite physical parameters

[[Home]] · [[pipeline]] · [[2026-12-11-m3-2-major-moons]]

The [Planetary Satellite Physical Parameters table](https://ssd.jpl.nasa.gov/sats/phys_par/) supplies the mean radius in kilometres for each of the eleven new moons. The catalogue source ID is `jpl-sats-phys`. Where the table gives a sigma, the drawer shows it as the uncertainty. A blank sigma stays absent.

`pipeline/sources/jplSatPhys.ts` reads GM, mean radius and density with their uncertainties and reference codes. `majorMoon` selects the radius by NAIF ID. The mesh uses the three PCK radii. [[NSSDCA satellite fact sheets]] supply the displayed density. [[NAIF GM DE440]] supplies the ratios used for the planet centres.

Refresh with `npm run data` or replay the cached table with `npm run data:offline`.
