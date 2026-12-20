---
title: M5.2 Comets, names and picking
date: 2026-12-20
tags: [plan, m5]
---

# M5.2 Comets, names and picking

Spec: [[2026-12-20-m5-2-comets-and-picking-design]]. Branch `m5-2-comets-and-picking`, from `m5-1-populations`.

**Review focus:** the right ellipse for the date, names that line up with orbits, the wrong dot on a click, camera pivots on objects that are not catalogue bodies, selection left behind when a group or date hides it, and facts without sources.

- [x] **1. Data.** Comets from Horizons every two years, names file, checks on every comet.
- [x] **2. State.** Names loading and search, the picked object, `obj=` links.
- [x] **3. Scene.** Eleven-ellipse group, picking, ring, label and orbit.
- [x] **4. Camera.** Centre view and Follow on an object.
- [x] **5. Interface.** Card, search results, notes.
- [x] **6. Checks.** Browser tests, screenshots, hardware view, review.
- [x] **7. Close.** README, setup guide, vault, source register.

## Execution record

### Comets

| | |
|---|---:|
| Listed by JPL | 4,098 |
| Known orbit, still existing | 1,474 |
| Closed orbit at all eleven epochs | 1,168 |
| 90% within, on the worst of ten dates | 0.028° |
| Worst comet (P/2022 P2, 0.05 AU from Jupiter in July 2020) | 6.978° |

With a single ellipse the worst of the first 297 comets was 117° off. All 1,476 Horizons requests answered at the first attempt. `orbits.bin` is 2,697,000 bytes and `names.txt` 4,981,855.

### What went wrong on the way

The first measurement put C/2021 C1 64° off within a year. Horizons and the ellipse were right. The solver was not: its six steps had not reached the answer for a nearly parabolic orbit. M5.1 had no such orbits. The new one starts from Mikkola's cubic approximation (1987) and is tested from a circle to an eccentricity of 0.999999. A replay in 32-bit arithmetic, with errors like those of a weak graphics card, leaves comets within 0.0002°.

### Review

A separate review of `m5-1-populations..52719de` found nine problems. All were confirmed and fixed.

1. **Clicks blocked by bodies that a filter had removed.**
2. **Impossible periods** for long-period comets, up to hundreds of millions of years and changing with the date.
3. **The dot left its ring** when the camera came very close, because dots are placed in 32-bit numbers.
4. **The camera stayed on an object** whose group had been switched off.
5. **Top-down ignored a new filter** while a dot was picked.
6. **A link to an object failed without a message.**
7. **Arrow keys jumped around** the search list, because groups were interleaved.
8. **An object could be stored as a body** when a view changed in the same frame.
9. **Taps could get the mouse's shorter reach** in browsers whose click event does not name the pointer. Not tried on a real iPhone.

### Browser suite

The full run on the reviewed code had 345 tests and took 42.7 minutes. All passed first time.

### Hardware

Intel UHD, 1600 × 900, Medium, GPU median in milliseconds on 2026-12-20, three runs each:

| View | Run 1 | Run 2 | Run 3 | Limit |
|---|---:|---:|---:|---:|
| `populations` (every dot, with the comets) | 13.94 | 13.77 | 13.94 | 16 |
| `overview` (no dots) | 12.52 | 12.49 | 12.79 | 16 |

Auto ended at Medium in all nine repeats of `populations`, `overview` and `exhibit-overview`. In the run before those, it had dropped to Low late in `populations` and in `exhibit-overview`, which draws no dots, with one reading of 70 ms there. The cause was not found, and it did not come back. Watch for it in the complete hardware suite, which was not repeated.

Finding the dot under a click takes about 45 ms on the development PC. The picked object's orbit line takes 0.2 ms, and only while the date moves.
