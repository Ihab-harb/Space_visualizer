---
title: NAIF asteroid shapes
date: 2026-12-16
tags: [source, m4]
---

# NAIF asteroid shapes

[[Home]] · [[2026-12-16-m4-2-small-body-products]] · [[2026-12-16-session-m4-2-small-body-products#Reviewed views]]

## Source review

The [PDS archive FAQ](https://pds-ppi.igpp.ucla.edu/faq.jsp) identifies archived datasets as public domain. Credit the authors and NASA PDS. JPL/NAIF distributes the SPICE digital shape kernels. This review covers the archived coordinates and triangular plates. It does not extend to unrelated mission images or logos.

| Dataset | Files reviewed on 16 December 2026 | Binary centre and frame |
|---|---|---|
| R. W. Gaskell, 2008, NEAR MSI, NEAR-A-MSI-5-EROSSHAPE-V1.0 | [Eros 64Q kernel](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/dsk/asteroids/eros/near-a-msi-5-erosshape-v1_0_64q.bds) · [archive notes](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/dsk/asteroids/eros/near-a-msi-5-erosshape-v1_0_64q.cmt) | 2000433 · EROS_FIXED 2000433 |
| R. Gaskell et al., 2008, Hayabusa AMICA, HAY-A-AMICA-5-ITOKAWASHAPE-V1.0 | [Itokawa 64Q kernel](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/dsk/asteroids/itokawa/hay_a_amica_5_itokawashape_v1_0_64q.bds) · [archive notes](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/dsk/asteroids/itokawa/hay_a_amica_5_itokawashape_v1_0_64q.cmt) | 2025143 · IAU_ITOKAWA 10100 |

The Itokawa notes use the older code 10101. Reading the actual binary segment with CSPICE gives 10100. The built-in frame lookup resolves 10100 to IAU_ITOKAWA and 10101 to IAU_CERES. Use the binary descriptor. Keep these legacy asteroid centre codes distinct from the modern SBDB identifiers 20000433 and 20025143. The converter checks each kernel digest, centre, surface, frame and type. The catalogue checks the numbered designation and output digest.

## Geometry and coverage

These [type 2 DSKs](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/req/dsk.html) contain Cartesian coordinates in kilometres. No map projection applies. Both have 25,350 source vertex records. Their triangles reference 24,578 distinct indices. Keep only those indices and all 49,152 triangles. Each edge has exactly one reverse partner. Finite, nondegenerate triangles and positive signed volume pass after float32 conversion. This establishes a closed model, without establishing that every location was imaged.

The viewer recentres a copy and fits each body separately. Studio lighting and smooth shading reveal the shape. Neither absolute size on screen nor orientation represents the orbit view. No inertial attitude or solar illumination follows from this product alone.

## Map decisions

- **Eros.** The [USGS NEAR MSI albedo mosaics](https://astrogeology.usgs.gov/search/map/near_msi_albedo_mosaics) ask for author citation. Golish and collaborators supply seven photometric bands with Simple Cylindrical and Sinusoidal products. The metadata for the 10,682 × 5,341 cylindrical grid specifies planetocentric latitude from −90° to +90° and positive east longitude from 0° to 360°. It identifies a Gaskell 2020 control shape with 3,145,728 plates and reports average surface misregistration of 10–30 m. Global bounds alone do not verify coverage. We have not established registration to the 2008 64Q model, checked individual valid-pixel masks or selected a photometrically justified colour combination. Hold the map.
- **Itokawa.** The [JAXA DARTS shape archive](https://data.darts.isas.jaxa.jp/pub/hayabusa/shape/) and [PDS Hayabusa archive](https://sbnarchive.psi.edu/pds3/hayabusa/) identify shapes and camera data. The reviewed products did not establish a global, calibrated map with known registration, projection, coverage and redistribution terms. Hold the map.
- **Projection risk.** With outward winding, the dot product of a triangle normal and its position from the DSK origin is negative on 28 Eros and 767 Itokawa plates. A longitude and latitude lookup can assign the same sample to different surfaces in a concavity. Check visibility against the control mesh before assigning any imagery. Do not fill missing pixels by stretching neighbouring data.

The two viewer sources are `naif-dsk-eros` and `naif-dsk-itokawa`. Diameters remain separate [[JPL Small-Body Database]] citations. [[Sources register]]
