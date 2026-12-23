---
title: 0011 Exhibit stylized models
tags: [decision]
---

# 0011 Exhibit stylized models

Back to [[Home]] · Spec: [[2026-11-28-m2c-exhibit-design]] §3, §4 · Plan: [[2026-11-28-m2c1-stylized-data]] · Date: 2026-11-28 · Status: proposed (builder's judgement; for the user to read)

## Context
M2 spec §2 and §9 promise an Exhibit style: "low-poly meshes built *from official elevation and colour data*, labelled **stylized**". The program plan Step 3 asks for a faceted mesh and a small palette per body, built by a pipeline step, deterministic and under a size budget. The raw elevation and colour products are already cached in `pipeline/raw/textures/` (4.6 GB), except an elevation map for Venus. The committed outputs today are WebP tiers; no elevation grid is committed.

## Options
1. **A. Stylize at run time in the shader.** Posterize the Realistic colour tiers and displace a sphere by the normal map. No new data. But the normal maps are not heights, facets would come from the GPU's tessellation, and there is no provenance to cite or test.
2. **B. A full mesh per body (glTF), decimated from the elevation.** Flexible shapes, but each file is hundreds of KB to MB, it needs a mesh library or a glTF writer, and determinism depends on the decimator.
3. **C. One shared icosphere, with heights and palette indices per body (chosen).** The pipeline and the app build the same level-5 icosphere from one pure function in `src/core/exhibit/icosphere.ts` (10,242 vertices, 20,480 faces). Each body's file stores only a height per vertex (Int16, metres) and a palette index per face (Uint8), plus a palette of at most 8 colours and its provenance.

## Decision
**Option C.**
- **Build step:** a new script, `npm run exhibit` (`-- --offline` from the cache), in `pipeline/exhibit/`. It reads the same cached products as `npm run textures` through `fetchBinaryCached`, and adds one product: the Magellan global topography ([[USGS Venus Magellan Global Topography]], 67 MB). `npm run data` and `npm run data:offline` do not read the 4.6 GB raw cache. They merge the committed Exhibit index, as they already merge `public/textures/imagery.json`, and check every file's hash, size and sources.
- **Heights:** resampled to a 1° grid (360 x 180; the 16-bit DEMs box-averaged, Earth's 8-bit PNG by sharp's Lanczos filter), then sampled bilinearly at each vertex. Relief exaggeration k = max(1, floor(0.03 x R / span)), where R is the cited equatorial radius and span the height range of the stored vertices: the highest relief is drawn at about 3 % of the radius. k is written in the file and shown on screen.
- **Colours:** the colour map at the same grid, sampled at each face centroid, converted to OKLab and quantized by k-means to 8 colours. The start centres are the means of 8 equal-count groups sorted by lightness, so no random seed is used. The giants take one colour per latitude row (no elevation). The Sun has no official colour map: its 8 shades come from its illustrative display colour and are labelled illustrative.
- **Budget:** at most 64 KiB per file and 640 KiB for all ten (about one committed 1k colour tier per body).
- **Determinism:** no timestamps in the model files; the same inputs and the same `sharp` version give byte-identical files. The provenance records each raw input's SHA-256.

## Consequences
- Every facet traces to a cached official product, with its hash, so the "stylized" label has a citation.
- The mesh resolution is fixed (about 2° facets). A finer mesh later means a new level and new files.
- `npm run exhibit` must be rerun after `npm run textures` downloads change, or after the cited radii change. `npm run data:offline` fails if a committed file no longer matches its index.
- Cost if wrong: a shader-only Exhibit (option A) would have been less work, but could not meet M2 spec §2's "built from official elevation".
