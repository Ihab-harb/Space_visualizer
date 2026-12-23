---
title: Session — M6.2 spacecraft models
date: 2026-12-23
tags: [session, m6]
---

# Session: M6.2 spacecraft models

Back to [[Home]]

## Request

"Go ahead". It answered two questions from the M6.1 report: fill Neptune's far north, and push `m6-spacecraft` and start M6.2.

## Done

- **Push.** `m6-spacecraft` (`77f7f16`) is on GitHub. No PR was opened.
- **Neptune's far north** takes the colour of the nearest mapped latitude, labelled illustrative. Branch `neptune-north-fill`.
- **M6.2.** A **Close-up** button shows NASA's 3D model of each of the seven spacecraft. Branch `m6-2-spacecraft-models`, from `neptune-north-fill`. [[2026-12-23-m6-2-spacecraft-models#Execution record|Results]] · [[NASA 3D Resources]]

## Reviewed views

- Voyager 1 at Jupiter: ![[20a-voyager-1.png]]
- Voyager 2 at Neptune: ![[20b-voyager-2.png]]
- Cassini with Huygens at Saturn: ![[20c-cassini.png]]
- New Horizons with Pluto and Charon: ![[20d-new-horizons.png]]
- Juno before Jupiter: ![[20e-juno.png]]
- Parker Solar Probe: ![[20f-parker.png]]
- Webb: ![[20g-webb.png]]
- Juno on a phone: ![[20h-phone-juno.png]]

## Open for the user

- **Webb's sunshield** is about 9% too narrow in NASA's model. The app draws the model as NASA made it.
- **`populations` at Medium** and Auto's drop to Low. [[2026-12-22-m6-1-spacecraft-paths#Speed]]
- **Uranus's far south** keeps its raw map outside Explore. Only Neptune was approved.
- The complete hardware suite and a tap test on a real iPhone before a release.
- Merging PRs #9 to #12, and PRs for the later branches.

## Handoff

M6 is finished. `neptune-north-fill` and `m6-2-spacecraft-models` are committed and not pushed. In the roadmap M7, deploy and scale, comes next. It starts with a design discussion.
