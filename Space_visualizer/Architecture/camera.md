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
- **In Explore:** distance 1.2 to 9 R (Fields: see below). The look-at is shifted along up to the middle of the drawn extent (`shiftRadii`). Depth of field focuses on that shifted centre (see [[render]]).
- **Entry direction (M2b.4a):** Explore opens on the sunlit side. `exploreEntryAzimuth` returns the Tour's lit azimuth (toward the Sun plus 35 degrees, so the terminator shows) for every body but the Sun, which keeps the current azimuth. It is set in the same view change as the distance and tilt. Before M2b.4a the camera kept the direction it entered from, which opened Mercury on its night side.
- **Turn to a feature (M2b.4a):** selecting a feature (a pin, a name, the list or `feature=`) turns the orbit to face it, distance unchanged. `featureView(direction)` gives the target angles (elevation capped at `FEATURE_MAX_ELEVATION_RAD` 70 degrees, so a polar feature is not seen from straight above); `turnStep` eases over `FEATURE_TURN_SECONDS` 0.8 s with a smoothstep and takes the short way round in azimuth; `advanceTurn(turn, now, hasInput, reducedMotion)` is the pure per-frame reducer: any rotate or zoom input cancels the turn and leaves the view to the user, and reduced motion cuts to the target. `CameraSystem` starts a turn when `featureSeq` changes on Surface and the body's details are ready (`featureEntry` gives the position); an interior tab clears the turn. The turn ignores the Sun, so a selected feature can face the camera on the night side. Built in [[2026-11-15-m2b4a-feature-pins]] (Task 7).
- **On leave:** once the scene session has ended (the body is closed), the saved states are restored and the camera flies back. The orbit and follow controllers gained `restore(state)`. An end-to-end test checks the scene matches the frame before Explore, even when Esc is pressed mid-opening: the mean pixel difference must stay within the idle noise plus 0.05 (measured 0.006 to 0.007 against noise 0.002 to 0.003).
- **Fields framing (M2b.4b, final review fix wave):** all pure functions in `explore.ts`, with tests.
  - **What is fitted:** `fieldsFrame(details)` gives `{ frame, full }`. `full` is the larger of the outermost drawn field line and the magnetopause nose, times `FIELDS_FRAME_MARGIN` 1.15. `frame` is the same, capped at `FIELDS_FRAME_CAP_RADII` 12 R before the margin. Earth: 11.5 R both. Jupiter: frame 13.8 R (shells to L = 12, globe clearly visible), full about 113 R (the 98 R nose). Saturn, Uranus, Mercury, Neptune: 3.45 R. Both are 1 when nothing is drawn (no dipole, or no drawable axis, as `FieldsModel`). `useExploreTransition` eases `frame` in with the progress (`halfHeightRadii`).
  - **Both axes:** `fieldsFitScale(frame, fov, aspect, insetFrac)`: distance in radii = frame / (tan(fov/2) × min(aspect, 1 − insetFrac)), divided by the entry framing, never below 1. Landscape fits the height; a portrait phone fits the width; with the phone sheet, the free area above it (its width or its height, whichever is smaller). The interior views keep `exploreFitScale`.
  - **Zoom:** `fieldsZoomFit(fit, orbitRadii, entryRadii)` = 1 + (fit − 1) × clamp((orbit − 1.2) / (entry − 1.2), 0, 1); the camera distance is the orbit distance times it. So the full fit holds from the entry distance out, and falls to 1 at the 1.2 R floor: the zoom-in reaches near the surface (and the aurora). On Fields the outer limit is `fieldsMaxOrbitRadii` = 9 R × max(1, full / frame), so the zoom-out shows Jupiter's whole magnetosphere. When the limit drops (leaving Fields zoomed far out), the camera flies in rather than jumping.
  - **Sun to the side:** each time the store's view becomes Fields (tab, key 4 or `view=fields`), once the details are known, a body with a drawn field turns to `fieldsAzimuth(bodyKm, sunKm, az)`: the Sun's azimuth ± 90 degrees, the side nearer the current view, elevation unchanged. It uses the feature turn (`turnStep`, `advanceTurn`, 0.8 s); input cancels it; reduced motion cuts to the end. `featureTurnPlan` now cancels only on Exploded and Half-section, so the turn runs on Fields.
  - **Phone sheet:** while the Fields card is a bottom sheet, `FieldsCard` writes its height as a share of the screen into `insetBottom` (exploreStore). The camera eases toward it (`approachInset`, about 0.4 s; reduced motion cuts) and scales it by the Fields progress. `fieldsInsetOffset` moves the camera and its look-at toward screen-down by inset × tan(fov/2) × distance, so the body sits in the middle of the free area above the sheet; the same inset goes into `fieldsFitScale`.

## Chapter drift (M2b.5)
Built in [[2026-11-26-m2b5-chapters]] (Task 7). `chapterDriftRad(deltaS, { playing, turning, input, reducedMotion })` in `src/camera/explore.ts` is 0 unless the chapters play, no turn is running, there is no user input and motion is not reduced. Otherwise it is `CHAPTER_DRIFT_RAD_PER_S` (1.5 degrees a second) times the frame time, clamped to 0.1 s. `CameraSystem` adds it to the orbit azimuth right after `advanceTurn`, so the body turns slowly under the caption. A beat's own turns (a feature, the Fields side-on turn) win while they run. The visible chapter bar reports its height to the camera. The camera eases that inset independently of the phone Fields sheet and uses the larger occupied height when fitting and centering the body. A hidden bar releases its space. Reduced motion applies the fit immediately. See [[2026-11-28-session-h2-carry-over]] for the desktop and phone comparison.

## Exhibit staging

Lab and the interior views fit the model and stand in the space above the chapter bar. Studio opens 35° around the body and 18° above the captured floor plane. The camera then turns 6° per second. Pointer input pauses the turn. Reduced motion cuts to the pose and holds it. On narrow screens the framing checks the enclosing glass or the outer ring against the horizontal field of view. The underlying orbit distance preserves the reader’s zoom when leaving Studio. [[2026-11-28-m2c3-exhibit-staging]]

## M3.3 Top-down Fit

`topSystemFit` keeps the target at the centre of the free rectangle after label margins. It uses the existing radius rule for the planets and sampled satellite paths. For a Sun-centred table, `solarOrbitAt` gives Fit and the line renderer the same ellipse at the selected date. Fit solves the horizontal and vertical perspective constraints at each line vertex and takes the largest required distance. The calculation runs when fitting, with the original 12% margin. Explicit link distances still override Fit. Missing and expired paths contribute nothing. See [[2026-12-15-m3-3-dwarf-planets]].

## Filtering and Fit

A moon-only result around one planet uses that planet’s position as the Top-down origin even if the planet is hidden. Fit includes offsets of visible bodies around hidden centres. Fly uses visible obstacles. A tour without the Sun can visit the matching bodies with available positions. [[2026-12-16-m4-2-filters]]

The Orbit and Follow pivot is separate from the selection. Each frame checks that the pivot is in the visible catalogue. A hidden pivot moves to the selected body, or to the Sun at 2.2 × 10⁹ km, and Follow changes to Orbit. The Sun is always allowed. A camera override that asks for Orbit is not followed by `orbit.enter`, which would bring back the last view's body. Dev builds expose `window.__svCamera()` for tests. [[2026-12-16-m4-2-regression#Review fixes]]

A pivot in `frame.bodyUnknown` is handled the same way, but a moon falls back to its planet. Top-down and From-body follow the same rule. [[2026-12-18-m4-2-exploded-margin#Review of the older sections]]

## Picked objects (M5.2)

Orbit and Follow can centre on a population object. Its pivot id is `object:<number>`, which no body uses. `makeContext` works out its position from the orbit data, and returns none while its group is off or the date is outside the window, so the view falls back to the Sun as it does for a missing body. A view opens 2.4 times the object's distance from the Sun away and comes no closer than a thousandth of it, because the dots are placed in 32-bit numbers. In Top-down a picked dot leaves the view alone until a filter or Fit asks for a new one. [[2026-12-20-m5-2-comets-and-picking]]

## Spacecraft (M6)

Orbit and Follow open at 2.4 times the spacecraft's distance from its planet, or from the Sun between planets. While a path is loading the camera stays where it is and turns once the path arrives. Top-down centres on the planet or the Sun. Fly, the tour and Top-down's fit leave spacecraft out.

**Close-ups (M6.2).** `closeUp.ts` finds the distance at which the spacecraft fills the part of the screen that no panel covers. It then moves the camera and its aim sideways together, so that the spacecraft stands in the middle of that part and still turns about its own centre. The panels are read four times a second, not every frame. The camera stops one metre outside the model, which is also the nearest it can draw.
