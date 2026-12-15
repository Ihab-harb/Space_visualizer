---
title: USGS moon and dwarf planet mosaics
publisher: USGS Astrogeology Science Center (NASA Galileo, Voyager, Cassini, Viking, Mars Express, New Horizons and Dawn data)
url: https://planetarymaps.usgs.gov/mosaic/
used-for: [M3.2 moon colour maps, M3.3 New Horizons and Dawn maps]
tags: [data-source]
---

# USGS moon and dwarf planet mosaics

Back to [[Home]] · Spec: [[2026-11-28-m3-moons-and-dwarf-planets-design]] §7

- **Publisher:** USGS Astrogeology Science Center. The mosaics are built from NASA mission data (and ESA Mars Express and DLR processing for some).
- **URL:** https://planetarymaps.usgs.gov/mosaic/ (it redirects to the bucket listing https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/). The nine standalone moon TIFFs have mapping labels. Mimas carries the projection inside its archived GeoTIFF.
- **Status.** M3.2 uses ten moon products. M3.3 adds the New Horizons mosaics of Pluto and Charon and the Dawn mosaics of Ceres and Vesta.
- **Checked on 2026-11-28** (bucket listing; sizes are the listed object sizes):

| Body | File (under `mosaic/`) | Size | Notes |
|---|---|---|---|
| Io | `Io_GalileoSSI-Voyager_Global_Mosaic_ClrMerge_1km.tif` | 196.6 MB | colour merge; a greyscale version is 65.5 MB |
| Europa | `Europa_Voyager_GalileoSSI_global_mosaic_500m.tif` | 192.8 MB | greyscale |
| Ganymede | `Ganymede_Voyager_GalileoSSI_Global_ClrMosaic_1435m.tif` | 199.2 MB | colour |
| Callisto | `Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif` | 114.6 MB | greyscale |
| Mimas | `Mimas/Cassini_DLR_Mimas.zip` | 39.7 MB | Cassini ISS/DLR global basemap, 5760 × 2880 |
| Enceladus | `Enceladus_Cassini_ISS_Global_Mosaic_100m_HPF.tif` | 125.5 MB | high-pass filtered |
| Titan | `Titan_ISS_P19658_Mosaic_Global_4km.tif` | 8.2 MB | near-infrared through the haze, not a visible-light view |
| Iapetus | `Iapetus_Cassini_Voyager_mosaic_global_783m.tif` | 16.6 MB | |
| Triton | `Triton_Voyager2_ClrMosaic_GlobalFill_600m.tif` | 300.0 MB | Voyager 2 saw about half of Triton; "GlobalFill" areas are filled |
| Phobos | `Phobos_Viking_Mosaic_40ppd_DLRcontrol.tif` | 103.7 MB | also `Phobos_ME_SRC_Mosaic_Global_16ppd.tif`, 16.6 MB |
| Deimos | none found | — | placeholder |
| Pluto | `Pluto_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif` | 309.8 MB | the far hemisphere was seen at low resolution |
| Charon | `Charon_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif` | 80.6 MB | as Pluto |
| Ceres | `Ceres_Dawn_FC_DLR_global_20ppd_Oct2015.tif` | 27.3 MB | |
| Vesta | `Vesta_Dawn_FC_HAMO_Mosaic_Global_74ppd.tif` | 356.7 MB | |
| Eris, Makemake, Haumea | none | — | placeholder; no spacecraft has visited them |

- **Elevation, for later:** Charon (`Charon_NewHorizons_Global_DEM_300m_Jul2017_16bit.tif`, 161.2 MB), Pluto (619.6 MB), Ceres (466.6 MB) and Vesta (597.3 MB) DEMs are listed. M3 uses colour only unless a step says otherwise.
- Each moon product has a source record with its filename, credit, download URL and retrieval date. The Mimas record credits NASA/JPL-Caltech/Space Science Institute and DLR processing. [JPL map credit](https://www.jpl.nasa.gov/images/pia17214-mimas-global-map-june-2017/) · [DLR atlas publication](https://www.usgs.gov/publications/final-mimas-and-enceladus-atlases-derived-cassini-iss-images)

## Placement verified on December 13

The nine mapping labels are in `pipeline/fixtures/labels`. The table records the declared coordinate convention and the rotation needed to put longitude zero at the centre of the published texture. Each product uses an eastward image axis.

| Moon | Label longitude | Range | Rotation |
|---|---|---|---|
| Callisto | PositiveWest | 0° to 360° | 180° |
| Enceladus | PositiveEast | 0° to 360° | 180° |
| Europa | PositiveWest | 0° to 360° | 180° |
| Ganymede | PositiveEast | 0° to 360° | 180° |
| Iapetus | PositiveWest | -180° to 180° | 0° |
| Io | PositiveWest | -180° to 180° | 0° |
| Phobos | PositiveEast | -180° to 180° | 0° |
| Titan | PositiveWest | 0° to 360° | 180° |
| Triton | PositiveEast | -180° to 180° | 0° |
| Mimas | GeoTIFF, eastward | −180° to 180° | 0° |

The Mimas archive member `Cassini_DLR/MI_170630_DLR_basemap.tif` uses equidistant cylindrical projection, central longitude 0°, a 198.2 km reference sphere, and 216.20 m pixels. The tie point is (−622663.95, 311331.98) metres at the upper left. The source grid and the published map agree around Herschel. Mimas uses this map. Deimos retains the plain-colour rendering.

For Herschel, Stickney, Baghdad Sulcus and Cay, a uniform bright or dark floor is an unreliable orientation check. The regression fixture records the mean grey of 25 one-degree terrain cells from each original TIFF. To reproduce it, verify the source SHA-256, decode the original to luminance with Pillow, then box-average to 360 × 180. Start at the cell containing the catalogue feature centre. Sample a centred 5 × 5 grid in south-to-north row order, moving east within each row. The step is 3° except at Baghdad Sulcus near the pole, which uses 1°. Use the longitude bounds above for the source columns. Each released map matches its reference within 3% mean absolute luminance error and fails that tolerance when mirrored or turned 180°.

The other guards use Loki Patera, Pwyll’s dark inner ejecta, Galileo Regio and Osiris, Valhalla’s bright 600 km centre, Xanadu and Cassini Regio. Shangri-La is absent from the committed feature list. Some polar regions are black in the original mosaics. Enceladus emphasizes relief through high-pass filtering. Triton includes filled regions as well as gaps. [Pwyll crater](https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/pwyll-crater/) · [Callisto mosaic](https://science.nasa.gov/resource/callisto-mosaic/)

## New Horizons and Dawn placement on December 15

All four products are single-band 8-bit GeoTIFFs. Their ISIS labels are in `pipeline/fixtures/labels/`. The image axis runs eastward. Use the minimum and maximum longitudes in the mapping group. The `LongitudeDomain` field alone is ambiguous on Pluto and Ceres.

| Body | Pixels | Longitude range | Rotation | Terrain check | Mean error, correct / mirror / half-turn |
|---|---|---|---|---|---|
| Pluto | 24,888 × 12,444 | 0° to 360° | 180° | Al-Idrisi Montes | 0.61% / 10.82% / 10.12% |
| Charon | 12,693 × 6,347 | −180° to 180° | 0° | Butler Mons | 0.45% / 20.30% / 10.37% |
| Ceres | 7,383 × 3,691 | 0° to 360° | 180° | Occator | 0.69% / 7.95% / 7.92% |
| Vesta | 26,704 × 13,352 | −180° to 180° | 0° | Marcia | 0.20% / 8.25% / 7.25% |

For these four fixtures, read the original band from the one-based `StartByte` in each label. The first TIFF strip offset matches `StartByte − 1`. Average the raw pixel centres in each one-degree cell, excluding zero. Sample the 5 × 5 grid described above at a 3° step. Compare to the 1k WebP reduced to 360 × 180. The threshold is 3% of the full brightness scale. The SHA-256 values in `terrain-samples.json` also identify the inputs to the Exhibit models.

[New Horizons images](https://science.nasa.gov/photojournal/global-mosaics-of-pluto-and-charon/) vary in resolution. The south was in darkness during the encounter. [Pluto](https://www.usgs.gov/media/images/pluto-global-mosaic-new-horizons-july-2017) and [Charon](https://astrogeology.usgs.gov/search/map/charon_new_horizons_lorri_mvic_global_mosaic_300m) use flat grey for uncovered areas. [Dawn’s Ceres mosaic](https://planetarymaps.usgs.gov/mosaic/Ceres_Dawn_FC_DLR_global_20ppd_Oct2015.tif) also has polar gaps. The four TIFFs mark zero as missing. The resampler drops only those pixels and preserves observations as dark as 1. An entirely empty cell gets the same grey as Exhibit’s missing-data faces. No terrain is extrapolated.

[USGS’s Vesta HAMO product](https://astrogeology.usgs.gov/search/map/vesta_dawn_fc_hamo_global_mosaic_60m) already incorporates the 150° shift placing [Claudia at 146° east](https://planetarynames.wr.usgs.gov/Feature/14877). Applying it again would misplace the surface. The dark northern pixels have nonzero values. The drawer calls out that appearance.
