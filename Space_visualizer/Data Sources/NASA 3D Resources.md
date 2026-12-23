---
title: NASA 3D Resources
publisher: NASA
url: https://github.com/nasa/NASA-3D-Resources
used-for: [spacecraft models]
tags: [data-source]
---

# NASA 3D Resources

Back to [[Home]] · [[2026-12-23-m6-2-spacecraft-models|M6.2 plan and results]]

- **Publisher:** NASA. Each model also has a page on science.nasa.gov/3d-resources, which the app cites.
- **Version used:** commit `11ebb4ee043715aefbba6aeec8a61746fad67fa7`, with a digest for each file.
- **Licence:** NASA media usage guidelines. NASA is credited in the app.
- **How it is refreshed:** `npm run spacecraft:models`, then `npm run spacecraft -- --offline`, then `node scripts/sources-register.mjs`.
- **Reference files:** `pipeline/reference/spacecraft-models.json` (curated) and `spacecraft-models-built.json` (generated).

## Sizes

NASA does not state a scale on the model pages, so one part of each model is measured and compared with a published size.

| Model | Part | In the model | Published | Difference | File |
|---|---|---:|---:|---:|---:|
| Voyager Probe (B) | dish | 3.81 m | 3.7 m | 3.0% | 359 KB |
| Cassini-Huygens (A) | dish | 4.01 m | 4 m | 0.3% | 397 KB |
| New Horizons, three print parts | dish | 2.10 m | 2.1 m | 0.0% | 150 KB |
| Juno (A) | circle swept by the panels | 20.17 m | 20 m | 0.9% | 1,244 KB |
| Parker Solar Probe | heat shield | 2.25 m | 2.3 m | 2.2% | 484 KB |
| James Webb Space Telescope (B) | sunshield, length | 21.00 m | 21.197 m | 0.9% | 1,325 KB |

All six take 4.05 MB.

## Known limits

- **Webb's sunshield is too narrow.** It is 12.87 m wide in NASA's model and 14.162 m in reality, about 9% less. Only the length is checked. The app draws NASA's model as it is.
- **One dimension per model is checked.** The rest of the shape is NASA's.
- **New Horizons has no colours** in NASA's files. The app's colours are illustrative. Its parts are printed at 1/20 scale and fit by NASA's assembly sheet.
- **Cassini's size** comes from a PDF press kit. The sentence was compared by hand on 2026-12-23.
- **Direction.** Horizons does not say how a spacecraft was turned. Antennas face Earth. The shields of Parker and Webb face the Sun.
