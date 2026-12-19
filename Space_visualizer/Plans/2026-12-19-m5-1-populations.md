---
title: M5.1 Bulk populations
date: 2026-12-19
tags: [plan, m5]
---

# M5.1 Bulk populations

Spec: [[2026-12-19-m5-populations-design]]. Branch `m5-1-populations`, from `moon-date-range`.

**Review focus:** units and angle conventions, the date window, duplicate catalogue bodies, high eccentricity in 32-bit arithmetic, cost when switched off, and statements on screen that match the data.

- [ ] **1. Data.** `src/core/populations/` (schema, orbit maths), `pipeline/sources/sbdbQuery.ts`, `pipeline/build/populations.ts`, `pipeline/scripts/fetchPopulations.ts`. Tests on recorded rows. Publish the files and the Horizons check.
- [ ] **2. State.** `src/state/populationStore.ts`: shown groups, loading on first use, retry. Links and presets.
- [ ] **3. Scene.** `src/scene/populations/`: material and `PopulationPoints`.
- [ ] **4. Interface.** Switches, note, sources and the date message.
- [ ] **5. Checks.** Browser tests, screenshots, hardware measurements at High, Medium and Low.
- [ ] **6. Close.** README, setup guide, vault, source register, review.

## Execution record
