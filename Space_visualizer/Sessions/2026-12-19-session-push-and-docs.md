---
title: Push, M5 research and documentation audit
date: 2026-12-19
tags: [session, m5, process]
---

# Push, M5 research and documentation audit

Follows [[2026-12-18-session-m4-2-exploded-margin]].

## Requests

- "go ahead, and lets continue with the next steps": push the branches, then start the next milestone.
- "there was a previous point that was left for later regarding one of the planets' moons, has that been resolved?"
- "also make sure that all the documentation is up to date"

## Push

Sixteen branches went to GitHub, from `h2-carry-over` to `m4-2-exploded-margin`. Each matched its local copy. Before the push the new commits were checked for secrets and large files. The largest file is 2.4 MB. No PR was opened and nothing was merged. Local `main` is one commit ahead of GitHub and was not pushed.

## The moon question

- **Phobos** was left for later on December 8. Its table is 2,438,099 bytes against a limit of 1,500,000. It was published on December 10 with its own allowance and meets its 5 km target (4.667 km). The notes do not record an explicit approval by the user. [[2026-12-08-session-m3-pilot#Open Phobos decision]]
- **Deimos, Europa and Ganymede** had missed their targets. They were refitted with orbital harmonics and now meet them. [[2026-12-10-session-m3-validation]]
- **Earth's Moon outside 1800 to 2051** is still open. [[2026-10-05-m2a1-carry-over#Open for the user: the Moon outside 1800 to 2051]]

## M5 research

M5 is bulk populations: many real asteroids and comets as GPU points, with a target of 100,000 or more ([[2026-10-04-solar-system-visualizer-design]]). There is no design or code yet. Counts from the [JPL SBDB Query API](https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html) on December 19:

| Group | Objects |
|---|---:|
| All asteroids | 1,602,305 |
| Near-Earth asteroids (IEO, ATE, APO, AMO) | 43,469 |
| Mars-crossing | 30,859 |
| Inner belt | 33,535 |
| Main belt | 1,414,835 |
| Outer belt | 52,043 |
| Jupiter trojans | 16,991 |
| Centaurs | 1,173 |
| Trans-Neptunian | 9,219 |
| Comets | 4,098 |
| All asteroids with H of 15 or brighter | 86,622 |

- **Accuracy.** A single ellipse per object drifts away from its epoch. The M4 bodies needed fitted corrections ([[0014-small-body-orbit-corrections]]), which is not practical for 100,000. The design needs an honest date range or an approximate label.
- **Cost.** Medium has about 0.8 ms to spare in the heaviest 14 ms views.
- **Also due:** the M2 spec asks for another look at WebGPU at M5.

## Documentation audit

The README, the setup guide, `CLAUDE.md` and the vault were checked against the code. Corrected:

- The Auto quality threshold (20 ms, not 18), the length of the browser and hardware runs, and the number of timer-off checks.
- The notes about dates without a known position, in the README, the setup guide and the architecture notes.
- Test, body, source and view counts in the Handbook, and the folder descriptions and orbit models in [[Structure]].
- The open decisions in the [[Decision register]], the push status, and four session notes missing from [[Home]].
- Six image links that named a folder without its full path.

A script then checked every wiki link and heading link in the vault. The only unresolved one is the sample link in `Welcome.md`, which stays.

Older dated entries were left as they were, because they record what was true then.

## Go ahead

The user: "push the documentation and dive in everything is good to go". Read as a yes to the recommendations on the Moon and Phobos, and as permission to make the M5 choices without further questions.

- **Documentation** pushed (`8e08dc1`).
- **The Moon** is hidden outside 1800 to 2051, on branch `moon-date-range`. The app cites 328 sources. [[0008-moon-chebyshev-table#Amended 2026-12-19: no fallback]]
- **Phobos** keeps its table.
- **M5** starts on its own branch. [[2026-12-19-m5-populations-design]]

## M5.1 built

Claude made the design choices and recorded them in [[2026-12-19-m5-populations-design#8. My calls]]. The main ones: show the structure as a whole, let accuracy decide the count, twenty years of dates, off by default, comets later. Results, measurements and the review are in [[2026-12-19-m5-1-populations#Execution record]].

## Reviewed views

![[Assets/m5-1/18-populations-top.png|420]] ![[Assets/m5-1/18c-populations-kuiper.png|420]]

![[Assets/m5-1/18b-populations-overview.png|420]] ![[Assets/m5-1/18d-phone-populations.png|200]]

## Open for the user

1. **Merging** PRs #9 to #12, and PRs for the later branches.
2. **The M5 calls** in the spec, for the user to check.

## Handoff

M5.1 is complete on `m5-1-populations`. Next is M5.2: comets at one shared epoch from Horizons, then names, search and picking for single dots. Repeat the complete hardware suite before a release. `moon-date-range` and `m5-1-populations` are local.
