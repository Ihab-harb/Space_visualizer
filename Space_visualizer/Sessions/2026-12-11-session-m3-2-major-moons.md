---
title: M3.2 major moons, completion and handoff
date: 2026-12-11
updated: 2026-12-14
tags: [session, m3]
---

# M3.2 major moons, completion and handoff

[[Home]] · [[2026-12-11-session-m3-2|Implementation history]] · [[2026-12-11-m3-2-major-moons|Plan and results]] · [[2026-11-27-next-ten-steps|Programme]]

## December 14, 2026

All 14 tasks are complete locally on `m3-2-major-moons`. The catalogue now contains 21 bodies, 21 details files, 21 Exhibit models and 284 cited sources. Ten additional moons have official surface maps. Deimos uses an illustrative colour. The archived Mimas map and its checks are in [[USGS moon and dwarf planet mosaics]].

- **Browser coverage.** All 254 distinct cases passed across the interrupted run and its 53-case continuation. The corrected readiness check and the seven [[2026-12-11-session-m3-2#Reviewed views|reviewed views]] are in `ec296fb`.
- **Hardware.** The Intel UHD run passed 162 checks in 56.7 minutes. All 21 Auto views settled at Medium. See the [[2026-12-11-m3-2-major-moons#GPU medians on December 14|GPU table]].
- **Final change.** The graphics compiler warned about ring output initialization. Explicit initialization removed the warning. Four ring screenshots, 80 focused unit tests and five hardware and startup checks passed after that change. The final Earth timing was 12.76 ms against a 14 ms limit.
- **Data and build.** The full suite passed 2,239 unit tests. The production build and typecheck passed. The offline rebuild changed only generation timestamps, which were restored. The [[Sources register]] lists all 284 references with no unused entries.

## Next

Step 9 is M3.3 dwarf planets. Start from [[2026-11-28-m3-moons-and-dwarf-planets-design]] and [[0013-moon-and-dwarf-planet-positions]]. Check the existing tables before adding catalogue bodies. Include a Top-down framing check for the Kuiper belt. The planned branch is `m3-3-dwarf-planets`. No branch was pushed or merged.

The [[2026-10-05-m2a1-carry-over|carry-over record]] retains the older imagery audit, the source question about Jupiter’s tilt direction and the minor review findings. The exact measured visibility of the Uranus rings depends on viewing distance and background. They are faint against the star field.
