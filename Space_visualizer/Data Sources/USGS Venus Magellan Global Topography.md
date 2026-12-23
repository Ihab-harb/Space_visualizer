---
title: USGS Venus Magellan Global Topography
publisher: USGS Astrogeology Science Center (NASA Magellan data; Magellan Team)
url: https://astrogeology.usgs.gov/search/map/venus_magellan_global_topography_4641m
used-for: [Venus stylized relief (Exhibit, M2c.1)]
tags: [data-source]
---

# USGS Venus Magellan Global Topography

Back to [[Home]] · Spec: [[2026-11-28-m2c-exhibit-design]] §4 · Plan: [[2026-11-28-m2c1-stylized-data]] · Decision: [[0011-exhibit-stylized-models]]

- **Publisher:** USGS Astrogeology Science Center. Primary authors: the Magellan Team. Originators: Peter Ford, Gordon Pettengill, Fang Liu, Joan Quigley. Publication date 1997-12-18.
- **Product page:** https://astrogeology.usgs.gov/search/map/venus_magellan_global_topography_4641m ("Venus Magellan Global Topography 4641m"; checked 2026-11-28, HTTP 200).
- **File used:** `Venus_Magellan_Topography_Global_4641m_v02.tif` at https://planetarymaps.usgs.gov/mosaic/Venus_Magellan_Topography_Global_4641m_v02.tif (redirects to the USGS bucket `asc-pds-services.s3.us-west-2.amazonaws.com`; 67,142,279 bytes, last modified 2022-11-10; checked with a HEAD request on 2026-11-28).
- **Format (read from the first 128 KB of the file on 2026-11-28):** classic little-endian TIFF, 8192 x 4096 px, one band, 16 bits, SampleFormat 2 (signed integer), no compression, strips of one row (4096 strips). It has a GDAL NoData tag. The existing signed strip reader (`readSignedTiffFloat` in `pipeline/textures/rasters.ts`) can read it once it skips NoData.
- **What the page says (quoted):**
  - "Each GTDR pixel is represented by a 16-bit integer. Pixels lying outside the domain of the projection are set to NoData (-32768). In all images, pixels with unknown or unmeasured values are also set to NoData. The remaining values have been processed into elevations with a data range of -2951 to 11687 meters."
  - "To return these values from elevation back to radius values use the following equation: Radius = DN + 6051000.0"
  - "Purpose: Topographic elevation in meters as collected from Magellan altimetry."
  - Projection: Simple Cylindrical, planetocentric, longitude positive east, domain -180 to 180; 4641.0589 m per pixel; radius 6051000 m.
- **Used for:** the heights of Venus's stylized Exhibit model only (`npm run exhibit`, M2c.1). Values are metres above the 6,051.0 km reference radius. NoData pixels are left out of every average; a model vertex with no data is filled from its neighbours, and the count is written in the model's provenance.
- **Not used for:** Realistic shading (Venus keeps its illustrative cloud deck and the C3-MDIR radar view). No value shown in the app is read from it.
- **Licence:** "Access Constraints: public domain". "Use Constraints: Please cite authors". The app cites it as `usgs-venus-magellan-topography`, with the Magellan Team named in the publisher field.
- **Accuracy / caveats:** the page gives "Vertical Positional Accuracy Report: Best Effort". The model averages it to a 1° grid and exaggerates the relief (the factor is shown on screen), so heights are never read from the model.
- **Cache:** the download goes to `pipeline/raw/textures/venus-topography.tif` (git-ignored). It is the only new download of M2c.1; every other input is already cached.
- **How it is refreshed:** `npm run exhibit` (add `-- --offline` to rebuild from the cache), then `npm run data:offline` to merge the Exhibit index into `public/data`.
- **Built by:** `pipeline/exhibit/` (product `venus-topography` in `pipeline/textures/manifest.ts`).

The December 2 download contained 67,142,279 bytes with SHA-256 `92dd2c8850b128f9dcceb400f1367e3df96229f5309840fee4275b74f192ea11`. The model stores −1,256 to 9,616 m, fills 145 vertices from their neighbours and uses 16× relief. [[2026-11-28-m2c1-stylized-data]]
