---
title: 0013 Positions for the M3 moons and dwarf planets
tags: [decision]
---

# 0013 Positions for the M3 moons and dwarf planets

Back to [[Home]] · Spec: [[2026-11-28-m3-moons-and-dwarf-planets-design]] §5 · Plan: [[2026-11-28-m3-0-foundations]] · Follows [[0008-moon-chebyshev-table]] and [[0004-measured-accuracy]] · Date: 2026-11-28 · Status: proposed (written on the builder's judgement; for the user to read)

## Context
M3 adds eleven moons of the planets, Charon, the Pluto system, Ceres, Vesta, Eris, Makemake and Haumea. Each needs a position from an official source, with its error measured against JPL Horizons and shown in the app ([[0004-measured-accuracy]]).

The Moon already uses a Chebyshev table fitted to Horizons ([[0008-moon-chebyshev-table]]): 16-day segments, degree 12, 1.88 MB for 1800 to 2051, within 0.904 km. The new moons are much faster. Phobos goes round Mars in 0.319 days, the Moon in 27.3.

JPL's mean-elements page says of its own numbers: "Warning! These mean orbital parameters are not intended for ephemeris computation. Accurate ephemerides should be obtained from our Horizons system." Its rows also use different frames: the Moon's is the ecliptic, most moons use their Laplace plane, Triton and Charon their planet's equator.

## What was measured (2026-11-28)
Short Horizons samples were fetched for five moons and fitted with the project's own fitter (`pipeline/lib/chebyshevFit.ts`) and with a trial precessing-ellipse fit. These are one-off trials, not the final figures; M3.0 measures every body over its whole table.

**Chebyshev polynomials of x, y and z (the 0008 method), one segment per orbit:**

| Moon | Sample | Degree | Max held-out error | JSON per decade |
|---|---|---|---|---|
| Io | 184 d at 15 min | 10 | 29.4 km | about 635 KB |
| Io | same | 12 | 2.5 km | about 713 KB |
| Phobos | 30 d at 5 min | 10 | 1.3 km | about 3.0 MB |
| Enceladus | 120 d at 10 min | 10 | 16.6 km | about 811 KB |
| Titan | 365 d at 2 h | 12 | 22.3 km | about 84 KB |
| Charon | 365 d at 1 h | 10 | 0.38 km | about 155 KB |

Longer segments fail fast (Io, two orbits per segment, degree 12: 1,276 km).

**The size sum for 1800 to 2051** (25.1 decades) at one orbit per segment, degree 10. Measured moons: Io 635 KB × 25.1 = 15.9 MB; Phobos 3.0 MB × 25.1 = 75 MB; Enceladus 811 KB × 25.1 = 20 MB; Titan (degree 12) 84 KB × 25.1 = 2.1 MB; Charon 155 KB × 25.1 = 3.9 MB. The others scaled from Io by period (the size per decade goes as one over the period): Deimos 22 MB, Mimas 30 MB, Europa 7.9 MB, Ganymede 3.9 MB, Triton 4.8 MB, Callisto 1.7 MB, Iapetus 0.4 MB. **Total about 190 MB.** A shorter span does not save it: 1950 to 2051 is still about 76 MB, and the years 1800 to 1950 would read out of range.

**A precessing ellipse per segment** (10 numbers: semi-major axis, eccentricity, inclination, node and its rate, longitude of periapsis and its rate, mean longitude with its rate and acceleration), fitted by least squares. These are fit residuals, not held-out errors, from 30 to 365 days of samples, for five of the twelve moons. The segment lengths in the plan (8 to 64 periods) were not all tried; roughly, Io 30 d is 17 periods, Phobos 5 d is 16, Enceladus 30 d is 22, Titan 120 d is 7.5, and Charon 30 to 120 d is 5 to 19. M3.0 measures every moon on held-out and dense samples over its whole span.

| Moon | Segment | Max residual | Numbers per year |
|---|---|---|---|
| Io | 10 d / 30 d | 42.8 km / 43.1 km | 365 / 122 |
| Phobos | 5 d / 10 d / 30 d | 3.3 km / 6.6 km / 19.6 km | 731 / 365 / 122 |
| Enceladus | 5 d / 30 d | 25.4 km / 27.6 km | 731 / 122 |
| Titan | 120 d | 12.6 km | 30 |
| Charon | 30 to 120 d | 0.02 km | 122 to 30 |

The trial fitter started from a circular guess. It failed to converge for Titan at 30 and 60 days (eccentricity 0.029), so the real fitter starts from the osculating elements of a Horizons state vector.

**JPL mean elements, by calculation:** the page gives Phobos's period as 0.3187 d; the NSSDCA Mars Fact Sheet gives 0.31891 d. That difference is 6.6 × 10⁻⁴ of a turn per orbit, so the mean-elements Phobos is half a turn off within about 240 days. They were not measured further.

## Options
1. **JPL mean elements.** Small, but the page itself says not to use them for positions, and the Phobos figure above shows why.
2. **Chebyshev tables for everything, as for the Moon.** Accurate, but about 180 MB for the moons over 1800 to 2051. A shorter span would mark much of the M1 range as out of range.
3. **Fitted precessing ellipses for the moons, Chebyshev tables for the Sun-orbiting bodies.** Both are compressions of Horizons, like 0008. The ellipse format holds 30 to 100 times fewer numbers than Chebyshev for the same moon, at errors of a few to tens of km.

## Decision
**Option 3.**
- **Moons** (the eleven moons of the planets and Charon) use an **ellipse-segment table** fitted to Horizons vectors relative to the parent's centre. The target is a held-out error of at most 1 arcminute as seen from the parent's centre, or 5 km, whichever is larger. The targets are fixed numbers before any fit (spec §5.2: Io 122.7 km, Phobos 5 km, Titan 355.4 km, and so on), from the JPL mean-elements semi-major axes. 1 arcminute is about the finest detail an eye resolves, so a moon's place seen from its parent, or its shadow on the parent, cannot be told from the true one; the 5 km floor keeps Phobos within half its mean radius. The smallest file that meets the target is kept. A miss goes down a ladder: finer ellipse segments; for the slower moons a Chebyshev table; then the step stops and asks the user (accept the measured figure, or a shorter span for that moon). A miss over 3 times the target stops at once.
- **Sun-orbiting bodies** (the Pluto system barycentre, Ceres, Vesta, Eris, Makemake, Haumea) use a **Chebyshev table** in the 0008 format, centred on the Sun, with a target of 1 km.
- **Span:** every new table starts at 1800-01-04 TDB and covers 2051-01-01 TDB; its last segment is whole, fetched and measured past that date. Horizons has no Pluto or Charon before 1800-01-03 and no Triton before 1800-01-02.
- **Outside the table** a new body is not drawn, and the drawer says when its position is known (the M1 spec rule for `table` bodies, §4.5 and §8). The Moon keeps its mean-elements fallback, which is still an open question for the user ([[0008-moon-chebyshev-table]]).
- **Pluto and the planets with moons:** a planet that has modelled moons, and whose own position is a system barycentre, is drawn at the barycentre minus the sum of each moon's mass ratio times its offset. Mass ratios come from [[NAIF GM DE440]] (a moon's GM over the system GM). This replaces the Earth-only rule of 0008 and fixes the double shift a multi-moon parent would get. Pluto is about 2,130 km from the Pluto–Charon barycentre (mass ratio 105.88 / 975.5 = 0.1085). The Pluto table describes the barycentre but belongs to the body `pluto`: its file is `pluto.json` with `bodyId: 'pluto'`.

## Consequences
- A new format, `ellipse-segments`, needs a fitter in the pipeline and an evaluator in `src/core`. The evaluator reuses the existing Kepler solver and conic code.
- **The Horizons download is large:** about 3.3 million rows for the moons (Phobos alone about 1.1 million), about 400 MB in `pipeline/raw/` and about an hour. Each chunk is cached on its own and used without the network when its URL matches, so a rerun fetches only what is missing; 429 and 503 answers back off. `--offline` rebuilds from the cache.
- Segments meet with a small jump, under twice the target. Positions are not blended between segments.
- The orbit line of a moon is its segment's ellipse at the date: exact for the model, no sampling.
- The orbit line of a Sun-orbiting body is the osculating ellipse from the table's state at the date (Eris's period, 557 years, is longer than the table).
- About 6 to 7.5 MB of new tables (budget 8 MB; Phobos alone about 2.3 MB) load at startup. M3.2 measures the load time; lazy loading is the fallback if it is too slow.
- The rejected Chebyshev figures above are kept here so the size argument can be checked.
- The figure shown is the error against JPL Horizons, not against the sky. For the small bodies (Ceres, Vesta, Eris, Makemake, Haumea), Horizons is itself a fit to observations; M3.3 shows its uncertainty from the Small-Body Database beside it.

## Measured pilots

Titan’s smallest passing table uses 90 precessing ellipse segments and 12,129 bytes. Mimas uses 3,040 segments in one fitted mean orbital plane. The 418,871-byte Mimas table measured 38.8942 km against held-out Horizons positions and 19.4551 km in the dense windows. The optional pole is derived from training positions and shared by every segment. The ecliptic output, 54.1 km target and 1800–2051 span are preserved. [[2026-12-08-session-m3-pilot]]
