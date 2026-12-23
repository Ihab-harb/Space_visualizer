---
title: 0015 Bulk populations on WebGL2, inside an honest date window
tags: [decision]
---

# 0015 Bulk populations on WebGL2, inside an honest date window

Back to [[Home]] · Spec: [[2026-12-19-m5-populations-design]] · Plan: [[2026-12-19-m5-1-populations]] · Date: 2026-12-19 · Status: accepted (the builder's call, the user: "dive in everything is good to go")

## Context

M5 draws around 100,000 real small bodies. The M2 spec asked to look at WebGPU again at this point. The project's first rule is accuracy, and one fixed ellipse per object drifts away from the real orbit.

## Options

1. **Fixed ellipses, shown on every date.** Simple, and wrong by tens of degrees after 50 years.
2. **Fixed ellipses inside a measured date window.**
3. **Fitted corrections per object,** as in [[0014-small-body-orbit-corrections]]. Needs a long Horizons download and a table for each of 100,000 objects.
4. **WebGPU** with positions computed in a compute shader.

## Decision

**Option 2, on the existing WebGL2 renderer.** The dots show for ten years either side of the elements' epoch. The app states the measured error and hides the dots on other dates.

## Why not WebGPU

On the Intel UHD all 99,527 dots add about 1.3 ms to the main pass at Medium. The new Top-down view takes 13.88 ms against a 16 ms limit, and Auto stays at Medium. A second renderer would mean porting every shader for no gain here. Look again if a later milestone needs computation that WebGL2 cannot do.

## Consequences

- The cloud is empty before June 2016 and after June 2036. The bottom bar says so.
- Positions exist only on the GPU. Picking a dot needs the same maths on the CPU, which `populationPositionAu` provides.
- A data refresh moves the window with JPL's epoch.

## Amended 2026-12-20: comets get eleven ellipses

One ellipse is not enough for a comet. Jupiter bends their orbits, and in a trial the worst was more than 100° off after ten years. Three ways were considered: leave comets out, hide those that stray, or store more ellipses. Horizons returns many dates in one request, so **each comet has one ellipse every two years** and the app uses the nearest. Ninety percent of them stay within 0.03° of Horizons. It adds 0.3 MB.

The file holds the perihelion distance instead of the eccentricity. In 32 bits the eccentricity of a nearly parabolic comet is too coarse. The solver now starts from Mikkola's approximation, because the earlier one stopped short of the answer on such orbits. [[2026-12-20-m5-2-comets-and-picking#What went wrong on the way]]
