---
title: M3.1 views and search
date: 2026-12-10
tags: [plan, m3]
---

# M3.1 views and search

Branch `m3-1-views-search` starts at `adb0017`. The ten existing bodies are the test catalogue. [[2026-11-28-m3-moons-and-dwarf-planets-design#9. Views (M3.1)|Camera specification]] · [[2026-11-27-next-ten-steps]]

1. Generate the startup search index in `pipeline/run.ts` from the validated catalogue and details. Check every body and landmark against the published files. Add the keyboard-accessible header search and open results through the current selection and Explore stores.
2. Wire six layer controls through the view state, scene and `hide=` URL parameter. Verify that toggling stars, orbit lines, labels, pins and field lines preserves navigation.
3. Add Top-down to the camera rig. Pan in the ecliptic plane, zoom and fit the selected system. Rework label priority, viewport clipping, panel coverage and hysteresis.
4. Add From-body with east-positive coordinates, rotation at the current date, local map and horizon. Check the direction of the sky from a known Earth site. Restrict the view to supported surfaces.
5. Add Fly with keyboard, pointer and touch navigation, distance-scaled speed and surface clearance. Route the new views through controls, shortcuts and shareable URLs. Cover Explore transitions and reduced motion.
6. Verify desktop and phone layouts, keyboard search, golden images and GPU performance. Record results and any open issues in the vault before moving to M3.2.

## Implementation record

The offline data build produced `solar-system/search.json` with ten bodies and 111 landmarks. Every result carries the same identifiers used by the catalogue or Surface card. The keyboard test opens Mars and then Olympus Mons. The six layer switches also accept `hide=` in shared URLs.

Top-down looks along the ecliptic pole. Its pan scale follows the field of view, and Fit includes the orbits around the selected body. Body labels use category priority, a four-pixel reappearance margin, viewport bounds and the visible panels. From-body follows the rotating ellipsoid two metres above the mapped position. The fine local mesh shares the globe's texture projection. Fly uses distance to the nearest body for speed and clips movement at 1.2 equatorial radii. The three camera modes use keys 3–5 outside Explore.

The browser sky check places the observer at 89° south near the March equinox. At Greenwich noon the Sun appears near the centre of the north-facing horizon. Moving ten degrees east shifts the Sun west. On the phone, the initial Fly screenshot showed a collision between the flight buttons and the UTC date. The buttons now have their own row.
