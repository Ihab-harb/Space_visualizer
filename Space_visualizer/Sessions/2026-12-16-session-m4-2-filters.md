---
title: M4.2 Catalogue filters and presets
date: 2026-12-16
tags: [session, m4]
---

# M4.2 Catalogue filters and presets

The user asked to continue from [[2026-12-15-session-m4-1-small-bodies#Handoff to M4.2]]. The local branch `m4-2-filters` starts from `1eeb3bb`. [[2026-12-16-m4-2-filters|Plan and decisions]]

## Implementation

The user asked to continue from the M4.1 handoff and resumed during link testing. Implemented property filters, category selection, parent selection, per-property unknowns and presets. Open **Filters** on desktop or **Controls → Filters** on a phone. Try **Moons of Jupiter** for a system with its parent hidden. [[2026-12-16-m4-2-filters#Execution record|Decisions and corrections]]

The first tests covered inclusive bounds, matching by date, missing periods and discovery years, invalid URLs, hidden targets and search results. The revised desktop and phone checks cover keyboard dismissal, reset, a date crossing, no matches, local saving, deletion, shared links and storage failure. Typecheck, the build and 2,385 unit tests passed. The full browser run is underway.
