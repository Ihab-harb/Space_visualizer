---
title: M4.2 Exploded margin and older sections
date: 2026-12-18
tags: [session, m4, performance, review]
---

# M4.2 Exploded margin and older sections

The user said to continue after [[2026-12-16-session-m4-2-regression#Open for the user]]. Claude took items 1 to 3 in the order it had recommended. [[2026-12-18-m4-2-exploded-margin|Plan and results]]

## Result

- **Exploded** takes 13.12 ms at Medium, from 14.24 ms, against the 14 ms limit. Section takes 13.20 ms, from 13.92 ms. `f976cc9`
- **Saturn's rings** in Exhibit Studio no longer glare. `f976cc9`
- **Three bugs** from the older sections are fixed: the camera inside the Sun, the false accuracy warning and the cutaways of three-axis bodies. `8303f36`
- The Chapters button is now dimmed whenever it cannot be used, including with nothing selected.

## Reviewed views

![[Assets/m4-2-exploded-margin/studio-saturn.png|420]] ![[Assets/m4-2-exploded-margin/vesta-section.png|420]]

![[Assets/m4-2-exploded-margin/date-1969.png|420]] ![[Assets/m4-2-exploded-margin/date-1969-phone.png|200]]

![[Assets/m4-2-exploded-margin/earth-exploded.png|420]]

## Open for the user

- **GitHub. Done on December 19:** all branches are pushed. PRs #9 to #12 are still open. [[2026-12-19-session-push-and-docs]]

## Handoff

M4.2 is checked and meets its Medium GPU targets. M3.2 through M4.2 have now had a review outside the sessions that built them. H2, M2c and M3.0 were not part of it. Before a release, repeat the complete hardware suite once. The map questions for Ryugu and Itokawa stay on hold. No push, merge or pull request was made. The Obsidian settings edits were left alone.
