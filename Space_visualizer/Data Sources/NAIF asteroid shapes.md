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

- **Eros.** The initial hold is lifted for [[#Eros near-infrared layer|one near-infrared layer]] in the independent viewer. The remaining filters, visible colour and dated illumination are outside this review.
- **Itokawa.** The [JAXA DARTS shape archive](https://data.darts.isas.jaxa.jp/pub/hayabusa/shape/) and [PDS Hayabusa archive](https://sbnarchive.psi.edu/pds3/hayabusa/) identify shapes and camera data. The reviewed products did not establish a global, calibrated map with known registration, projection, coverage and redistribution terms. Hold the map.
- **Projection risk.** With outward winding, the dot product of a triangle normal and its position from the DSK origin is negative on 28 Eros and 767 Itokawa plates. A longitude and latitude lookup can assign the same sample to different surfaces in a concavity. Check visibility against the control mesh before assigning any imagery. Do not fill missing pixels by stretching neighbouring data.

The first two viewer sources are `naif-dsk-eros` and `naif-dsk-itokawa`. Diameters remain separate [[JPL Small-Body Database]] citations. [[Sources register]]

## Ryugu and Hayabusa2

The [Hayabusa2 SPICE archive](https://naif.jpl.nasa.gov/pub/naif/pds/pds4/hyb2/hyb2_spice/spice_kernels/dsk/) distributes the [SPC 49K v20200323 kernel](https://naif.jpl.nasa.gov/pub/naif/pds/pds4/hyb2/hyb2_spice/spice_kernels/dsk/ryugu_shape_spc_49k_v20200323.bds) and its [PDS4 label](https://naif.jpl.nasa.gov/pub/naif/pds/pds4/hyb2/hyb2_spice/spice_kernels/dsk/ryugu_shape_spc_49k_v20200323.xml). The label identifies Hayabusa2 ONC-T, ONC-W1 and ONC-W2 observations from 2018-06-19 through 2019-11-19. The kernel credits Naoyuki Hirata, Sayuri Tanaka and Naoki Nishikawa of the Hayabusa2 Shape Model Team. The label’s byte count and MD5 matched the download. The builder pins its SHA-256.

The [Ryugu frame kernel](https://naif.jpl.nasa.gov/pub/naif/pds/pds4/hyb2/hyb2_spice/spice_kernels/fk/hyb2_ryugu_v01.tf) declares RYUGU_FIXED, centred on 2162173 with frame ID 2162173. Surface 200049044 identifies this particular mesh. Check it independently of the centre. The catalogue uses designation 162173 and the modern SBDB identifier 20162173. The shape does not determine the simulation attitude.

The [ISAS Data Policy](https://www.isas.jaxa.jp/en/researchers/data-policy/) allows copying and adaptation of open data subject to credit, a description of changes and any additional third-party conditions. The [DARTS FAQ](https://darts.isas.jaxa.jp/en/faq) directs users to those conditions. The cited restriction in the kernel concerns the software used to construct the model. Only the released numeric data enter our conversion. Credit ISAS/JAXA and the model authors. We compact the vertex list, use single-precision coordinates and renumber the triangle indices without decimation. The viewer centres and scales a copy and smooths the normals for display.

The `naif-dsk-ryugu` and `jaxa-ryugu-maps` citations distinguish model data from [JAXA’s map guide](https://jlpeda.jaxa.jp/en/product/archive/detail_02/). We link to the publisher for the imagery. No JAXA raster is shipped. See [[2026-12-16-m4-2-ryugu-products#Map review]] for the coverage measurements.

## Eros near-infrared layer

[NEAR MSI albedo mosaics](https://astrogeology.usgs.gov/search/map/near_msi_albedo_mosaics), D. R. Golish, J. I. Brodbeck, C. Webber, K. J. Becker, C. A. Bennett and D. N. DellaGiustina (USGS Astrogeology, 2023). The publisher requests author citation. The app cites the map separately as `usgs-eros-msi-albedo`. Filter 4 measures near-infrared albedo at 950 nm. The 10–30 m average misregistration reported by USGS concerns the source images. It gives no bound on placement on the display mesh.

Both shape kernels have centre, surface and frame 2000433. The [512Q notes](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/dsk/asteroids/eros/near-a-msi-5-erosshape-v1_0_512q.cmt) and [PDS4 record](https://sbn.psi.edu/pds/resource/doi/erosshape_1.0.html) distinguish preparation in 2008 from publication in 2020. The 512Q kernel has 1,579,014 vertices and 3,145,728 plates. A discrepancy in the published voxel counts prevents assuming file identity. [[2026-12-16-m4-2-eros-registration#Execution record|Control review]]

| Distance at corresponding ICQ grid positions | Median | 95th percentile | Maximum |
|---|---:|---:|---:|
| 25,350 shared vertices including duplicate borders | 0.097 m | 0.664 m | 16.52 m |
| Fine vertices against interpolation on the 64Q triangles | 4.39 m | 19.20 m | 85.70 m |

These are positional differences in the fixed frame. They do not measure nearest-surface distance or navigation accuracy.

The cylindrical GeoTIFF has 10,682 × 5,341 little-endian float32 samples from byte offset 32,709. The ISIS label uses a 17,000 m projection radius and 10 m spacing on that reference sphere. The upper-left edge is (−53,410 m, 26,710 m). Add a half pixel inward before calculating latitude and east longitude relative to the 180° meridian. The first row lies beyond the north pole and is entirely null. The GeoTIFF and ISIS coordinates take precedence over the conflicting XML display direction.

- Of 57,052,562 samples, 36,631 are null and none are zero. Binning by source centre masks 1,732 cells with incomplete coverage.
- A ray from the origin can cross more than one surface in a concavity. The 64Q mesh has 28 inward radial crossings by plate orientation, and 512Q has 8,636. Their conservative angular boxes mask 136 and 656 cells respectively, with overlaps. The final union including missing inputs is 2,414 of 524,288 cells (0.46% of the grid, without area weighting).
- The [Gazetteer](https://planetarynames.wr.usgs.gov/SearchResults?Feature+Type=9_Crater%2C+craters&Target=137_Eros) places Psyche at 31.6° N, 94.6° E. [NEAR images](https://science.nasa.gov/photojournal/a-look-at-psyche/) show bright wall material. Within a 10° neighbourhood the 90th percentile is 0.264, compared with 0.236 after east–west reversal, 0.220 after north–south reversal and 0.245 after a half turn. This supports the axes at coarse scale.
- Retain only relative contrast. Clip the valid means at their 2nd and 98th percentiles (0.15555 and 0.26514) and quantise to 1–255. Zero denotes excluded locations. Do not use the display grid for readings, visible colour or dated lighting. [[2026-12-16-session-m4-2-eros-registration#Reviewed views]]
