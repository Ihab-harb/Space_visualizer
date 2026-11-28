---
title: M2b.4b fields and aurora
date: 2026-11-19
tags: [session, m2b, fields]
---

# M2b.4b fields and aurora

Back to [[Home]] · Plan: [[2026-11-19-m2b4b-fields-and-aurora]] · Spec: [[2026-11-19-m2b4b-fields-and-aurora-design]]

The user asked to read the project vault, code and attached documentation, then continue with the next planned step. That started Task 1 of M2b.4b on `m2b4b-fields`, branched from `m2b4a-pins`.

Task 1 added body-fixed dipole axes, illustrative dipole lines, auroral ovals and a flaring magnetopause in `src/core/fields`. The geometry uses the same frame as the surface pins. All 1,277 unit tests and typecheck passed. The reviewed work is in `3042ea3`.

Task 2 starts with official sources for magnetopause distances and aurora. It also verifies the provisional tilt longitude conventions for Jupiter, Uranus and Neptune.

## Review of Task 1 and its fixes

The user asked for a review of the changes in the latest task, M2b.4b. The review covered only this branch's own work: `3042ea3` and the uncommitted vault notes. It found six points.

Then the user asked: "make all the necessary fixes for the changed code, then start the planning for the next task".

- Field-line feet and auroral ovals now sit on the flattened surface, not the unit sphere.
- A tilt with no stated direction, or with no known longitude convention, now draws nothing instead of a guess.
- A cited dipole pole is used for any body.
- The magnetopause radius is symmetric in angle. A new inverse lets the mesh stop its tail at a set length.
- A line at L = 1 gives no points.
- Neptune's tilt convention is still open for Task 2. Its sheet says "288 degrees (IAU convention)", which does not say east or west.
- The centred dipole stays, as the spec says. Task 6's card will say the offset is not drawn.

The rulings are in the plan's Execution record ("Task 1 — branch review fixes"). 1,286 unit tests pass and typecheck is clean. The fixes were then committed as `a6da946`.

## Task 2 planning: the research step

The user chose Task 2 as the next task. Its Step 1 research is done and logged in the plan ("Task 2 — Step 1 research"). The plan's Task 2 steps now include what it found. No Task 2 code is written yet.

- Jupiter's tilt longitude is west and Neptune's is east, both confirmed from NASA pages.
- Uranus's 53.6° names the axis end in the southern hemisphere. This follows from the model's coefficients in a JPL report. The current code draws Uranus's axis mirrored, and Task 2 fixes it.
- Earth has a quoted magnetopause distance (6 to 10 Earth radii) and oval latitude (65–70 degrees). Jupiter has a distance sentence. Earth, Jupiter, Saturn, Uranus and Neptune have aurora sentences. Mars has a crustal-field sentence.

### Open for the user (answered below)
1. **Jupiter's distance.** Two NASA pages disagree: the Voyager fact sheet says "three to seven million kilometers", NASA Science says "1 to 3 million kilometers". The recommendation is the Voyager sheet.
2. **Missing distances.** No NASA or ESA web page gives a magnetopause distance for Saturn, Uranus, Neptune or Mercury. Only NASA technical reports and paper abstracts do. Keep the rule, so these bodies get no magnetopause, or allow those reports for this one number?
3. **Today's tilt direction for Uranus and Neptune.** Their longitudes are fixed at the Voyager flybys. The rotation periods are not known well enough to say where the tilt points today. The card could say "tilt direction as at the Voyager 2 flyby".

The user answered the three questions: "go with your recommendation on these and continue". So: the Voyager sheet for Jupiter; no magnetopause where no NASA or ESA page states one; "direction as at the Voyager 2 flyby" on the Uranus and Neptune cards.

## The build: Tasks 2 to 8 (2026-11-19 to 2026-11-20)
Subagent-driven, as before: a fresh implementer and a fresh reviewer per task. Tasks 3 and 5 needed one fix round each. Every ruling and deferred minor is in the plan's Execution record.
1. Task 2 (`9e83518`): the curated `fields.json`, quote checks that read number words, and a `fields` block in every details file. Uranus's axis now points the right way.
2. Task 3 (`43401c5`, `3805063`): the Fields view, key 4 and `view=fields`. The fix: Surface-only lines no longer show on Fields.
3. Task 4 (`42b5a3a`): Fields opens like Surface, and the camera steps back to fit the magnetosphere.
4. Task 5 (`a6499ee`, `9dbd79b`): field lines, flowing particles, the magnetopause and the aurora. The fix: nothing is rebuilt every frame while time plays fast.
5. Task 6 (`86932e8`): the Fields tab, its card (every number cited) and the two illustrative labels.
6. Task 7 (`d5b707a`): end-to-end tests, four golden views (`Assets/m2b4b/`) and the tuned look.
7. Task 8: these notes.

Tests at the end: 1,375 unit tests in 131 files, typecheck clean, `npm run data:offline` clean; the focused end-to-end set passed 128 of 128 in one run.

## Open for the user
1. ~~**The Fields framing.**~~ Done in the final fix wave (2026-11-20): a side-on entry, a 12-radii frame cap, a fit on both axes, a zoom-in to the surface and the phone inset. Look at the new goldens `9` to `9d` in `Assets/m2b4b/`.
2. **Four planets have no magnetopause** (Mercury, Saturn, Uranus, Neptune): no NASA or ESA web page states the distance. They draw their three inner shells only.
3. **Uranus's tilt direction** comes from the model's coefficients in a JPL report, not from a sentence. The derivation is in the plan's research log.
4. **Check the Fields view on a real GPU.** It was checked on SwiftShader only.
5. Read the spec's calls (§11) and "Amended while building" (§12).

## State
- Branch `m2b4b-fields` (from `m2b4a-pins`), all eight tasks committed and review-clean. Not pushed; no PR.
- The whole-branch review is done (verdict: with fixes). The fix wave is committed (see "Final review fix wave" below). Next: a scoped re-review, then push and a PR stacked on `m2b4a-pins` when the user asks. The ledger `.superpowers/sdd/2026-11-19-m2b4b-fields-and-aurora/` is kept until then; its rulings and minors are already in the plan and in [[2026-10-05-m2a1-carry-over]] ("From M2b.4b").

## Final review fix wave (2026-11-20)
- The whole-branch review asked for two Important fixes and eight minors. All are fixed; the details are in the plan's "Final review fix wave".
- **Sources list:** the Fields card now lists every source it cites. Before, the sentence sources were missing, and four bodies had no list.
- **Framing:** choosing Fields turns the Sun to the side. The frame is capped at 12 radii, fits both ways, and on a phone sits above the card. Zoom-in reaches the surface; zoom-out shows Jupiter's whole field.
- **One change from the fix list:** the phone fit compares the free area's width and height, not their product. The product halved the field on a phone.
- **Left for later (in the carry-over note):** the Explore `ready` gate needs interior layers; two exact quotes that read oddly alone; Jupiter's tilt row does not say "west".
- Tests: 1,405 unit tests in 131 files, typecheck clean; the focused end-to-end set: 128 of 128 passed in one run (17.6 min).
