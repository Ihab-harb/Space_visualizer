---
title: M4.2 Medium scene rendering
date: 2026-12-16
tags: [session, m4, performance]
---

# M4.2 Medium scene rendering

Continued from [[2026-12-16-session-m4-2-eros-registration#Handoff]] on `m4-2-medium-render`. [[2026-12-16-m4-2-medium-render|Plan and results]]

## Result

All four Realistic views that exceeded the 14 ms Medium GPU median target are now below it on the Intel UHD reference machine. The code skips eclipses that cannot reach the receiver and shares a simplex gradient table across cutaway parts. No changes to the camera, catalogue, presets or effect stack were needed. [[2026-12-16-m4-2-medium-render#Hardware verification|Before and after]] · [[2026-12-16-m4-2-medium-render#Execution record|Diagnosis]]

`3fbfeb9` handles sunlight visibility and `75724c0` caches gradients. The smallest margin was in Exploded at 13.53 ms median, with a 14.51 ms 95th percentile. The earlier measurements used the same five reference views. The 14 ms target applies to the median.

## Reviewed views

Compared the paused reference Surface, Exploded and Section views with their initial captures. With the new shadow bounds and lookup table, the largest absolute channel difference in the central 440 × 614 rectangle at (580, 120) was 2 out of 255 for all three views. These captures include effects and time-varying grain. The subsequent change skips one sample when its weight is zero.

![[medium-render-earth.png|800]]

![[medium-render-exploded.png|800]]

![[medium-render-section.png|800]]

The solar eclipse still casts a dark shadow across Earth. The Moon retains the atmospheric tint during the lunar eclipse.

![[medium-render-solar.png|420]] ![[medium-render-lunar.png|420]]

The phone check shows all four Earth layer controls.

![[medium-render-phone.png|310]]

## Verification

Typecheck, build, 2,399 unit tests, 11 targeted Chromium checks and 10 hardware probes passed. [[2026-12-16-m4-2-medium-render#Verification|Verification record]]

## Handoff

Run the full browser suite and the complete hardware matrix before release. Keep the two Playwright runs separate because they clear the same output folder. Recheck Auto, frame submission gaps, other body views and Exhibit. The focused five-view comparison addressed the four known Medium misses. [[2026-10-05-m2a1-carry-over#From Medium rendering]]

The Eros map is still an approximate, independent layer. Ryugu and Itokawa map questions remain open. No catalogue, orbit or source changes in this section.

Work stays on the local branch. No merge, push or pull request. The existing Obsidian settings edits were left alone.
