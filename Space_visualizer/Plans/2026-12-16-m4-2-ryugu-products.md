---
title: M4.2 Ryugu products
date: 2026-12-16
status: complete locally
tags: [plan, m4]
---

# M4.2 Ryugu products

[[2026-12-16-session-m4-2-small-body-products#Handoff]] · [[NAIF asteroid shapes]] · [[2026-12-16-session-m4-2-ryugu-products|Session]]

Local branch `m4-2-ryugu-products` starts from `fe53527`.

- [x] Check the Hayabusa2 shape, frame kernel, authorship, right to adapt and suitability for the existing viewer.
- [x] Check the map projection and coverage. Keep maps independent of the geometry until registration and visibility are verified.
- [x] Test and publish supported products with citations. Leave Ryugu’s diameter, orbital solution, scene and Exhibit unchanged.
- [x] Review desktop and phone screenshots, check offline replay, startup and tests. Record results and the next step.

## Shape review

The [Hayabusa2 archive](https://naif.jpl.nasa.gov/pub/naif/pds/pds4/hyb2/hyb2_spice/spice_kernels/dsk/) has both structure-from-motion and stereophotoclinometry models. Selected the March 2020 SPC 49K model. It spans the proximity operations, fits the existing indexed format and preserves every plate. See [[NAIF asteroid shapes#Ryugu and Hayabusa2]] for the label, authors, policy, frame and IDs. Its 25,350 source vertices include 24,578 used indices. There are 49,152 triangles. The X extent is 1.01936 km. The 589,856-byte model has SHA-256 `154e5057ab44052eeb1ecb95e98b550c3db6b2be5acbff9c19eeb641846aa15f`.

Checked all edges for unique reverse partners, nonzero area, finite coordinates and positive volume. Twenty outward triangles have a negative dot product between the normal and position from the archive origin. A radial ray can reach more than one plate in a concavity. Any future texture assignment needs visibility checks.

## Map review

The [JAXA map guide](https://jlpeda.jaxa.jp/en/product/archive/detail_02/) distinguishes mosaics, false-colour albedo and scientific layers. The separate high-resolution mosaic covers low latitudes only. Downloaded these three TIFFs from DARTS and inspected the metadata and the two single-band arrays on December 16.

| Product | Measured coverage or metadata | SHA-256 |
|---|---|---|
| [Global map 2](https://data.darts.isas.jaxa.jp/pub/hayabusa2/map_product/02_ONC_v-band_Basemap2/hyb2_onc_Global_02_l3dm_v06.tif) | 6,379,719 usable pixels of 6,480,000. The other 100,281 carry the explicit −1 sentinel. The last row has 308 valid cells of 3,600. | `773fbf200f3961fa33febe68f5e38e1be12994441db7575a1fae67ed63e8de63` |
| [v-band normal albedo](https://data.darts.isas.jaxa.jp/pub/hayabusa2/map_product/05_ONC_Normal_Albedo_v-band/v-band_Normal_albedo_map.tif) | All values are finite and nonnegative. The file contains 135,231 exact zeros. The raw NoData field is negative. Zero remains ambiguous. | `6ef3be520c09466c03e8bcb489eae0670b6a0615f35b3734d318f5b6a75eefa7` |
| [False-colour normal albedo](https://data.darts.isas.jaxa.jp/pub/hayabusa2/map_product/04_ONC_Normal_Albedo_RGB/JADE_Ryugu_NormAlbedoV1j_rgb_bvx.tif) | Three 8-bit channels. The reviewed TIFF lacks the scale, tiepoint and GeoKey tags seen in the single-band products. The archive describes an enhanced spectral composite. | `ba635a1e53cdc0ed75e2ccbaae7bce0f2e67529004d8747508bc5b016901fd88` |

All three have 3,600 columns and 1,800 rows. The two single-band files specify a Ryugu JAXA2024 sphere of radius 448 m. Their upper-left tiepoint is 0°, +90° with 0.1° pixels. The guide describes equirectangular projection. The label on that reference sphere does not establish registration to the March 2020 DSK. A count of valid grid cells gives no surface-area fraction.

To repeat the counts, open the first page of each TIFF with `tifffile.TiffFile`, inspect tags 33550, 33922, 34735–34737 and 42113, then read the single-band arrays with `page.asarray()`. Use `numpy.isfinite(a) & (a != -1)` for the mosaic. Count `a == 0` separately for albedo. Read tag 42113 directly. The tested tifffile release warned about casting the albedo sentinel to float32 and returned a default zero for `page.nodata`. Treating that fallback as authoritative would discard data without evidence.

**Decision.** Link to the official guide in the viewer and the drawer. Keep the archived rasters out of the build. Verify the longitude convention, control surface, shadows and pixel masks before attempting projection. Recheck [image usage conditions](https://www.isas.jaxa.jp/en/imagepolicy) before any redistribution.

## Verification

- The new tests initially failed on the missing shape. The converter rebuilt all three files offline. The Eros and Itokawa digests stayed unchanged. The catalogue rebuilt with 35 bodies and 328 sources. The generated register found no unused references.
- Typecheck, production build and 2,393 Vitest cases in 217 files passed. Vite retained the existing bundle-size warning.
- Both initial Ryugu views passed. The first combined browser run passed 10 of 11. The screenshot poll for Eros zoom timed out after five seconds under parallel software rendering. Extended that poll to 15 seconds, compared Top directly to the zoomed view and reran the two files with two workers. All 11 passed. [[2026-12-16-session-m4-2-ryugu-products#Reviewed views]]
- The cold production startup test passed. The median for the 35-body catalogue was 766.1 ms, compared with 560.1 ms for the ten-body baseline. The 206 ms difference covers all 25 additions. No shape was fetched before the first frame. The complete browser suite and frame-time matrix were outside this targeted run.
