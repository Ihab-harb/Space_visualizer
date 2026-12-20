---
title: M5.2 Comets, names and picking
date: 2026-12-20
tags: [spec, m5]
---

# M5.2 Comets, names and picking

Back to [[Home]] · [[2026-12-19-m5-populations-design|M5 spec]] · [[2026-12-20-m5-2-comets-and-picking|Plan]] · [[JPL SBDB Query API]] · [[JPL Horizons]]

Written on the builder's judgement. The user approved the scope on 2026-12-20: "go ahead, push both branches and start M5.2". The scope offered was comets, then names and search, so that a reader can find and click a single dot. §8 lists the calls.

## 1. Intent

M5.1 shows about 100,000 real objects and cannot say what any of them is. M5.2 makes every dot answer "what am I?" and lets a reader ask for an object by name. It also adds the comets, which M5.1 left out because it could not place them.

**Would be a failure:** a comet drawn tens of degrees off, a click that names the wrong dot, a search that needs a long download before finding Mars, or a fact without its source.

**Not goals:** comet tails, images or shapes of single dots, orbits that are not closed, saving a dot in a preset.

## 2. Comets

SBDB's own comet records cannot be used directly. Each has its own epoch, some from the 1800s. Horizons can give every comet's state on any date.

A trial on 2026-12-20 showed that one fixed ellipse is not enough either. Jupiter bends many comet orbits. Ten years from the epoch 10% of them were more than 7° to 9° off and the worst more than 100°. Within a year of the epoch 90% were within 0.06°.

So each comet gets **eleven ellipses, one every two years** over the shown dates. The app uses the nearest one, which is never more than a year old. The build checks **every** comet, not a sample, at the dates halfway between.

**Which comets:**

- A prefix other than D. JPL marks disappeared comets with D.
- Not fitted with JPL's low-precision two-body model.
- Condition code 0 to 5. JPL gives no code to most long-period comets such as Hale-Bopp. Those need observations that span at least a year.
- A closed orbit at all eleven epochs.
- Not drawn by the catalogue already (Halley and 67P).

## 3. Names and facts

`names.txt` has one line per object, in the order of the orbits: SPK-ID, full designation, orbit class, absolute magnitude, diameter, condition code, days observed and JPL's potentially-hazardous flag. Values are JPL's own text. It loads on the first click on a dot, the first search among the objects, or a link that names one. It never loads with the page.

## 4. Picking

A click that hits no planet or label looks for the nearest visible dot, within 8 pixels for a mouse and 18 for a finger. The positions come from the same tested code as the dots. A dot behind a planet cannot be picked. A click on empty space changes nothing.

The picked object gets a ring, its name and its orbit. The header card shows its group and class, its distance from Earth and the Sun, diameter and brightness where JPL has them, its period, its nearest and farthest distance from the Sun, how well the orbit is known, and how far off the dot can be. It links to the object's page at JPL. **Centre view** turns the camera around the object. Follow keeps it in the middle.

A body and a dot are never selected together.

## 5. Search

The existing box finds both. When the names are not loaded yet, the last row is **Search asteroids and comets for "…"**. Once they are loaded, results appear with the others. A number finds that asteroid first. Choosing an object switches its group on, selects it and centres the view.

## 6. Links

`obj=20099942` opens on one object by SPK-ID, with its group on. An unknown number is ignored.

## 7. Testing

- Rules, file layout and parsing on recorded rows. Every comet against Horizons at ten dates.
- Picking against projected positions: the right dot, limits, occlusion, hidden groups.
- Search ranking and time.
- In the browser: click a dot and read its name, search with everything off, link, out-of-range date, group switched off, body selected after a dot, phone layout.
- Screenshots, and the `populations` hardware view again.

## 8. My calls

1. Eleven ellipses per comet, for about 30 times less error than one.
2. One year of observations stands in for the missing condition code.
3. Names are a separate file so that the dots still appear as fast as in M5.1.
4. Values appear only where JPL has them. Most objects have no measured diameter, and the card says so.
5. A click selects. There is no hover label, because finding the nearest of 100,000 dots on every mouse move would cost frames.

## 9. Amended while building

- **1,168 comets.** 1,474 pass the first rules. The other 306 are not on a closed orbit at all eleven epochs.
- **Distances are rounded to what the group's error allows,** often one decimal. Light time would only repeat the distance, so the card leaves it out.
- **No period for the longest orbits.** Seen from far out, a comet's ellipse about the Sun changes too much from year to year to say when it returns. The card gives a period only where the eleven ellipses agree within 10%.
- **The file stores the perihelion distance, not the eccentricity,** and the solver is new. [[0015-bulk-populations-on-webgl2#Amended 2026-12-20: comets get eleven ellipses]]
- **A failed `obj=` link says so** in the bottom bar, with Retry.
- **On a phone** the card shows two lines until asked, so that the object stays in view.
