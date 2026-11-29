---
title: USGS moon and dwarf planet mosaics
publisher: USGS Astrogeology Science Center (NASA Galileo, Voyager, Cassini, Viking, Mars Express, New Horizons and Dawn data)
url: https://planetarymaps.usgs.gov/mosaic/
used-for: [colour maps of the M3 moons and dwarf planets (planned, M3.2 and M3.3)]
tags: [data-source]
---

# USGS moon and dwarf planet mosaics

Back to [[Home]] · Spec: [[2026-11-28-m3-moons-and-dwarf-planets-design]] §7

- **Publisher:** USGS Astrogeology Science Center. The mosaics are built from NASA mission data (and ESA Mars Express and DLR processing for some).
- **URL:** https://planetarymaps.usgs.gov/mosaic/ (it redirects to the bucket listing https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/). Each product also has a `.lbl` label and a `.md5` file beside it.
- **Status:** planned. Nothing is downloaded or used yet. M3.2 and M3.3 add the products to `pipeline/textures/manifest.ts`, each as its own source id.
- **Checked on 2026-11-28** (bucket listing; sizes are the listed object sizes):

| Body | File (under `mosaic/`) | Size | Notes |
|---|---|---|---|
| Io | `Io_GalileoSSI-Voyager_Global_Mosaic_ClrMerge_1km.tif` | 196.6 MB | colour merge; a greyscale version is 65.5 MB |
| Europa | `Europa_Voyager_GalileoSSI_global_mosaic_500m.tif` | 192.8 MB | greyscale |
| Ganymede | `Ganymede_Voyager_GalileoSSI_Global_ClrMosaic_1435m.tif` | 199.2 MB | colour |
| Callisto | `Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif` | 114.6 MB | greyscale |
| Mimas | `Mimas/Cassini_DLR_Mimas.zip` | 39.7 MB | contents not checked |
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
- **Licence:** USGS public domain (U.S. Government work), as for [[USGS Mercury MESSENGER Mosaics]]. The licence and credit line of each product are read from its label when M3.2 or M3.3 adds it.
- **How it will be cited:** one source per product, titled by its label's product name, publisher "USGS Astrogeology Science Center", URL of the product file.
- **Not checked:** the projection, longitude convention and coverage of each file. They are read from the `.lbl` labels when each product is added, and each map gets a placement guard (like `pipeline/textures/placement.test.ts`).
