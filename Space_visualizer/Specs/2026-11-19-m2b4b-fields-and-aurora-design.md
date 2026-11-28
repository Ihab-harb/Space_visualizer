---
title: M2b.4b Magnetic fields and aurora — Design Spec
date: 2026-11-19
status: written on the builder's judgement at the user's request; for the user to read
tags: [spec, m2b, explore, fields]
---

# M2b.4b Magnetic fields and aurora — Design Spec

Back to [[Home]] · Follows [[2026-11-15-m2b4a-feature-pins-design]] · Handbook: [[Rules]], [[Methodology]]

## 1. Intent
M2b (rich body detail) promised "magnetic field lines with flowing particles and aurora ovals" (M2 spec §8). M2b.4 was split in two by the user on 2026-11-15; this is the second half. The first half (feature pins) gave Explore its **Surface** and **Interior** tabs and decided that **Fields gets its own tab** here.

**How this spec was made:** the user was asked what the Fields tab should make someone understand, and answered: "use your own judgement and dive in, once the plan is complete, tell me". So every design choice below is the builder's call, marked *(my call)*, for the user to read and reverse. Nothing is built before the user has seen this spec and its plan.

**Why it matters:** a planet's magnetic field is invisible, yet it shapes its space environment and makes its aurora. The data for six bodies is already in the app as numbers in the drawer. The Fields tab makes it visible: how strong, how tilted, how far it reaches toward the Sun, where the aurora glows. Uranus's field, tilted 59° and turning with the planet, and Earth's, squashed to about 10 Earth radii on the day side, are the moments the tab is for.

## 2. Goals, non-goals, anti-goals
**Goals**
- A **Fields** tab in Explore for every body, beside Surface and Interior.
- For the six bodies with a global dipole field (Mercury, Earth, Jupiter, Saturn, Uranus, Neptune): field lines drawn from the **cited tilt and tilt direction**, turning with the planet; a **magnetopause** (the boundary facing the Sun) sized from a **quoted official distance**; **flowing particles** along the lines; **aurora ovals** around the magnetic poles where an official sentence says the planet has aurora.
- A **Fields card** with every number cited: dipole strength, tilt, offset, surface field range, magnetopause distance, aurora latitude where stated.
- Bodies with no global field (Venus, Mars, the Moon, the Sun) get a cited sentence saying so and no lines.
- Meets the visual bar: glowing lines, particles, soft aurora, at sael.net quality.

**Non-goals (this section)**
- Real-time or per-date aurora and solar-wind conditions.
- A physical magnetosphere model (Tsyganenko, MHD): the shape is a labelled illustration.
- Moons' fields (Ganymede), the Io plasma torus, radiation belts, the Sun's field lines, Mars's crustal field map. Each may come later.

**Anti-goals (would make this a failure even if it works)**
- Anything that suggests a measured aurora at the date shown.
- A drawn shape passing for a measurement: every illustrative element is labelled on screen.
- A number on the card that is not cited, or that was read off the drawing.

## 3. Approaches (how it is built)
- **A. Field geometry computed in `core`, drawn as lines and points in the scene, fixed to the body's frame (chosen).** Field lines follow the dipole equation r = L·cos²λ in magnetic coordinates, rotated by the cited tilt and tilt longitude into the body frame, so they turn with the planet under the existing IAU rotation. One line geometry and one particle system per body. Pure, testable maths; works at every quality level; consistent with the interior and pins.
- B. Pre-rendered images or sprites of field lines: cheap, but cannot tilt, turn with the planet or face the Sun, and cannot be checked against the data.
- C. A physical magnetosphere model fed with solar-wind data: closest to reality, but there is no official per-date input for all bodies and dates, and it is far heavier than this section.

**A is chosen** *(my call)*: it shows the cited numbers truthfully, is testable, and leaves room for B-like polish later.

## 4. Explore: the Fields tab
- **Tabs:** Surface · Interior · **Fields** (the tab switch gains a third segment). Key **4** opens Fields (1 Surface, 2 Exploded, 3 Half-section stay). URL `view=fields`. *(my call)*
- **Store:** `ExploreView` gains `'fields'`; `ExploreTab` gains `'fields'`. Choosing Fields drops a selected feature, the feature list and a selected layer (as Interior does).
- **Camera:** on Fields the camera steps back so the magnetopause nose and the field lines fit: the framing extent is the larger of the outermost drawn field line and the nose distance, in body radii, with the same fit rule as the interior (`exploreFitScale`). It eases over the existing open time. Rotation and zoom stay; no pan. The body stays centred. *(Amended: a framing cap, both axes, a zoom rule, a side-on entry and a phone inset; see §12.)*
- **What shows:** the globe as on Surface (no pins, no cut), the field lines, the particles, the magnetopause, the aurora. Other bodies stay dimmed.
- **Surface pins and interior labels** hide on Fields.
- **Time:** as elsewhere in Explore, time is paused on entry; the field turns with the planet when time plays.

## 5. What is drawn
### 5.1 Field lines (illustrative shape, cited orientation)
- **Axis:** for Earth, the cited geocentric dipole pole (80.65° N, 287.32° E); for the others, the cited tilt from the rotation axis and the cited longitude of tilt, in the body's IAU frame. Saturn and Mercury (tilt 0) are aligned with the spin axis. *(my call: the tilt longitude is applied in the IAU body-fixed frame the app already uses; for Jupiter that is System III, the frame the fact sheet's model uses.)*
- **Offset:** the fact sheets give the offset's size, not its direction, so the field is drawn **centred** and the offset is shown as a number on the card. *(my call; inventing a direction would draw a fact we do not have)*
- **Lines:** closed dipole loops on several shells (L = 1.5, 2, 3, 5, 8 … up to the magnetopause nose) at 8 magnetic longitudes. On the night side, lines beyond a set shell are stretched into an open tail (illustrative). Lines that would cross the magnetopause on the day side are not drawn beyond it.
- **Look:** thin glowing lines, brighter near the planet, fading outward; colour per body accent, tinted cool. Particles (small bright points) flow along the lines toward the poles, speed illustrative, paused under reduced motion. Low quality: fewer lines, no particles.
- **Label:** "Field lines · illustrative shape" in the Surface-style notes row.

### 5.2 Magnetopause (illustrative shape, cited size)
- A soft, translucent shell whose nose faces the Sun (the Sun's direction is computed each frame) at the **quoted standoff distance**, flaring into a tail on the night side. The shape is a smooth illustrative surface; only the nose distance is data.
- When a source gives a range (Earth "six to 10 Earth radii"), the drawing uses the range's upper value and the card shows the range as quoted. *(my call: the usual quiet-time value)*
- Bodies with no quoted distance get no magnetopause and a card line saying so.

### 5.3 Aurora (illustrative, placed from cited facts)
- Only for bodies where an official sentence says the planet has aurora (expected: Earth, Jupiter, Saturn, Uranus, Neptune; Mercury has no atmosphere to glow).
- Two soft glowing rings around the magnetic poles (from §5.1's axis), at the **quoted auroral latitude** when a sentence states one (Earth: about 65–70° magnetic latitude). Where no latitude is stated, the oval sits at an illustrative latitude and the card says "position illustrative". *(my call)*
- Colour is illustrative: Earth green with a red fringe (the card does not explain chemistry unless a quote does), the giants a pale violet. A slow shimmer, cut under reduced motion.
- Drawn on the night side and the day side alike, on top of the surface, below the field lines.
- **Label:** "Aurora · illustrative" whenever it shows.

### 5.4 Bodies without a global field
Venus and Mars (`kind: 'none'`), the Moon and the Sun (`kind: 'other'`): no lines, no shell, no aurora. The Fields card shows the cited sentence (existing `note` or a new quoted sentence) and, for Mars, one quoted sentence about its crustal magnetism if one meets the quality bar. The tab is always present, as Interior is for bodies with no interior data.

## 6. The Fields card
A card in the layer-card slot (bottom sheet on phones), opened by default on the Fields tab, closable with ✕ and Esc:
- **Dipole strength** (Gauss × R³), **tilt** and **tilt longitude** (or Earth's dipole pole), **offset**, **surface field range**: from the existing `magnetosphere` data, each with its citation number.
- **Magnetopause:** the quoted distance as the source states it (range or value, in planet radii or km), cited; "not stated" otherwise.
- **Aurora:** the quoted sentence that says the planet has aurora, and the quoted latitude if any.
- **Fixed line:** "The field's shape, the particles and the aurora are drawn for illustration. Only the numbers above are data."
- Sources listed, as on the other cards.

## 7. Data
- **New curated file** `pipeline/reference/fields.json`, same rules as the other curated files (official hosts only, exact sentences of at least 6 words copied by script, each number in its quote, quote-checked against the fetched page by the build):
  - per body `magnetopause: { sourceId, quote, from: number, to?: number, unit: 'radii' | 'km' }`;
  - per body `aurora: { sourceId, quote }` (a sentence saying the planet has aurora) and optional `auroraLatitude: { sourceId, quote, from, to? }` (magnetic latitude in degrees);
  - optional `note: { sourceId, quote }` for bodies with no global field (Mars crustal magnetism).
- **Details schema:** a new optional `fields` object beside `magnetosphere` holding the built values (`magnetopause`, `aurora`, `auroraLatitude`, `note`), each with its source id. `schemaVersion` stays 1 (app and data ship together; precedent in M2b.4a).
- **Conversion:** a km distance is converted to body radii with the body's cited equatorial radius (the fact sheet's model radius when given) for the drawing only; the card shows the quoted form.
- **Research is part of the build:** for each of the six dipole bodies, find the magnetopause sentence and the aurora sentence on NASA, USGS or ESA pages; record every candidate and why it was used or dropped. Expected sources include NASA Science planet pages, the Voyager fact sheet ("three to seven million kilometers toward the Sun"), NASA heliophysics pages ("six to 10 Earth radii"), ESA Cluster pages (auroral latitude). A body with no sentence gets no magnetopause or aurora, and the gap is reported.
- No research papers (the landmark rule applies: these are general statements). *(my call)*

## 8. Testing
- **Core (unit):** dipole field-line points satisfy r = L·cos²λ; the tilt transform puts Earth's magnetic axis through 80.65° N, 287.32° E and Uranus's 58.6° from its spin axis at longitude 53.6°; tilt 0 gives the spin axis; day-side lines stop at the nose; the magnetopause nose points at the Sun; auroral ovals centre on the magnetic poles at the cited latitude.
- **Pipeline:** `fields.json` quote checks (number in quote, units, range), the build writes `fields`; fixtures from real pages.
- **UI:** tab switch with three tabs, key 4, `view=fields`, the Fields card with every number cited, the no-field note, the illustrative labels, Esc order.
- **End-to-end:** Fields opens for Earth and shows the card and labels; Venus shows its note and no lines; key 4 and back; no page or shader errors. Goldens: Earth Fields, Jupiter Fields, Uranus Fields (the tilt), phone Earth Fields.
- **Visual loop:** screenshots of all six dipole bodies and the four without; the look checklist adds "lines tilt with the cited axis", "nose faces the Sun", "ovals ring the magnetic poles".

## 9. Out of scope
Per-date aurora and space weather; a physical magnetosphere model; moons' fields; radiation belts and plasma tori; the Sun's field; Mars's crustal field map; sound. Self-playing chapters are M2b.5.

## 10. Left to the builder
Line counts and shells per body; the tail stretch; particle count and speed; colours; shell opacity; the camera framing margin; Low-quality reductions. Each tuned on screenshots and recorded in the Execution record with its reason.

## 11. My calls, for the user to check
1. Fields is a third tab; key 4; `view=fields`.
2. Field lines are a centred dipole with the cited tilt; the offset is shown as a number, not drawn (its direction is not stated).
3. The tilt longitude is applied in the IAU body frame (System III for Jupiter).
4. The magnetopause and tail shapes are illustrative; only the nose distance is data, from a quoted sentence; a range is drawn at its upper value.
5. Aurora only where an official sentence says the planet has it; ovals at a quoted latitude, else an illustrative one, labelled.
6. Colours, particles and shimmer are illustrative and labelled; all motion stops under reduced motion.
7. Bodies without a global field get a cited sentence and no drawing.
8. No research papers for field sentences.
9. Low quality draws fewer lines and no particles.
10. The new branch `m2b4b-fields` stacks on `m2b4a-pins` (PR #9 is not merged yet).

## 12. Amended while building
Changes made while building, with the reason. The plan's Execution record ([[2026-11-19-m2b4b-fields-and-aurora]]) has every ruling, the research log and the tuned values.
- **Tilt conventions (§5.1).** Jupiter's tilt longitude is west (System III) and Neptune's is east, both from NASA pages. Uranus's 53.6° names the axis end in the southern hemisphere; this follows from the model's coefficients in a JPL report, not from a sentence. A body with a nonzero tilt and no stated direction, or no known convention, draws no field (its card still shows the tilt).
- **Feet and ovals on the flattened shape (§5.1, §5.3).** Field-line feet and ovals sit on the drawn, flattened planet, not on a unit sphere (on Saturn a sphere put a 75° oval about 0.08 radii above the cloud tops).
- **Jupiter's distance (§5.2; the user, 2026-11-19: "go with your recommendation on these and continue").** Two NASA pages disagree. The Voyager fact sheet's "three to seven million kilometers" is used; the nose is drawn at about 98 radii. The NASA Science "1 to 3 million kilometers" is not used.
- **No magnetopause for Mercury, Saturn, Uranus and Neptune (§5.2, §7; same answer).** No NASA or ESA web page states the distance; only technical reports and paper abstracts do, and the rule against papers stays. These bodies draw their three inner shells and no shell boundary; the card says "not stated".
- **Tilt direction for Uranus and Neptune (§6; same answer).** Their longitudes are fixed at the Voyager 2 flybys, and the rotation periods are not known well enough to say where the tilt points today. The card's Tilt row adds "direction as at the Voyager 2 flyby".
- **A km distance is divided by the field's own model radius (§7).** For Jupiter that is the fact sheet's 71,398 km. The card shows the quote's own form ("3–7 million km").
- **Earth's oval latitude (§5.3).** The ESA sentence says "65–70 degrees north or south of the equator ... encircling the polar caps". The oval is drawn as a soft band from 65 to 70 degrees about the magnetic pole. Where no latitude is quoted, the band sits at an illustrative 70 degrees, 5 degrees wide, and the card says "position illustrative".
- **The fixed line shows only where there are numbers (§6).** Venus, Mars, the Moon and the Sun draw nothing and have no rows, so their cards show only the cited sentence.
- **No URL writer (§4).** The app parses `view=fields` but never writes the URL, as for the other views.
- **The Sun's effect is applied in the shaders (§5.1, §5.2).** The tail stretch and the magnetopause cut follow the Sun every frame in the shaders, so nothing is rebuilt while time plays.
- **Fields keeps the rings and body clicks (§4),** as Surface does. Only an open interior view hides them.
- **Esc on Fields** closes the card first, then leaves Explore.
- **The Fields framing (§4; done in the final review's fix wave).** Four problems were found in Task 7: on a phone the card sheet hid the lower half of the magnetosphere; the sunlit entry put the tail into the screen; for Jupiter the frame fitted the 98-radii nose, so the globe was a few pixels wide; Earth was small. The fixes:
  - **Framing cap.** The entry framing fits the larger of the outermost drawn line and the nose, with the 1.15 margin, but at most 12 radii (`FIELDS_FRAME_CAP_RADII`). Earth fits whole (11.5 R). Jupiter opens on its inner shells, to L = 12, with its globe clearly visible.
  - **Both axes.** The frame fits the screen's height and its width (a portrait phone fits the width), replacing the height-only interior rule for Fields.
  - **Zoom rule.** The step-back falls from the full fit at the entry distance to none at the closest zoom, so the zoom-in reaches 1.2 radii and the aurora. The zoom-out limit is raised by the cap's ratio (9 R x full / frame), so Jupiter's whole magnetosphere can be seen.
  - **Side-on entry.** Choosing Fields (tab, key 4 or `view=fields`) turns the view so the Sun is 90 degrees to the side, on the side nearer the current view, in 0.8 s (the feature turn). Input cancels it; reduced motion cuts. A body with nothing drawn does not turn.
  - **Phone inset.** While the card is a bottom sheet, the camera moves the body to the middle of the free area above it and fits the frame there.
