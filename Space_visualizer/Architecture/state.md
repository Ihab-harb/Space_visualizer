---
title: state
tags: [architecture]
---

# state (`src/state`)

Back to [[Home]] · [[Overview]]

| Module | Holds |
|---|---|
| `timeStore` | `jdTdb`, play/pause, speed step (real time up to 1 year/s), direction. `advance(dt)` applies at most `MAX_FRAME_DT_S` (0.1 s) of real time per frame; JD is clamped to [0, year 10 000] and playback stops at the clamp. |
| `selectionStore` | Selected and hovered body ids, and the picked population object (`objectId`). |
| `viewStore` | Active view (orbit/follow), co-rotation, scale mode (readable/true), numbered focus requests, `venusRadar` (the Venus radar view, URL `radar=1`). |
| `uiStore` | Drawer open, phone Controls open (mutually exclusive), the source the drawer should scroll to. |
| `tourStore` | Tour `active` and a restart counter `seq`. |
| `sceneStatsStore` | Bodies in view, updated at about 2 Hz for the header. |
| `catalogStore` | Load status, the `Catalog`, and a readable error message. |
| `detailsStore` | One entry per body id, loaded on demand (M2b.1): `loading`, `ready` (a validated `BodyDetails`), `missing` (HTTP 404) or `error` (any other failure, with a message). `useBodyDetails(id)` starts the fetch the first time a body is selected; details files are never requested at startup. `retry(id)` refetches after `missing` or `error`. A response is parsed with `BodyDetailsSchema` and must describe the requested body. |
| `loadCatalog` | Fetches `data/regions.json`, `data/sources.json` and each region's bodies file; validates them with the [[core]] schemas and checks that every `sourceId` resolves. |

## Explore (M2b.3)
- **`exploreStore`:** `active`, `bodyId`, `view` (`whole`, `exploded` or `section`), `progress` (0 whole to 1 fully open; written by the scene while active), `chartOpen`, `selectedLayerId`, `sectionSeq` (bumped each time Half-section is chosen, so the scene turns the cut to face the camera again) and `saved` (play state and speed from before Explore). `enter(bodyId)` stops the tour, saves the time state (re-entering keeps the first save), pauses time and resets to Whole. `leave()` restores time only if Explore was active, then resets everything. The store subscribes to `selectionStore`: selecting another body, or none, leaves Explore.
- **`useExploreSession`:** `{ bodyId }`, written only by the scene driver. It is set from the first frame after `enter` until the body has closed after `leave` (exactly while `frame.explore` is set). `useExploreOwnsScreen()` is `active || session open`. `AppChrome` hides the normal interface while it is true, so the interface returns only after the body has closed.
- **URL parameters (`urlParams.ts`):** `explore=1` enters Explore on the `target` body (ignored without a valid target) and `view=whole|exploded|section` sets the view. `dist` is ignored in Explore: the body is framed at 3.4 radii.

## Feature pins (M2b.4a)
Built in [[2026-11-15-m2b4a-feature-pins]] (Task 6).
- **Tabs:** `ExploreTab` is `surface` or `interior`; `tabOf(view)` maps `whole` to Surface and the two interior views to Interior. `setTab('surface')` sets view `whole`; `setTab('interior')` opens `lastInteriorView` (Exploded first, then whichever interior view was used last). The view names inside the store are unchanged (`whole` is Surface).
- **New fields:** `lastInteriorView`, `selectedFeatureId`, `featureSeq` (bumped by every `selectFeature(id)`, also for the same id, so the camera turns to it again) and `featureListOpen`.
- **Rules:** choosing an interior view remembers it and drops the feature and the list; `setView('whole')` keeps them and clears the layer. `selectFeature(id)` forces Surface and clears the layer; `selectFeature(null)` only clears the id. `toggleFeatureList(true)` from Interior also goes to Surface. `enter` and `leave` reset everything (`featureSeq` is kept). `clearFeatureOnEmptyClick()` clears the feature in Explore only.
- **Esc order (`hotkeys.ts`):** the chart, the layer card, the feature card, the feature list, then Explore.
- **URL:** `view=surface|exploded|section`, with `view=whole` kept as an alias of `surface`; `feature=<id>` (a slug, `^[a-z0-9-]+$`) is applied after `view` through `selectFeature`, so a feature forces Surface. Both need `explore=1` and a valid target.
- **`useRadarShown()` (`viewStore.ts`):** `venusRadar`, or Explore active on Venus on Surface. The Venus materials use it; nothing writes `venusRadar` for Explore.

## Fields (M2b.4b)
Built in [[2026-11-19-m2b4b-fields-and-aurora]] (Tasks 3 and 6).
- **View and tab:** `ExploreView` adds `fields` and `ExploreTab` adds `fields`; `tabOf('fields')` is Fields. `setTab('fields')` and `setView('fields')` drop the selected feature, the feature list and the selected layer, and leave `lastInteriorView` unchanged (Fields is not an interior). `toggleFeatureList(true)` or `selectFeature(id)` from Fields goes to Surface.
- **Card:** `fieldsCardOpen` is true on entry and whenever Fields is chosen; `closeFieldsCard()` shuts it.
- **Phone sheet (final review fix):** `insetBottom` is the share of the screen height the Fields card's bottom sheet covers, written by `FieldsCard` on a phone through `setInsetBottom(frac)` (kept within 0 and 0.8; 0 when the card closes or the screen is wide; reset on enter and leave). The camera reads it (see [[camera]]).
- **Esc order (`hotkeys.ts`):** on Fields, the card, then leave Explore.
- **Keys:** **4** opens Fields (`exploreView4`), in Explore only.
- **URL:** `view=fields` (with `explore=1` and a valid target). The app has no URL writer, so it is parsed only.

## Chapters (M2b.5)
Built in [[2026-11-26-m2b5-chapters]] (Tasks 2 and 6).
- **`chapterStore`:** `bodyId`, `pos` (`{chapterId, beatIndex}`), `playing`, `finished`, `applySeq` and `beatSeq`. Actions: `start` (plays from Overview or a given chapter), `open` (paused on a chapter's first beat), `play`, `pause`, `toggle`, `goTo`, `finish`, `stop`. `applySeq` is bumped when a beat must be applied again (start, play, goTo); `beatSeq` when the position jumped, so the player plans the timer again. `play()` after `finished` restarts from Overview.
- **Ending a session:** a subscription calls `stop()` when Explore ends or moves to another body.
- **Helpers:** `chapterPlayingFor(bodyId)` (read with `getState`, for the camera) and `startChapters(bodyId)` (enters Explore on the body, then starts).
- **`exploreStore`:** adds `missionsOpen`, `highlightedMissionId` and `showMissions(open, id?)`. `enter` resets them. Opening the missions panel closes the chart, and the other way round.
- **Keys (`hotkeys.ts`):** **C** is the `chapters` action. While playing, any other key (not a bare modifier, and not while typing) pauses; Esc only pauses. Space and Enter on a `[data-chapter-control]` are left to the control's own click. When not playing, Esc in Explore closes the missions panel, the chart, the layer card, the feature card, the feature list or the field card, then leaves.
- **URL:** `chapter=<id>` with a valid `target` implies `explore=1` and opens Explore paused on that chapter through `chapterStore.open`, after the other Explore parameters, so the chapter wins over `view`. An unknown id is ignored.

## Body style and Exhibit model loading (M2c.2)

`viewStore.style` starts at `realistic`. The Style controls call `setStyle`, and **S** calls `toggleStyle`. The URL accepts `style=realistic` or `style=exhibit`. It applies the style before target and Explore overrides. Style changes preserve the current body, Explore tab and selected feature. The usual chapter keyboard rule pauses a playing chapter when S is pressed.

`useExhibitModel` requests the model on first use in Exhibit. `exhibitStore` keeps one entry per body across style switches. A valid response becomes `ready` after schema, body identity, array length and palette checks. A missing catalogue reference or HTTP 404 becomes `missing`. Other failures become `error` with the body id. Responses update the cache even if the user switched back to Realistic in the meantime. `BodyMesh` uses the active style to decide what appears. [[2026-11-28-m2c2-exhibit-style]]

## Studio view and stage selection

`stageOf` derives the showroom from the current style and active Explore view. The Studio view uses closed-body geometry. A Studio link with Realistic selected opens Surface, as does switching from Studio to Realistic. The chapter player maps each beat to a view for the current style and preserves the deadline on S. [[2026-11-28-m2c3-exhibit-staging]]

### Ephemeris loading

`loadCatalog` loads the files referenced by table and satellite orbits in parallel. A malformed table or mismatched body, centre, kind or source reports the file involved. Each frame reuses the system state map. A body whose position cannot be resolved is included in `bodyUnknown`. [[2026-12-10-session-m3-0-foundations]]

### Major moons

The 21-body catalogue loads all referenced orbit tables at startup. Five cold production loads per arm measured an extra 75.4 ms at the median in Task 12. The one-second threshold for deferring tables was met with room to spare. Texture requests are separate and depend on the projected radius, selection and Explore state. See [[scene]].

A moon can remain selected beyond its table range. `bodyUnknown` suppresses its position, label and orbit. The header and drawer explain the range. A new valid date restores the position without another catalogue fetch.

## Small-body visibility

`useLayers.smallFilter` reads `small=all|near-earth|main-belt|comet|none`. The default and invalid values show all. `applyUrlOverrides` ignores a filtered target before entering Explore. A change through Controls updates the URL, clears any hidden selection, closes its drawer and requests Fit in Top-down. Orbit and label switches still apply independently. `FrameDriver` retains the complete system during filtering. [[2026-12-15-m4-1-small-bodies]]

## Catalogue filters and presets

`catalogFilters.ts` subscribes to simulation time with a selector that retains the previous catalogue if the same bodies still match. Static filters skip the ephemeris calculation. Hidden selections and hovers clear. The app exits Follow and From-body when the target drops out. An edited filter refits Top-down. When time changes the visible set, `CameraSystem` refits only if the reader has not zoomed or panned since the last fit.

The query uses `cat`, `parent`, `radius`, `distance`, `period`, `year` and `unknown` alongside `small`. Each range takes two comma-separated endpoints with either end optional. Malformed fields are ignored individually. `filterPresets.ts` validates each local record under `space-visualizer.filter-presets.v1`. A loaded preset writes the settings into the URL and leaves out the name. `savePreset` and `removePreset` read storage again and change one entry, so presets from another tab and records that fail validation are kept. [[2026-12-16-m4-2-filters#Execution record]]

## Bodies without a position

`hasPosition` (`core/ephemeris/state.ts`) says whether any model places a body at a date, without evaluating tables. `exploreStore.enter` returns false for a body that has none. The bottom bar lists missing bodies separately from `validityStatus`, which covers only bodies that are drawn. [[2026-12-18-m4-2-exploded-margin]]

## Populations (M5)

`populationStore.ts` holds the switched-on groups and loads `index.json` and `orbits.bin` on the first switch. A failure leaves the choice in place. Retry, another switch or a preset tries again. `pop=` in a link and `populations` in a preset set the groups. Presets from before M5 leave them unchanged.

`selectionStore.objectId` is the picked object, by its number in the list. Selecting a body clears it and the other way round. It also leaves with its group. `loadNames` fetches `names.txt` when a name is first needed. `showObject` switches a group on and turns the camera to an object. `openLinkedObject` handles `obj=` and keeps a failed link for the bottom bar's Retry.

## Spacecraft (M6)

`spacecraftStore.ts` holds which spacecraft are shown and how each path file is doing. `loadCatalog` adds the seven from `spacecraft/index.json`, and the app still opens without that file. A path that arrives replaces the catalogue through `withBody`. Selecting a spacecraft in any way also shows it. `showMoment` pauses the clock, sets the date and turns the camera. `craft=` in a link and `spacecraft` in a preset set the switches. Presets from before M6 leave them unchanged. Body filters never hide a spacecraft.

**Close-ups (M6.2).** The store also holds how each model file is doing and which spacecraft is in close-up (`closeUpId`). `showCloseUp` waits for the path, then sends the camera there. A model that is left before it arrives has no status, so the card says nothing about it.
