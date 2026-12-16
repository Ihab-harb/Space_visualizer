---
title: M4.2 Small-body products
date: 2026-12-16
tags: [session, m4]
---

# December 16 · M4.2 small-body products

Following [[2026-12-16-session-m4-2-filters#Handoff]] on `m4-2-small-body-products`. [[2026-12-16-m4-2-small-body-products|Plan and evidence]]

Reviewed NAIF triangular plates for Eros and Itokawa separately from the evidence for projected albedo maps. Their existing scene models and orbits are unchanged.

## Result

Open **Facts & sources → View 3D shape** on Eros or Itokawa. Each model loads only on request. Drag, pinch, use the wheel or focus the model and use arrow keys. The model has separate source and frame information. The main scene remains illustrative. [[NAIF asteroid shapes|Shape and albedo review]]

Search **Ryugu** or **162173**. Added the third near-Earth example after matching the JPL records and testing the orbit fit. The 35-body catalogue has 326 cited sources. Bennu still failed the identity check. [[2026-12-16-m4-2-small-body-products#Ryugu|Fit and publication]] · [[2026-12-16-m4-2-small-body-products#Verification|Verification]]

## Reviewed views

| Eros on desktop | Itokawa on a phone |
|---|---|
| ![[shape-eros.png\|540]] | ![[shape-itokawa.png\|210]] |
| ![[shape-eros-side.png\|540]] | ![[shape-itokawa-side.png\|210]] |
| ![[shape-eros-end.png\|540]] | ![[shape-itokawa-end.png\|210]] |

![[16h-ryugu.png|840]]
![[16i-phone-ryugu.png|290]]

## Handoff

Next review Ryugu’s Hayabusa2 shape and map products. Apply the same frame, redistribution, coverage and registration tests. For Eros compare the Gaskell 2020 control surface and valid pixels before attempting a map. Keep the simulation spheres until the missing orientation and imagery checks pass. Do not combine Bennu’s mission trajectory with SBDB 118. Keep non-elliptic objects and bulk rendering separate. [[2026-10-05-m2a1-carry-over#From M4.2 products]]

The work is local. No push, merge or pull request. The two existing Obsidian settings changes remain outside these commits.
