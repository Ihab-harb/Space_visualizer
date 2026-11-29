---
title: The push, the plans written ahead, and the pause
date: 2026-11-28
tags: [session, program, plans]
---

# The push, the plans written ahead, and the pause

Back to [[Home]] · Before: [[2026-11-27-session-h1-performance]] · Program plan: [[2026-11-27-next-ten-steps]]

Dates: 2026-11-28 to 2026-11-29.

## Requests
1. "push the code" (2026-11-28).
2. The next steps "should have a plan of implementation ready". Then: "draft only the 5 first not the 10".
3. "do not implement the plans once the plans are finished add them to the vault and update with what youve reached so far implementation wise and stop implementation" (2026-11-29).

## The push and the PRs
Three branches were pushed, each with a stacked PR:
- **PR #10:** `m2b4b-fields` into `m2b4a-pins` (M2b.4b fields and aurora).
- **PR #11:** `m2b5-chapters` into `m2b4b-fields` (M2b.5 chapters).
- **PR #12:** `h1-performance` into `m2b5-chapters` (H1 performance).

PR #9 (M2b.4a into `main`) is still open. Nothing is merged. `h2-carry-over` is not pushed.

## Plans written ahead
A drafter wrote each spec and plan. A separate checker then read each plan and found gaps. The drafter revised the plan after the check. This is Ruling P7 in the program plan.

- **Steps 3 to 5, M2c Exhibit** (commit fa08b75):
  - Spec: [[2026-11-28-m2c-exhibit-design]].
  - Plans: [[2026-11-28-m2c1-stylized-data]] (9 tasks), [[2026-11-28-m2c2-exhibit-style]] (10), [[2026-11-28-m2c3-exhibit-staging]] (10).
  - ADRs: [[0011-exhibit-stylized-models]] and [[0012-exhibit-staging-showroom]].
  - Source note: [[USGS Venus Magellan Global Topography]].
  - The check found blocking problems, should-fix items and minors; all blocking and should-fix items are fixed. The plans list what is left under "Notes from the plan check".
- **Step 6, M3.0 Foundations** (commit 030cadb). This replaces "M3 design".
  - Spec: [[2026-11-28-m3-moons-and-dwarf-planets-design]] (the full M3 design, split M3.0 to M3.3).
  - Plan: [[2026-11-28-m3-0-foundations]] (10 tasks, branch `m3-0-foundations`).
  - ADR [[0013-moon-and-dwarf-planet-positions]]: the moons use fitted precessing ellipses, measured against Horizons with a fixed target per body and a fallback ladder. The Sun-orbiting bodies use Chebyshev tables.
  - Source note: [[USGS moon and dwarf planet mosaics]].
  - The check found three blocking problems (sample steps too coarse, the fetch end not whole, caching); all are fixed.
- **Steps 7 to 10 have no plan yet**, only their outlines. M3.1 to M3.3 are designed in the M3 spec, §12.

Each plan has a Refresh check to run when its step starts, because earlier steps change the code.

## H2 carry-over progress
Step 2 is paused after Task 2 of 13, on the local branch `h2-carry-over`. Details are in the Execution record of [[2026-11-28-h2-carry-over]].
- Task 1, the fetch layer (9534dc9): review clean. A cached file is used only when it came from the same URL.
- Task 2, parser and build checks (0096dfd): built, **not reviewed**. 1,602 tests pass; typecheck is clean.
- The plan was checked and revised in 8eb363d. The triage: 69 fix now, 48 done, 29 to M2c, 49 to M3 and 106 dropped.

## Usage-limit stops and resumes
The work stopped at the usage limit more than once. Each time it resumed from the ledger and the vault when the limit reset. The drafters wrote vault files only. They made no commits and ran no Playwright, so they did not collide with H2's tasks.

## The stop
On 2026-11-29 the user stopped implementation (request 3). Nothing is built past H2 Task 2. This is Ruling P8.

**Resume point if the user restarts:** review H2 Task 2 (base 9534dc9, head 0096dfd), then start Task 3.

## Open for the user
Read the drafters' calls and decide. Each new spec has a "My calls" section: M2c in §12 (15 calls), M3 in §17 (14 calls).
1. **M2c needs one new download:** the 67 MB Magellan Venus topography (M2c.1 Task 8).
2. **The Sun's Exhibit palette** is labelled illustrative (its colour is not cited today).
3. **The Overview chapter in Studio** (M2c spec call 15): it keeps its caption in the Studio view.
4. **M3.0 downloads about 400 MB from Horizons**, once.
5. **The M3 size budget** is 6 to 7.5 MB against 8 MB. Phobos (about 2.3 MB) needs a ruling.
6. **Placeholders:** Deimos, Eris, Makemake and Haumea have no official map, so they get placeholders that say so.
7. Say **"push"** for `h2-carry-over`, and **"merge"** for PRs #9 to #12 (bottom-up, with merge commits).
8. Say when to restart implementation.
