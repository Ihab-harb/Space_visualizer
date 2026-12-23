---
title: M4.2 Exploded margin and older sections
date: 2026-12-18
status: complete locally
tags: [plan, m4, performance, review]
---

# M4.2 Exploded margin and older sections

From [[2026-12-16-session-m4-2-regression#Open for the user]], items 1 to 3. Branch `m4-2-exploded-margin` starts at `9570240`. [[2026-12-18-session-m4-2-exploded-margin|Session]]

- [x] Find what Exploded spends its time on. Bring it under 14 ms with room to spare and no visible change.
- [x] Fix the overexposed rings of Saturn in Exhibit Studio.
- [x] Review M3.2 tasks 8 to 14, M3.3 and M4.1. Fix what is confirmed, each with a test that failed first.
- [x] Run the full browser suite and a targeted GPU check on the final code.

## Execution record

### Where the time went

Hiding one group at a time at Medium gave these main pass times in Exploded and Section.

| Change | Exploded (ms) | Section (ms) |
|---|---:|---:|
| Original | 7.09 | 6.74 |
| No interior grain | 4.78 | 4.97 |
| Rings of Saturn and Uranus hidden | 6.47 | 6.10 |

- **Distant rings.** Saturn and Uranus were about 10 pixels in radius. For each pixel the shader summed every profile texel under it, up to 2,048. The smaller the rings, the longer the sum. It now takes at most `RING_MAX_SAMPLES` 128. On both committed profiles the result stays within 3 of 255 levels of the full sum, which a test checks.
- **Interior grain.** The five octaves went finer than a pixel over much of Exploded. An octave now fades out between half a pixel and one pixel per cycle, and is skipped beyond that. Zooming in brings it back. This replaces the rule of December 16 to keep all five octaves everywhere.

### Medium GPU medians

| View | Before | After both changes | Final code |
|---|---:|---:|---:|
| Earth | 11.79 | 11.59, 11.67 | 11.58 |
| Surface | 13.45 | 12.91, 12.96 | 12.87 |
| Exploded | 14.24 | 13.23, 13.27 | 13.12 |
| Section | 13.92 | 13.22, 13.34 | 13.20 |
| Chapters | 12.50 | 12.57, 12.52 | 12.53 |
| Saturn system | 10.32 | 10.01, 10.06 | 9.94 |
| Exhibit Studio | 12.02 | 11.93, 11.96 | 11.91 |

All are milliseconds on the Intel UHD, against a 14 ms limit. Auto settled at Medium in Exploded and Section. The largest Medium submission gap was 24.0 ms. The Exploded frame median read 16.6 to 16.8 ms across runs. The browser rounds this clock to 0.1 ms and the screen refreshes every 16.67 ms, so a reading of 16.8 against the 16.7 ms limit is rounding. The complete 162-check hardware suite was not repeated.

### Rings in Studio

Studio sees the rings at a shallow angle, where each of the three lights is brightest. `STUDIO_RING_CEILING` 1.2 limits their sum softly. Lab changes little. A plain dimmer was tried first and turned the Lab rings grey.

The A and B rings look equally bright. The NSSDCA profile gives them nearly the same albedo, 0.933 and 0.936. The step in the M2c.3 image came from decoding that linear profile as sRGB, which M3.2 corrected. No contrast was added.

### Review of the older sections

Scope: `8e22ff2..m4-1-small-bodies`. Three bugs were confirmed and fixed in `8303f36`.

1. **No position at the date.** Such a body is placed at the centre of the Sun or of its planet. Orbit, Follow, Top-down and From-body used that point, so Eros in 1970 put the camera about 50 km from the centre of the Sun. The camera now goes to the Sun overview, or to the parent planet of a moon. Explore and Chapters do not open for that body. `hasPosition` is checked against the position model for every body over eight dates.
2. **False accuracy warning, 1800 to 1979.** One missing asteroid made the bar say that the Moon and planets use rough positions. Bodies without a position no longer count. A separate line names them, or counts them above three.
3. **Cutaways of three-axis bodies.** The cut faces, shells, hollows, their shadows and the depth ruler now use the second equatorial axis. On Vesta the face had stood about 9 km outside the crust. Enceladus, Europa and Titan were off by less.

### Verification

- Typecheck, the build and 2,425 unit tests passed.
- The full browser run on `8303f36` took 45.6 minutes. 322 of 323 passed first time. "High with a focused body runs the full stack" timed out on a slow page load and passed on retry.
- Cutaway screenshots changed by at most 7 of 255 levels from the speed work.
- The browser test of Europa under reduced motion failed once on a difference of 4e-12 in the camera rotation. It now allows for rounding.
