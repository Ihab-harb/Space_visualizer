---
title: The ten-step program
date: 2026-11-27
tags: [session, roadmap, program]
---

# The ten-step program

Back to [[Home]] · Before: [[2026-11-26-session-m2b5-chapters]] · Plan: [[2026-11-27-next-ten-steps]]

## Request
After M2b.5 was finished, the user said: "i want you to write an implementation plan for the next ten steps. after that is done start implementing each step after the other using the same method we have been following (subagent driven). and at 3:03 AM run a command that makes you continue working if you had stopped".

## What was done
- A one-shot check-in was scheduled in this session for 3:03 AM on 2026-11-27. If work has stopped, it reads [[2026-11-27-next-ten-steps]] and the active ledger, and continues. It lives only in this Claude session.
- The program plan [[2026-11-27-next-ten-steps]] was written. It replaces Steps 3 to 5 of [[2026-11-26-roadmap-next-five-steps]]. The ten steps: H1 performance; H2 carry-over; M2c.1 stylized data; M2c.2 Exhibit style; M2c.3 Exhibit staging; M3 design; M3.1 views and search; M3.2 major moons; M3.3 dwarf planets; M4.1 curated small bodies.
- The rulings for the program (P1 to P6) are in the plan. In short: each step gets its own spec and task plan when it starts; specs are on the builder's judgement; nothing is pushed without the user's "push"; branches stack locally from `m2b5-chapters`.
- The finish menu for `m2b5-chapters` was not answered; the branch is kept as is (Ruling P4).

## Per-step log
(Each step adds a line here when it finishes, with its session note if it has one.)
- **Step 1, H1 Performance:** implemented, nine tasks on `h1-performance`; Auto settles at Medium on the dev GPU; T4 to T6 met; T1 missed in the overview and T3 in the Sun view (the Sun in frame), T2 missed by 1 ms in Explore Exploded; H1 is complete: the whole-branch review, the fix wave and the scoped re-review are done; not pushed (pushed 2026-11-28 as PR #12). See [[2026-11-27-session-h1-performance]].
- **Step 2, H2 Carry-over:** resumed on 2026-11-29 on `h2-carry-over`. Tasks 1–11 are implemented. The 301-item ledger and hardware verification are recorded in [[2026-11-28-session-h2-carry-over]]. The earlier pause is recorded in [[2026-11-28-session-push-plans-pause]].
- **Steps 3 to 6:** plans ready, not started: [[2026-11-28-m2c1-stylized-data]], [[2026-11-28-m2c2-exhibit-style]], [[2026-11-28-m2c3-exhibit-staging]], [[2026-11-28-m3-0-foundations]]. Steps 7 to 10 are not planned. See [[2026-11-28-session-push-plans-pause]].

## Open for the user
1. Say "push" when the stack should go to GitHub: `m2b4b-fields` (PR #10), `m2b5-chapters`, then each finished step.
2. Read each step's spec ("My calls" and "Amended while building") as it finishes.
