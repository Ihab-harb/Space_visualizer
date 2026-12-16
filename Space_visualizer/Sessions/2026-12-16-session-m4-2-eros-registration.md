---
title: M4.2 Eros registration
date: 2026-12-16
tags: [session, m4]
---

# M4.2 Eros registration

Following [[2026-12-16-session-m4-2-ryugu-products#Handoff]]. [[2026-12-16-m4-2-eros-registration|Plan and measurements]]

## Result

The request was to continue from the last handoff. On `m4-2-eros-registration`, open **Eros → Facts & sources → View 3D shape → 950 nm albedo**. The default view still shows relief under studio lights. The optional layer shows relative near-infrared reflectance, with cyan for missing samples and ambiguous projection. The orbit scene, Exhibit, rotation fields and orbit tables are unchanged.

Commit `eb0661b` adds the display grid, checked source metadata and reproducible conversion. Commit `cf644b9` adds the viewer control and rendering checks. The catalogue now has 35 bodies and 329 sources. The 2020 publication and 2008 model dates are consistent. Both meshes use EROS_FIXED. The surface comparison supports approximate regional alignment. [[NAIF asteroid shapes#Eros near-infrared layer|Measurements and sources]] · [[2026-12-16-m4-2-eros-registration#Execution record|Decisions and corrections]]

## Reviewed views

The first pass showed speckling at small scales and split the alignment note across lines. The revised shader averages five positions within each screen pixel where all five have data. At a gap it uses the centre alone. A filled dot indicates the active layer and the legend keeps the placement warning together.

![[eros-albedo.png|840]]

![[eros-albedo-phone.png|310]] ![[eros-albedo-phone-top.png|310]]

![[eros-albedo-top.png|840]]

## Verification

All 13 targeted browser cases passed together after `deb9259` made the filter test wait for the first frame. Typecheck, build, 2,394 unit tests, five Python checks and the cold startup check passed. The full browser and hardware suites remain pending. [[2026-12-16-m4-2-eros-registration#Verification|Test record]]

## Handoff

The [[2026-12-16-m4-2-eros-registration#Medium GPU check|Medium GPU rerun]] confirmed that Surface, Exploded, Section and Chapters exceed the 14 ms target. Start with the main scene pass in Surface and Exploded. Measure the cost of the visible meshes and materials separately while keeping the camera fixed. Keep the default visuals and timing targets intact. [[2026-12-16-m4-2-filters#Hardware measurements]] · [[2026-10-05-m2a1-carry-over#From Eros registration]]

Do not extend this result to other Eros bands or dated lighting. The control file identity remains unconfirmed. Ryugu still needs a frame and pixel review. Itokawa still needs a suitable calibrated product. [[2026-12-16-m4-2-eros-registration#Verification]]

Local commits only. No push, merge or pull request. The existing Obsidian appearance and graph settings remain uncommitted.
