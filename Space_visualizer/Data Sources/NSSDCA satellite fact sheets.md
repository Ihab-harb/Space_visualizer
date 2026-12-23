---
title: NSSDCA satellite fact sheets
publisher: NASA Goddard Space Flight Center, NSSDCA
url: https://nssdc.gsfc.nasa.gov/planetary/factsheet/
used-for: [satellite physical facts, satellite orbit facts]
tags: [data-source]
---

# NSSDCA satellite fact sheets

[[Home]] · [[pipeline]] · [[2026-12-11-m3-2-major-moons]]

The catalogue uses four NASA tables for the eleven added moons. Each fact points back to its own sheet.

| Sheet | Catalogue source | Moons |
|---|---|---|
| [Mars, Satellites of Mars](https://nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html) | `nssdca-mars-fact-sheet` | Phobos, Deimos |
| [Jovian satellites](https://nssdc.gsfc.nasa.gov/planetary/factsheet/joviansatfact.html) | `nssdca-jovian-satellite-fact-sheet` | Io, Europa, Ganymede, Callisto |
| [Saturnian satellites](https://nssdc.gsfc.nasa.gov/planetary/factsheet/saturniansatfact.html) | `nssdca-saturnian-satellite-fact-sheet` | Mimas, Enceladus, Titan, Iapetus |
| [Neptunian satellites](https://nssdc.gsfc.nasa.gov/planetary/factsheet/neptuniansatfact.html) | `nssdca-neptunian-satellite-fact-sheet` | Triton |

`pipeline/sources/nssdcSatelliteSheet.ts` reads the dedicated Mars table separately. It applies the sheet’s mass and distance scales and preserves the synchronous rotation and retrograde orbit annotations. These values supply the drawer’s mass, density, albedo and orbit facts. The live position comes from [[JPL Horizons]]. The three shape axes come from [[NAIF PCK00011]].

Earth’s Moon has its own sheet. `nssdcMoonSheet.ts` checks the units and reads the powers of ten from the mass, semimajor axis, perigee and apogee headings. The builder receives kilograms and kilometres directly.

Refresh with `npm run data`. Use `npm run data:offline` to replay the cached pages.
