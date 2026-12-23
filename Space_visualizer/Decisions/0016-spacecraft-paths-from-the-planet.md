---
title: 0016 Spacecraft paths are measured from the planet during a flyby
tags: [decision]
---

# 0016 Spacecraft paths are measured from the planet during a flyby

Back to [[Home]] · Spec: [[2026-12-22-m6-spacecraft-design]] · Plan: [[2026-12-22-m6-1-spacecraft-paths]] · Date: 2026-12-22 · Status: accepted (the user approved the spec: "Go ahead")

## Context

The app places planets with JPL's approximate elements. Jupiter can be 1.1 million km from its true place and Saturn 4.4 million km. Voyager 1 passed 349,000 km from Jupiter's centre. A path measured only from the Sun would miss the planet on screen.

## Options

1. **One path from the Sun.** Simple, and every flyby misses.
2. **Better planet positions.** Large tables for eight planets, for the sake of seven spacecraft.
3. **Paths from the Sun between planets, and from the planet near it.** The two overlap, and the position moves smoothly from one to the other.

## Decision

**Option 3.** Each mission is a catalogue body with its own orbit type, `trajectory`. Its path has one part per centre. Near a planet the part measured from that planet counts fully, and it is added to the planet where the app draws it. JPL Horizons supplies every point.

## Consequences

- The distance and side of a flyby are right on screen. The app states that the spacecraft is off by up to the planet's own error on the way in and out.
- The line has two forms. Near a planet it shows the path round that planet. From farther away it shows the journey round the Sun.
- Times and positions are stored in 64 bits. In 32 bits Voyager 1 would be about 2,000 km off by 2051.
- A path loads only when its spacecraft is first shown. Its arrival replaces the catalogue, so code must not treat a new catalogue as a new set of bodies.
- A spacecraft is not a round body. Explore, Chapters, From-body, the tour, Fly's collision check, Top-down's fit and the body filters all leave it out.
- JPL's own paths contain small steps where two solutions meet. The app keeps them.
