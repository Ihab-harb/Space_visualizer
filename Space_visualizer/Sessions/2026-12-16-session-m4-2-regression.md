---
title: M4.2 full regression
date: 2026-12-16
tags: [session, m4, performance]
---

# M4.2 full regression

The request was to continue after [[2026-12-16-session-m4-2-medium-render#Handoff]]. Following [[2026-12-16-m4-2-regression|the verification plan]] locally on `m4-2-regression` from `aa1eb64`. The production build passed and the full browser run began on December 16. Hardware measurements follow the browser suite.


## Progress check and review, December 18

The user asked where the work stands and for a review of the recent code before continuing. The review itself changed no code. The fixes followed the same day.

### State of the regression

- **Browser suite: finished.** 313 cases in 46.8 minutes. 308 passed first time and 5 passed on retry. Four of the five timed out waiting 5 seconds for a canvas. The fifth was a Playwright trace-file error.
- **Readiness edits: not committed at this point.** Four spec files now wait for the scene or the shape viewer before they check the canvas. Their 30-case recheck was cut off after 15 passes, with no failures. Run it again.
- **GPU suite: not started at this point.**
- Typecheck and all 2,406 unit tests passed on December 18.

### Review of M4.2

Scope: `m4-1-small-bodies..a858aa9` plus the uncommitted spec edits. Five bugs, each reproduced in Chromium and since fixed in `71d02fe`. No problems were found in the shadow pruning, the gradient table or the performance report.

1. **Filter while following.** Follow Earth, then filter Earth out. The camera should return to the Sun. It stays at Earth. `CameraSystem` applies the Sun override, then `orbit.enter` replaces it in the same frame. An Orbit preset loaded while following another body fails the same way.
2. **Filter after Deselect.** The Orbit pivot outlives the selection. Open Eros at 57 km, deselect, then show only Jupiter's moons. The view is empty.
3. **Top-down zoom is lost.** With a distance filter, each body that crosses a limit refits the view (`src/state/catalogFilters.ts`).
4. **Hotkeys reach the scene behind the shape dialog.** Clicking the albedo button disables it while the map loads, so focus falls to the page. Key 3 then switched the scene to Top-down with the dialog open.
5. **Presets saved in two tabs overwrite each other.** Saving in one tab writes back the list it read when its dialog opened.

M3.2 tasks 8 to 14, M3.3 and M4.1 were reviewed only in the sessions that built them. They are outside this review.

## Fixes and final checks, December 18

The user asked for the five fixes and the remaining checks, then for the GPU run straight after the browser suite.

- **Filters and the camera.** When a filter hides the body at the centre of the view, the camera moves to the selected body, or to the Sun. An Orbit preset goes to its own body.
- **Top-down.** A result that changes with time reframes the view until the reader zooms or pans. An edited filter always reframes.
- **Open windows.** Page shortcuts are off while Filters or a 3D shape is open.
- **Presets.** Each save or delete reads storage again and changes one entry. Records this version cannot read are kept.
- **Browser suite.** 315 of 319 passed first time, 3 on retry, and 1 failed on a load wait. After a fix to the waits, all 81 layout and search tests passed without retries. [[2026-12-16-m4-2-regression#Browser suite]]
- **GPU suite.** All 162 checks passed. One target was missed: Exploded at Medium took 14.24 ms against 14 ms. The old source measures the same today. [[2026-12-16-m4-2-regression#GPU medians on December 18]]

### Screenshots

The 99 captures were compared with the saved views. Four have no saved view. The differences come from later interface work, with one exception. Saturn's rings in Exhibit Studio are now close to white and their bands are faint. `a71e7cd` (M3.2) corrected the colour decoding of the ring profile and made the rings more opaque at shallow angles. The studio lights were not adjusted for it. The first image is from M2c.3, the second from December 18.

![[Assets/m2c3/12e-studio-saturn.png|420]] ![[studio-saturn-december-18.png|420]]

## Open for the user

1. **Exploded at Medium.** Trim its cost further, or accept a miss of about 0.3 ms on this machine.
2. **Saturn's rings in Studio.** Lower the studio light on the rings so the bands show again, or keep the look.
3. **Review of older sections.** M3.2 tasks 8 to 14, M3.3 and M4.1 have had no separate review.
4. **GitHub.** PRs #9 to #12 are open. The later branches were pushed on December 19.

**Items 1 to 3 are done.** See [[2026-12-18-session-m4-2-exploded-margin]].

## Handoff

The M4.2 checks are finished on `m4-2-regression`. The release check is clean apart from the Exploded GPU target. Take the open items above first. The map questions for Ryugu and Itokawa remain on hold. No push, merge or pull request was made. The Obsidian settings edits were left alone.
