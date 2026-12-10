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

## Execution record

### December 11, 2026

The user asked to finish Step 7 and continue with the steps that follow. [[2026-12-11-session-m3-1]]

- **Commits.** `64c09f5` (the implementation), then the fix wave `ebdc427`, `f4c7e96`, `3593050` and `0e642f5`. Nothing is pushed.
- **Goldens.** `13-top-down-sun`, `13b-from-body-earth`, `13c-fly-mars` and `13d-phone-fly-mars` run at High with effects on. The reviewed copies are in `Assets/m3-1/`.
- **GPU (Intel UHD, Medium).** Top-down 9.07 ms, From-body 10.87 ms (Sun behind), From-body with the Sun on the horizon 13.68 ms (recorded only), Fly 10.35 ms. Auto settled at Medium in all four. Before the fix wave, From-body with the Sun in view cost 16.44 ms and Auto fell to Low.
- **Whole-branch review.** No Critical findings and seven Important ones, all fixed in the fix wave. Depth of field focused on the ground, and orbit lines streaked the sky in From-body. The ground shaded the whole globe under its cap, with float32 error at 2 m. The control row wrapped, and Fit ignored the panels. The arrow keys were taken from sliders, and carry-over rows 87, 89 and 90 were open.

- **Scoped re-review.** No Critical findings. One Important regression: in Fly, the movement keys stopped after a click on a checkbox or the time slider. The controller fixed it: arrows stay with controls that use them, and letters and Shift stop only for text entry. The From-body cap is also skipped for the one frame before the body's rotation is known. 2,009 unit tests and the 7 M3 view and search browser checks passed.
- **Re-review notes kept as they are.** The Top-down Fit offset is in km, so the system drifts from the centre of the free area after a zoom; Fit centres it again. From-body with the Sun in view is recorded only, not checked against the 30 ms Sun-in-frame limit. It measured 13.68 ms.

**Rulings**
- **R1.** The From-body view with the Sun on the horizon is recorded only. Spec §14 sets the 14 ms target with the Sun off screen.
- **R2.** Golden 13 uses the spec's default Top-down target, the Sun. An end-to-end check covers Top-down on Earth.
- **R3.** Carry-over rows 87, 89 and 90 are fixed in M3.1, as spec §10 assigns them.
- **R4.** From-body hides the orbit lines itself. The layer setting is unchanged.
- **R5.** The lens flare stays in From-body.
- **R6.** Top-down labels still declutter on overlap. No label hides for size or distance there.
- **R7.** The From-body ground is accepted as a smooth plane. The map has about 2 km per texel.

**Deferred minors**
- Three tests were written with their code, not run red first: `keyTargets`, the Fly buttons and the follow link.
- Vitest sometimes fails every file at `src/test/setup.ts:5` with "failed to find the current suite". A rerun passes. `missions.test.ts` failed once while Playwright ran at the same time.
