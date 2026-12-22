---
title: M5 Bulk populations
date: 2026-12-19
tags: [spec, m5]
---

# M5 Bulk populations

Back to [[Home]] · [[2026-12-19-m5-1-populations|M5.1 plan]] · [[2026-12-20-m5-2-comets-and-picking-design|M5.2 spec]] · [[2026-12-19-session-push-and-docs#M5 research|Research]] · [[JPL SBDB Query API]]

Written on the builder's judgement. The user, asked what the cloud is for, answered "dive in everything is good to go" (2026-12-19). §8 lists the calls.

## 1. Intent

Let someone see the real structure of the solar system: the asteroid belt as a belt, the two swarms that share Jupiter's orbit, the crowd around Earth's path and the Kuiper belt beyond Neptune. Every dot is one real object at the place JPL's orbit puts it on the chosen date. Accuracy comes first, so the app says how far off the dots can be and hides them on dates where they would mislead.

**Not goals for M5.1:** picking single dots, comets, names or facts per object, spacecraft.

**Would be a failure:** a random-looking decorative cloud, dots shown on dates where they are wrong without saying so, or a slower app for people who never turn it on.

## 2. What is shown

From the [SBDB Query API](https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html), full precision.

| Group | JPL classes | Limit |
|---|---|---|
| Near-Earth asteroids | IEO, ATE, APO, AMO | none |
| Main belt | IMB, MBA, OMB, MCA | absolute magnitude 15 or brighter |
| Jupiter trojans | TJN | none |
| Centaurs | CEN | none |
| Kuiper belt and beyond | TNO | none |

Two further rules apply to every group:

- **Known orbit:** JPL condition code 0 to 5. Codes 6 to 9 mean a poorly known orbit.
- **One epoch:** the standard epoch shared by almost all records.

Bodies that the catalogue already draws are left out, so nothing appears twice. The result is about 99,500 objects.

## 3. Accuracy

Each dot follows one fixed ellipse. Planets pull real objects off it. On 2026-12-19 a trial compared 25 random objects per group with JPL Horizons, as seen from the Sun:

| Group | 90% within, 10 years from the epoch | 90% within, 50 years |
|---|---:|---:|
| Near-Earth | 1.7° | 41° |
| Main belt | 1.5° | 8° |
| Trojans | 1.4° | 27° |
| Centaurs | 2.1° | 37° |
| Kuiper belt | 0.04° | 0.3° |
| Comets | 11° | 135° |

- **The dots show from 10 years before the epoch to 10 years after it** (2016 to 2036). Outside that they are hidden and the bottom bar says so.
- **The app states the measured error** beside the switches. The build measures 40 objects per group against Horizons and stores the result. A unit test repeats the calculation from the committed file.
- **Comets wait.** Their records use many different epochs, so they are already 11° off. They need elements at one epoch from Horizons first.

## 4. Data

`npm run populations` writes `public/data/solar-system/populations/index.json` and `orbits.bin`. The binary holds six little-endian 32-bit floats per object: semi-major axis (AU), eccentricity, mean anomaly at the epoch, inclination, node and argument of perihelion (radians). Groups are contiguous. About 2.4 MB, loaded only when a group is switched on.

The index records the source, the retrieval date, the epoch, the shown dates, the rules, each group's count beside JPL's full count, the measured error and a checksum.

## 5. Drawing

One `Points` object on the existing WebGL2 renderer. The vertex shader solves Kepler's equation for the date and subtracts the camera position. Dots have a fixed size on screen and one colour per group. Planets hide dots behind them. The dots are hidden in Explore, in the Exhibit showroom and in From-body, where they would look like stars.

**WebGPU:** the M2 spec asked to look again at M5. The measured cost decides ([[2026-12-19-m5-1-populations]]).

## 6. Interface

**Layers** gains a **Populations** section with one switch per group, its colour and its count. All are off at first. When one is on, a note says that each dot is one real object and not to scale, gives the dates and the measured error, and cites both sources. Links use `pop=all` or a list such as `pop=belt,trojans`. Saved presets keep the choice. A failed download shows a message and Retry, and the rest of the app carries on.

## 7. Testing

- Parser, rules and file layout on recorded API rows.
- The solver against the existing exact solver for every committed object.
- The stated error against the committed Horizons samples.
- Switches, links, dates, views, failure and retry in the browser.
- Screenshots on desktop and phone, and a hardware check at each quality.

## 8. My calls

1. The cloud as a whole is the point. Single objects stay in the curated catalogue.
2. Accuracy rules decide the count, not the 100,000 target.
3. Twenty years of dates, matching the choice to hide the Moon where it is not accurate.
4. Off by default.
5. Comets and picking a dot move to M5.2.

## 9. Amended while building

- **Dates are given to the day.** "2016 to 2036" was wrong for parts of both years. The same change applies to every "Position known from" note.
- **Crowded groups fade.** At full strength the belt filled in and hid the planets. Opacity now falls with the number of dots per pixel, and again when the camera is inside the group. Planets and orbit lines are drawn over the dots.
- **A failed download also shows in the bottom bar,** because a shared link starts the download without opening Layers.
- **The published error** comes from 40 objects per group, not the trial's 25. [[JPL SBDB Query API#Caveats]]
- **99,527 objects** pass the rules.
