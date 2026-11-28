---
title: Progress check and the next five steps
date: 2026-11-26
tags: [session, roadmap]
---

# Progress check and the next five steps

Back to [[Home]] · Roadmap: [[2026-11-26-roadmap-next-five-steps]] · Before: [[2026-11-19-session-m2b4b-fields]] · Next: [[2026-11-26-session-m2b5-chapters]]

## Request
The user asked: "check our current progress in the project and create the plan for the next 5 steps". No code was written.

## What the check found
- PRs #1 to #8 are merged into `main`. PR #9 (M2b.4a) is open against `main`, and its branch is fully pushed.
- M2b.4b is finished on `m2b4b-fields`. The whole-branch review, the fix wave and the scoped re-review are done (`858fa87`). It is not pushed and has no PR.
- Some vault status lines were behind. They still said the M2b.4b review or re-review was "to do". They are fixed in [[Start here]], [[Home]], the M2b.4b plan and [[2026-10-05-m2a1-carry-over]].
- M2b.5 (chapters) is the last M2b section. The "mission timeline" view from M2 spec §8 is not built yet. The roadmap puts it into M2b.5.

## The plan
[[2026-11-26-roadmap-next-five-steps]]:
1. Close M2b.4: push, open PR #10 stacked on #9, then merge both into `main`.
2. M2b.5, chapters and the mission timeline (likely split into 5a and 5b).
3. M2 hardening: performance and a triage of the carry-over.
4. M2c, Exhibit mode (split into stylized bodies, then staging).
5. M3 design: moons and dwarf planets (spec and split only).

## The M2b.5 implementation plan
The user then said: "what i mean with writing the plan is to prepare an implementation plan". Asked which work and how to settle the design, the user chose **M2b.5 chapters** and **"use your judgement"** for the spec.
- Spec: [[2026-11-26-m2b5-chapters-design]]. Chapters are built by a pure function from each body's cited details. Up to five chapters (Overview, Surface, Interior, Fields, Missions), one caption a beat, with no new data. The builder's calls are in §11.
- Plan: [[2026-11-26-m2b5-chapters]]. Nine tasks: the model, the store, the mission timeline, the player, the bar, the entry points (key C, a Chapters button, `chapter=`), the camera drift, end-to-end tests and goldens, and the docs.
- The roadmap's split into 5a and 5b is dropped, because the content comes from the data.

## Open for the user
1. Approve or reorder the five steps. Should Step 3 (hardening) come before M2c, as recommended?
2. Say "push" to start Step 1.
3. Is there a machine with a discrete GPU for the Step 3 measurements?
4. Read the M2b.5 spec (§11 calls) and plan, and choose subagent-driven or native execution. **Done:** the user chose to start ("start the implementation"), executed subagent-driven. See [[2026-11-26-session-m2b5-chapters]].

## State at the end
- Branch `m2b4b-fields`. This session's vault edits are not committed.
