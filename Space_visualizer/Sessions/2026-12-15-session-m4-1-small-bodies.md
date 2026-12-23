---
title: M4.1 Curated small bodies
date: 2026-12-15
tags: [session, m4]
---

# M4.1 Curated small bodies

The user approved continuing after [[2026-12-15-session-m3-3-dwarf-planets#Handoff to Step 10]]. Work is local on `m4-1-small-bodies` from `2096bb9`. [[2026-12-15-m4-small-bodies-design|Design]] · [[2026-12-15-m4-1-small-bodies|Plan and decisions]]

## What changed

The user asked to continue from the documented handoff. Completed the M4 design and implemented the curated set with two new entries per group. Eros and Itokawa are near-Earth asteroids. Pallas and Psyche join Vesta in the main belt. Halley and 67P form the comet group. There are 34 bodies and 323 sources. All six additions have illustrative colours and spherical shapes in Realistic and Exhibit.

Search for `433`, `25143`, `2`, `16`, `1P` or `67P`. Open **Layers → Small bodies** to filter the scene and search. Open **Facts & sources** to compare the element epoch with the observation dates. Example link after the app address — `?target=67p&small=comet&dist=14&pause=1`.

## Findings

The [[JPL Small-Body Database#M4.1 elements and sizes|six JPL records]] and [[JPL Horizons#M4.1 geometric vectors|matching vectors]] cover different aspects of the orbit. The corrected tables run from 1 January 1980 to the start of 10 May 2062 TDB. Across 135,360 validation samples the largest difference was 4.10076 km on Halley. [[0014-small-body-orbit-corrections#Measurements|Measurements and limitations]]

The first build uncovered assumptions about the old catalogue size and numerical text in comet names. Searching for 2 needed priority over longer designations. The first visual pass also revealed a narrow selector and an unsupported radius label. The revised views below passed the focused rerun. [[2026-12-15-m4-1-small-bodies#Execution record|Decisions and test record]]

## Reviewed views

**Eros** with the near-Earth group and Layers open.

![[16-eros.png|850]]

**Main belt** with the Sun selected in Top-down. The planets and Ceres remain for context.

![[16b-main-belt.png|850]]

**Halley** with the cited diameter and orbital facts.

![[16c-halley.png|850]]

**67P in Exhibit** with the nucleus diameter and illustrative model note.

![[16d-67p-exhibit.png|850]]

**Phone layouts** at 390 × 844. The full comet name wraps. The scene label stays short.

![[16e-phone-67p.png|360]] ![[16f-phone-itokawa.png|360]]

**Phone Controls** with the full near-Earth filter selected.

![[16g-phone-filters.png|360]]

## Completion

All ten steps of [[2026-11-27-next-ten-steps]] are complete locally. Typecheck, production build, 2,375 unit tests and 162 real GPU checks passed. The full browser run passed 293 of 294. After fixing the old model count, all 16 affected and new cases passed, covering all 295 browser cases across both runs. The reviewed images are in `Assets/m4-1/`.

Auto ended at Medium in all 21 views. The 34-body catalogue added 197.6 ms to median first frame against the ten-body baseline. Four existing Medium views still exceed the 14 ms goal. [[2026-12-15-m4-1-small-bodies#GPU medians on December 15|Full measurements]] · [[2026-10-05-m2a1-carry-over#From M4.1|Remaining items]]

## Handoff to M4.2

The next implementation section is M4.2, beyond the ten-step programme. Start from `m4-1-small-bodies` and write the task plan against the [[2026-12-15-m4-small-bodies-design#Verification and later scope|M4 design]]. Begin with property ranges and explicit handling of missing values. Keep a missing diameter or period distinct from zero. Test the interaction with groups, search, Fit and selection before adding saved presets. Preserve current links. Verify any additional imagery separately. Open orbits need their own model. M5 covers bulk populations.

No push, PR or merge was performed. The existing Obsidian appearance and graph preferences remain outside the work.
