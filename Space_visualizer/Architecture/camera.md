---
title: camera
tags: [architecture]
---

# camera (`src/camera`)

Back to [[Home]] · [[Overview]]

- **Controllers** each provide `enter`, `update(input, ctx) → CameraPose`, plus view-specific actions. `CameraSystem` owns one of each and switches between them with a transition.
- **Orbit:** rotate, zoom and pan around a pivot body. Clicking a body only selects it; double-clicking (or "Centre view") moves the pivot to it.
- **Follow:** selecting a body flies to it (4 radii away) and tracks it. "Rotate with body" measures the camera offset in the body-fixed frame, so the surface stays still under the camera.
- **Screen up:** ecliptic north, except co-rotating Follow, where it is the body's pole, so the body stays upright instead of rocking by its axial tilt. Transitions blend `up` too.
- **Leaving Follow:** Orbit view takes the followed body as its pivot.
- **Transitions:** 1.6 s, with distance to the destination interpolated logarithmically; instant when the system's reduced-motion setting is on.
- **Safety:** the camera never comes closer than 1.2 radii to the body it looks at; elevation is clamped to ±89.9°; `lookRotation` handles looking straight along the up axis.
- **Input:** drag on the canvas to rotate, right-drag or Shift-drag to pan, wheel (anywhere over the scene, including labels) or pinch to zoom; drags longer than 4 px don't count as clicks.

## Tour (`src/camera/tour.ts`, spec §5)
Started by **T** or the bottom bar's Tour button; `tourStore` holds `active` and a `seq` that restarts it.
- **Stops (`buildTour`):** the Sun (10 radii away), the planets in order of semi-major axis (6 radii away), then the overview (2.2 × 10⁹ km, 30° elevation, nothing selected).
- **Phases (`tourPhase`):** each stop is a 5 s flight followed by a 7 s dwell. Flights reuse the transition's easing with distance interpolated in log space. During a dwell the camera orbits the body at 4°/s at 14° elevation, on the lit side (azimuth toward the Sun plus 35° so the terminator shows).
- **Selection:** each stop selects its body, so the header and drawer follow the tour; the overview deselects.
- **Time:** the tour never changes or pauses time.
- **Exit:** any user input stops it: any key except a bare modifier or an auto-repeat (`useHotkeys`), pointer, wheel and touch (`useTourExit`), or the Tour button / **T**, which toggle. Finishing the last stop also stops it. On exit control returns to Orbit around the current stop, from the camera's present pose, so there is no jump; the exception is **2**, which ends the tour in Follow on the current stop's body (the hand-back does not write the view store, so the requested view wins). Space and Enter on the Tour button stop it through the button, not the key handler.
- **Reduced motion:** flights become cuts. The dwell rotation continues (a known gap, listed in the carry-over note).
- **Implementation:** a `tour` block in `CameraSystem` runs before the controllers; `tour.test.ts` covers stops, phases and poses.

## Explore framing (M2b.3)
Files: `src/camera/explore.ts` and the Explore path in `CameraSystem.tsx`. The camera is orbit-only in Explore.
- **On entry:** `CameraSystem` saves the active view, the orbit state and the follow state, once per session. It then frames the body: orbit target = the body, pan cleared, distance `EXPLORE_CAMERA.frameRadii` 3.4 R, elevation `tiltRad` -22 degrees below the entry view (so the cap bases show). It flies there, unless the URL opened Explore (then it cuts, and `dist` is ignored). The explode axis is the screen-up of the entry view (`orbitUp`).
- **Portrait fit:** `exploreFrameRadii(fov, aspect)` keeps 3.4 R on landscape screens. On a portrait screen it moves back until 1.2 R either side fits, capped at `maxRadii` 9 R. A 390 x 844 phone frames from about 5.6 R.
- **Tall stacks:** `exploreFitScale(halfHeightRadii, fov, aspect)` steps the camera back along its view line while the drawn stack is taller than `EXPLORE_FIT_HALF_HEIGHT` 1.05 R (the whole body is 1). It follows the eased progress, so the camera dollies out as the shells lift and back in on close. The user's own zoom multiplies it. A phone, already far back, steps back less or not at all.
- **Input:** orbit and zoom only. `exploreInput` drops pan, so the body stays centre stage (review fix wave).
- **A turned screen:** when the aspect changes in Explore, `reframeDistanceKm` makes the framing for the new shape a floor on the distance, but only when that shape needs more room (landscape to portrait); a further zoom-out by the user is kept, and a turn back does not pull the camera in.
- **In Explore:** distance 1.2 to 9 R. The look-at is shifted along up to the middle of the drawn extent (`shiftRadii`). Depth of field focuses on that shifted centre (see [[render]]).
- **Entry direction (M2b.4a):** Explore opens on the sunlit side. `exploreEntryAzimuth` returns the Tour's lit azimuth (toward the Sun plus 35 degrees, so the terminator shows) for every body but the Sun, which keeps the current azimuth. It is set in the same view change as the distance and tilt. Before M2b.4a the camera kept the direction it entered from, which opened Mercury on its night side.
- **Turn to a feature (M2b.4a):** selecting a feature (a pin, a name, the list or `feature=`) turns the orbit to face it, distance unchanged. `featureView(direction)` gives the target angles (elevation capped at `FEATURE_MAX_ELEVATION_RAD` 70 degrees, so a polar feature is not seen from straight above); `turnStep` eases over `FEATURE_TURN_SECONDS` 0.8 s with a smoothstep and takes the short way round in azimuth; `advanceTurn(turn, now, hasInput, reducedMotion)` is the pure per-frame reducer: any rotate or zoom input cancels the turn and leaves the view to the user, and reduced motion cuts to the target. `CameraSystem` starts a turn when `featureSeq` changes on Surface and the body's details are ready (`featureEntry` gives the position); an interior tab clears the turn. The turn ignores the Sun, so a selected feature can face the camera on the night side. Built in [[2026-11-15-m2b4a-feature-pins]] (Task 7).
- **On leave:** once the scene session has ended (the body is closed), the saved states are restored and the camera flies back. The orbit and follow controllers gained `restore(state)`. An end-to-end test checks the scene matches the frame before Explore, even when Esc is pressed mid-opening: the mean pixel difference must stay within the idle noise plus 0.05 (measured 0.006 to 0.007 against noise 0.002 to 0.003).
- **Fields framing (M2b.4b):** on Fields the camera steps back to fit the magnetosphere. `fieldsHalfHeightRadii(details)` is the larger of the outermost drawn field line and the magnetopause nose, times `FIELDS_FRAME_MARGIN` 1.15 (Earth 11.5 R; Jupiter about 113 R; 1 for a body without a dipole). `exploreFitScale` turns it into a distance, as for a tall exploded stack. Open: on a phone the card hides the lower half, the sunlit entry puts the tail into the screen, and Jupiter's globe is nearly invisible (see [[2026-11-19-m2b4b-fields-and-aurora]], Task 7 ruling). Built in Task 4.
