---
title: NAIF GM DE440
publisher: NASA/JPL Navigation and Ancillary Information Facility (NAIF)
url: https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/gm_de440.tpc
used-for: [Earth-Moon mass ratio, satellite mass shares, ellipse fit seeds]
tags: [data-source]
---

# NAIF GM DE440

Back to [[Home]]

- **Publisher:** NASA/JPL Navigation and Ancillary Information Facility (NAIF)
- **URL:** https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/gm_de440.tpc
- **Source id:** `naif-gm-de440`
- **Used for:** the gravitational parameters of the Moon (`BODY301_GM` = 4902.80011846 km^3/s^2) and the Earth (`BODY399_GM` = 398600.43550702 km^3/s^2). The Earth-Moon mass ratio is `mu = GM301 / (GM301 + GM399)` = 0.0121506 (stored as 0.012150584). It places Earth and the Moon about their common barycentre ([[core]]).
- **Accuracy / caveats:** DE440 values. The kernel is a text file; D and E exponents both occur.
- **Licence:** NASA public domain
- **How it is refreshed:** `npm run data`
- **Parsed by:** `pipeline/sources/naifGm.ts` (reuses the PCK assignment parser from [[NAIF PCK00011]])

For the M3 ellipse fits the generator reads the centre and satellite GM entries from the cached kernel. Their sum in km³/s² converts the initial Horizons state into a two-body seed for the fit. The published position errors are measured against Horizons. [[0013-moon-and-dwarf-planet-positions#Published measurements|Published measurements]]

## Major moon mass shares

`systemMassRatio` divides each moon’s `BODY<id>_GM` by the GM of its system. The denominator includes the entire system. `MOON_SPECS` supplies the IDs. The resulting ratios are dimensionless and stored under `orbit.barycentre.massRatio`.

| System GM | Moon GMs |
|---|---|
| Mars 4 | Phobos 401, Deimos 402 |
| Jupiter 5 | Io 501, Europa 502, Ganymede 503, Callisto 504 |
| Saturn 6 | Mimas 601, Enceladus 602, Titan 606, Iapetus 608 |
| Neptune 8 | Triton 801 |

The displayed masses come from [[NSSDCA satellite fact sheets]]. The position correction uses the kernel values directly.

## M3.3 mass conversions

The model uses BODY20136199_GM for Eris and BODY20136108_GM for Haumea. Convert km³/s² to m³/s² by multiplying by 10⁹ and divide by G from [JPL Astrodynamic Parameters](https://ssd.jpl.nasa.gov/astro_par.html). The fact stores both citations and four significant digits. The kernel gives no GM for Makemake. Its mass is left blank. See [[2026-12-15-m3-3-dwarf-planets]].
