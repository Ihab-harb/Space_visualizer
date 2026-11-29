---
title: 0012 Exhibit staging as a single-body showroom in Explore
tags: [decision]
---

# 0012 Exhibit staging as a single-body showroom in Explore

Back to [[Home]] · Spec: [[2026-11-28-m2c-exhibit-design]] §6, §7 · Plans: [[2026-11-28-m2c2-exhibit-style]], [[2026-11-28-m2c3-exhibit-staging]] · Date: 2026-11-28 · Status: proposed (builder's judgement; for the user to read)

## Context
M2 spec §9 asks for "Lab and studio staging: an exhibit stand with dials, soft studio lighting with shadow maps (local scene scale makes them viable), strong depth of field, glass shells (refraction and Fresnel)", with three views: Lab, Exploded and Studio. The app's core promise is a time-accurate solar system. Shadow maps cannot span solar-system distances (M2 spec §5). On the dev machine (Intel UHD), Medium has about 14 ms of GPU time with the Sun off screen, and the depth of field alone costs about 12 ms at Medium (H1 spec §12).

## Options
1. **A. Stage the whole scene.** Every planet gets a stand and studio light in the normal view. Positions stay, but light no longer comes from the Sun, and shadow maps would have to cover the whole system.
2. **B. A separate Exhibit page or scene.** Clean staging, but it duplicates Explore (pins, interior, Fields, chapters) and breaks the old links.
3. **C. Two layers (chosen).** The **Exhibit style** applies to the normal, time-accurate scene: same positions, orientations, sunlight and eclipses; only the bodies' look changes. **Exhibit staging** happens inside Explore: one body becomes a showroom piece (Lab, Exploded, Studio), lit by studio lights, with the sky and the other bodies hidden.

## Decision
**Option C.**
- Outside Explore, Exhibit keeps every position and the Sun as the light. Inside Explore, the explored body keeps its true orientation for the date (pins stay on their places), but the light is studio light, and the plaque says so ("Lit by studio lights, not the Sun").
- Lab is Explore's Surface view in Exhibit (stand, dials, glass globe). Exploded and Half-section reuse the M2b.3 cutaways on the stand. Studio is a new Explore view, Exhibit only (`view=studio`, key 5): no stand, a floor that catches the shadow, a slow turn.
- Shadow maps exist only in staging. One directional key light casts them, with an orthographic frustum fitted to a few body radii.
- **Medium on the dev machine:** shadow map 1024, a glass globe with Fresnel only (no refraction pass), no depth of field. Strong depth of field and refraction are High only. If the Lab at Medium misses the budget (GPU at most 14 ms, Auto settles at Medium), Medium steps down a fixed ladder: shadow map 512; then a soft blob shadow instead of the shadow map; then no glass globe. The first step that holds is kept and recorded.

## Consequences
- The time-accurate scene and its cited values are untouched by staging.
- Studio lighting in Explore means the night side and the terminator are not shown there; Realistic Explore still shows them.
- Strong depth of field, the defining sael.net look, is seen at High only on a weak GPU.
- Cost if wrong: a user who wants a staged overview of all planets (option A) would need a new view.
