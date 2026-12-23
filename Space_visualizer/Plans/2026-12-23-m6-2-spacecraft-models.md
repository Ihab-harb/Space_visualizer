---
title: M6.2 Spacecraft close-up models
date: 2026-12-23
tags: [plan, m6]
---

# M6.2 Spacecraft close-up models

Spec: [[2026-12-22-m6-spacecraft-design#6. What people see]]. Branch `m6-2-spacecraft-models`, from `neptune-north-fill`. Built in one session, task by task, then reviewed as a whole.

**Goal:** come close to any of the seven spacecraft and see NASA's own 3D model of it, at real size.

**Architecture:** a builder turns NASA's files into one small file per spacecraft, in metres, with its antenna (or its Sun shield) along +Z. The marker stays for every distance where the model would be smaller than the marker. The model file loads when its spacecraft is first seen from near enough. A **Close-up** button takes the camera there, because the way from a planet view to 20 m is far too long to scroll.

## Models

All from [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources), at commit `11ebb4e`. Sizes measured in the files:

| Spacecraft | NASA model | Measured | Published | Source |
|---|---|---:|---:|---|
| Voyager 1 and 2 | Voyager Probe (B) | dish 3.81 m | 3.7 m | NASA Science, Voyager spacecraft |
| Cassini | Cassini-Huygens (A) | dish 4.00 m | 4 m | JPL press kit |
| Juno | Juno (A) | span 20.1 m | 20 m | NASA Science, Juno |
| Parker Solar Probe | Parker Solar Probe | shield 2.25 m | 2.3 m | NSSDCA |
| Webb | James Webb Space Telescope (B) | sunshield 21.0 m | 21.197 m | NASA Science, Webb's sunshield |
| New Horizons | three 3D printing parts | dish 2.10 m at 1/20 scale | 2.1 m | NSSDCA |

The parts of New Horizons fit by NASA's assembly sheet. They come without colours, so its colours are illustrative.

**Not used:** Voyager (A), Cassini (B) and Juno (B) are simpler. Cassini Assembly has 454,000 triangles. Webb (A) has 494,000 and a panel that floats free.

## Rules

- Each size stays within 5% of the published one, or the build stops.
- All model files together at most 5 MB. No model file at the start of the app.
- Medium stays below 14 ms median GPU time in a close-up.
- Horizons gives no orientation. The antenna faces Earth, and the shields of Parker and Webb face the Sun. The card says that this is illustrative.
- Cassini carries Huygens until 24 December 2004, when NASA says it was released.

**Review focus**

- A model file that fails: the marker stays, and the card says so.
- Close-up on a date without a position, or while the path or model loads.
- Playing time fast in a close-up: no shaking, the model stays in the middle.
- A spacecraft in a planet's shadow is dark.
- Explore, Exhibit and other lit objects do not change when the spacecraft's light comes and goes.

## Tasks

- [x] **1. Files.** `pipeline/reference/spacecraft-models.json` (NASA files with their digests, sizes with exact quotes), `pipeline/scripts/buildSpacecraftModels.ts` (`npm run spacecraft:models`), output in `public/data/solar-system/spacecraft/models/`. `mission.model` in the schema and the spacecraft index. Tests: committed files against their digests, sizes within 5%, total size.
- [x] **2. Core.** `src/core/spacecraft/facing.ts`: the orientation from the craft, its target and a reference direction. `closeView` in `view.ts`: distance and a sunlit side. Tests for both.
- [x] **3. Scene.** `src/scene/spacecraft/CraftModel.tsx`: loading, light, shadow, the change from marker to model, Huygens.
- [x] **4. Interface.** Close-up button, model note and sources on the card. Browser tests.
- [x] **5. Checks.** Reviewed screenshots, GPU view, full browser suite, review.
- [x] **6. Close.** Documents and source register.

## Execution record

Built on 2026-12-23 on `m6-2-spacecraft-models`. Changes to the design are in [[2026-12-22-m6-spacecraft-design#11. Amendments while building M6.2|§11 of the spec]]. Sizes and files are in [[NASA 3D Resources#Sizes]].

### What went wrong on the way

1. **The first close-ups were framed badly.** The card covered the spacecraft, its label and orbit lines crossed it, and Webb showed only its shield. The camera now uses the free part of the screen, the lines step aside, and Webb is seen from behind its shield.
2. **The card kept saying "Loading the 3D model…"** when someone left before the file arrived. Found in the review, with a browser test that failed first.
3. **The wheel could reach the inside of a model.** The camera now stops one metre outside it.

### Checks

- 2,539 unit tests pass. The typecheck is clean.
- Reviewed screenshots: all seven at High, three at Medium, six on a phone, Juno in Exhibit style, and Cassini in Saturn's shadow on 15 September 2006. There the Sun's light is out and a faint illustrative glow remains.

### Speed

Intel UHD, 1600 × 900, GPU median on 2026-12-23. Juno in front of Jupiter:

| View | High | Medium | Low |
|---|---:|---:|---:|
| `close-up` | 64.64 ms | 10.18 ms | 7.01 ms |

Auto settles at Medium. The `spacecraft` view read 14.06 ms at Medium once. Three runs in turn gave 13.87 to 13.97 ms for M6.1 and 13.88 to 13.99 ms for this version, so M6.2 does not slow it. It has almost no room left under the 14 ms limit.

### Browser suite

The full run had 360 tests and took 48.2 minutes. 359 passed. The other, the open Layers panel at 1280 × 720, measured the drawer one frame before it took its final height (34 px, then 206 px). M6.2 does not touch that code. The test now waits, and it passes. The full suite was not repeated, because only that test changed.
