---
title: M4.2 Catalogue filters and presets
date: 2026-12-16
tags: [session, m4]
---

# M4.2 Catalogue filters and presets

The user asked to continue from [[2026-12-15-session-m4-1-small-bodies#Handoff to M4.2]]. The local branch `m4-2-filters` starts from `1eeb3bb`. [[2026-12-16-m4-2-filters|Plan and decisions]]

## Implementation

The user asked to continue from the M4.1 handoff and resumed during link testing. Implemented property filters, category selection, parent selection, per-property unknowns and presets. Open **Filters** on desktop or **Controls → Filters** on a phone. Try **Moons of Jupiter** for a system with its parent hidden. [[2026-12-16-m4-2-filters#Execution record|Decisions and corrections]]

The first tests covered inclusive bounds, matching by date, missing periods and discovery years, invalid URLs, hidden targets and search results. The revised desktop and phone checks cover keyboard dismissal, reset, a date crossing, no matches, local saving, deletion, shared links and storage failure. Typecheck, build and 2,386 unit tests passed. The 302 browser cases passed across the full run and a 44-case rerun after the Tour and Fit corrections. [[2026-12-16-m4-2-filters#Verification|Verification record]]

## Reviewed views

The form shows the number of matches before applying. Excluding comets, limiting radius to 2,000 km and including undated records alongside discoveries from 1800 onwards leaves 15 entries.

![[17-filters.png|850]]

![[17b-phone-filters.png|360]]

The saved preset includes the layer and camera settings. The name stays in local storage.

![[17c-save.png|850]]

![[17d-phone-save.png|360]]

The Jupiter preset keeps the four moons and their paths in view while hiding their parent. The labels still measure distance from Jupiter. Crowded labels yield to one another.

![[17e-jupiter-moons.png|850]]

## Handoff

The M4.2 filter and preset work is complete locally on `m4-2-filters`. The first hardware run passed 159 of 162 cases. The three High-quality cases passed on repeat. Auto finished at Medium in all 21 views. Four Medium views still exceed 14 ms. [[2026-12-16-m4-2-filters#Hardware measurements|Results and limits]]

The next M4 work is a separate review of additional objects and official map products. Start with Eros and Itokawa. Check the product licence, coordinate frame, projection, shape and coverage before deciding whether a texture is suitable. Keep the six illustrative spheres labelled until products pass review. A new object also needs matching JPL elements and Horizons solutions. Bennu’s previous request returned a mission trajectory. [[0014-small-body-orbit-corrections]] · [[2026-10-05-m2a1-carry-over#From M4.2 filters|Open items]]

The local commits include code, tests and vault evidence. No push, merge or pull request. The pre-existing Obsidian appearance and graph changes remain uncommitted.
