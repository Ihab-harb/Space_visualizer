---
title: M6 Spacecraft
date: 2026-12-22
tags: [spec, m6]
status: approved 2026-12-22
---

# M6 Spacecraft

Back to [[Home]] · [[2026-12-22-session-m6-spacecraft|Session and measurements]] · [[JPL Horizons]] · [[2026-12-20-m5-2-comets-and-picking-design|M5.2 spec]]

**Status:** approved by the user on 2026-12-22 ("Go ahead"). §9 lists the calls made without asking.

## 1. Intent

Let someone follow a real mission: see Voyager 1 pass Jupiter on 5 March 1979, watch Cassini circle Saturn, or see where Webb is today. Every position comes from JPL Horizons, for the date shown.

**Goals**

- Seven missions at their true places, with the path each one flew.
- A flyby that looks right: the spacecraft passes the planet at the real distance and side.
- A short list of moments per mission. Choosing one sets the date and the view.
- Plain words on what is reconstructed, what is rough and what is a prediction.

**Not goals:** landers and rovers, Earth satellites such as Hubble, live telemetry, burns and thrust, real pointing of the spacecraft, planning tools.

**Would be a failure:** a path that misses its planet, a position shown outside the mission's dates, a prediction shown as fact, or a slower start for people who never look at a spacecraft.

## 2. Missions

The user agreed to this list on 2026-12-22. The dates are what Horizons returned that day.

| Mission | Horizons | From | To | Planet-centred parts |
|---|---|---|---|---|
| Voyager 1 | −31 | 1977-09-05 | 2100-01-01 | Earth, Jupiter, Saturn |
| Voyager 2 | −32 | 1977-08-20 | 2100-01-01 | Earth, Jupiter, Saturn, Uranus, Neptune |
| Cassini | −82 | 1997-10-15 | 2017-09-15 | Earth, Venus, Jupiter, then Saturn from 2004 |
| New Horizons | −98 | 2006-01-19 | 2050-01-01 | Earth, Jupiter, Pluto |
| Juno | −61 | 2011-08-05 | 2028-09-02 | Earth, then Jupiter from 2016 |
| Parker Solar Probe | −96 | 2018-08-12 | 2033-01-01 | Earth, Venus |
| James Webb Space Telescope | −170 | 2021-12-25 | 2031-12-14 | Earth throughout |

The Voyagers stop at 2051 in the app, like the moon tables.

## 3. The main problem: planets are not drawn exactly where they were

The app places planets with JPL's approximate elements. The measured errors reach 1.1 million km for Jupiter and 4.4 million km for Saturn. Voyager 1 passed 349,000 km from Jupiter's centre. A path measured from the Sun would miss the planet on screen.

So each path has two kinds of section:

- **Cruise:** measured from the Sun.
- **Encounter or orbit:** measured from the planet, and drawn from wherever the app draws that planet.

The sections overlap. Over the overlap the position moves smoothly from one to the other. Near the planet, where people look, the distance and side are true. During the overlap the spacecraft is off by up to the planet's own error. The app states this beside the accuracy figures.

## 4. Accuracy

- **Fit:** the stored path stays within 0.01% of the distance from its centre, and never more than 1,000 km off. The build checks this at dates it did not use, and records the worst case.
- **Voyager:** Horizons calls Voyager 1 before 1981 and Voyager 2 before August 1989 rough, "patched conic" paths. That covers every planet they visited. NAIF holds reconstructions of all six encounters. Within two days of closest approach the two sources differ as follows.

| Encounter | Closest approach (from the planet's system centre) | Difference at closest | Largest difference |
|---|---:|---:|---:|
| Voyager 1, Jupiter | 348,939 km | 460 km | 949 km |
| Voyager 1, Saturn | 184,935 km | 236 km | 3,133 km |
| Voyager 2, Jupiter | 722,086 km | 343 km | 494 km |
| Voyager 2, Saturn | 166,081 km | 499 km | 663 km |
| Voyager 2, Uranus | 107,129 km | 17 km | 464 km |
| Voyager 2, Neptune | 29,619 km | 6 km | 349 km |

  Horizons is good enough to draw, so it stays the only source of positions. The app quotes the difference and cites NAIF.
- **Predictions:** Horizons names the date where tracking ends and prediction begins. The path after it is dashed, and the card says "predicted".
- **Outside its dates** a spacecraft is not drawn. Its card says when it flew and offers its moments.

## 5. Approaches

1. **Catalogue bodies with a new kind of orbit (recommended).** A spacecraft joins the catalogue under the existing `spacecraft` category. Selection, search, filters, links, Follow, Orbit and citations then work as they do for a planet. The path files load only when needed. The cost is a check of every place that assumes a round body: Explore, Exhibit, the tour and From-body.
2. **A separate layer, like the populations.** It is isolated, but needs a second version of selection, card, search and camera for seven objects.
3. **Rebuild each path from orbital elements and burns.** Small files, but it would be our calculation, not JPL's path.

Within the first approach, a path is stored as points with position and velocity, joined by cubic curves and spaced closer where the path bends. In trials Voyager 1's whole Sun-centred path took 148 points for 1,000 km. Ninety days of Cassini in 2005 took 122 points at the 0.01% rule. The estimate for all seven missions is about 1 MB. The limit is 1.5 MB.

## 6. What people see

**M6.1: paths, moments and facts**

- **A Spacecraft switch** next to the populations. Off at the start. Selecting a mission by search, link or moment shows that mission without the switch.
- **A marker and label** per spacecraft, small and unlike the round dots of bodies.
- **The path:** bright behind the spacecraft, faint ahead, dashed where predicted. During an encounter or orbit the line shows the loop around the planet.
- **The card:** what it is, where it is now (distance from the Sun, Earth and the nearest planet), speed, mission dates, moments, accuracy and sources.
- **Moments:** launch, each flyby or arrival, and the end. For example:

```
VOYAGER 1                          Spacecraft
Launched 5 September 1977 · still travelling

  5 Sep 1977    Launch
  5 Mar 1979    Closest to Jupiter
 12 Nov 1980    Closest to Saturn
  Now           169 AU from the Sun
```

- **The Missions timeline** in Explore gets a "See it" button for these seven.

The dates of moments come from cited NASA pages. The build checks each flyby date against the closest approach on the path. The figures above are a sketch, not sourced values.

**M6.2: close-up models**

- NASA's own 3D models, at real size, when the camera is close. NASA publishes them for six of the seven, and its guidelines allow this use with acknowledgement.
- New Horizons has only parts for 3D printing. It keeps its marker unless those parts assemble into a good model.
- Horizons gives no orientation, so the models face an illustrative direction and are labelled as such.

## 7. Building order

1. Path format, builder, and independent checks for all seven.
2. Position in the app: sections, overlap, dates and lazy loading.
3. Marker, path line, camera and picking.
4. Card, moments, search, links, filter and timeline button.
5. Review, full browser suite, GPU checks and documents.
6. M6.2 as its own branch, after M6.1 is finished.

## 8. Checks

- Every flyby date and closest distance agrees with Horizons when measured in the app's own positions.
- No jump at any join: the position between two frames never moves more than the speed allows, apart from the stated overlap shift.
- The start of the app downloads no path files.
- Medium quality stays below 14 ms median GPU time with all seven shown.
- Screens reviewed: Voyager 1 at Jupiter, Voyager 2 at Neptune, Cassini's orbits, Parker's loops, Webb beyond Earth, and one on a phone.

## 9. My calls

1. Horizons is the only position source. NAIF is quoted for the difference.
2. Spacecraft are off at the start.
3. M6 has two sections: paths first, models second.
4. The Voyagers stop at 2051 in the app.
5. Each path starts where Horizons starts, about 40 to 65 minutes after lift-off.
6. No Explore, Exhibit model or From-body view for spacecraft.

## 10. Amendments while building M6.1

Made by the builder on 2026-12-22, each for the reason given.

1. **Filters act on natural bodies only.** Size, distance and group filters never hide a spacecraft. Only the Spacecraft switches do.
2. **A point takes 44 bytes, not 24.** Times and positions are 64-bit. With 32 bits Voyager 1 would be about 2,000 km off by 2051.
3. **The path stays after the mission ends,** without a marker. Before launch nothing is drawn.
4. **Cassini's path stops at 10:32 UTC on 2017-09-15,** when the Horizons page says its signal was lost at Saturn.
5. **Voyager 2 has no moment for interstellar space.** Its NASA and JPL pages give different dates.
6. **Voyager 1's interstellar moment is set to noon.** Its page gives the date and no time.
7. **Webb's arrival at L2 uses the time of the burn** in the Horizons page.
8. **Flyby moments use the closest approach on the path,** on the date the NASA page states. Two pages also state a time that does not match. For Voyager 2 at Saturn the page says 01:21 UT and the path gives 03:24 TDB. For Cassini's arrival the page says "9:12 p.m. UTC" on 1 July 2004 and the path is closest at 02:39 TDB that day.
9. **JPL's paths contain small steps** where two of its own solutions meet. The app keeps them, because a smoother curve would be ours and not JPL's. The builder lists each one. The accuracy check does not sample inside them, because no curve fits a jump.

## 11. Amendments while building M6.2

Made by the builder on 2026-12-23, each for the reason given.

1. **All seven have a model.** NASA's three print parts of New Horizons fit together well, so it does not keep its marker. Its colours are illustrative.
2. **A Close-up button** on the card. The way from a planet view to 20 m is far too long to scroll.
3. **Antennas face Earth and Sun shields face the Sun.** Both are labelled illustrative.
4. **Orbit lines, flight lines and the spacecraft's own label are hidden in a close-up.** Beside a spacecraft the lines would be broad bars.
5. **Cassini carries Huygens** until 24 December 2004, the day NASA says it was released.
6. **Files stay under 5 MB together.** They load only when the camera is near.
