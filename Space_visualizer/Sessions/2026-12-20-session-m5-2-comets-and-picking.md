---
title: M5.2 Comets, names and picking
date: 2026-12-20
tags: [session, m5]
---

# M5.2 Comets, names and picking

Follows [[2026-12-19-session-push-and-docs]].

## Request

"go ahead, push both branches and start M5.2". Claude had described M5.2 as the comets, then names and search, to find and click a single dot.

## Push

`moon-date-range` (`4b56a38`) and `m5-1-populations` (`ca3586d`) are on GitHub and match the local branches. No PR was opened.

## Built

Design: [[2026-12-20-m5-2-comets-and-picking-design]]. Results, the solver bug and the review: [[2026-12-20-m5-2-comets-and-picking#Execution record]].

- **1,168 comets** with a fresh ellipse every two years.
- **Click a dot** for its name, orbit, facts and sources. **Centre view** and **Follow** work on it.
- **Search** by name or number among all 100,695 objects.
- **Links** with `obj=` and JPL's number.

## Reviewed views

![[Assets/m5-2/18f-object.png|420]] ![[Assets/m5-2/18g-object-comet.png|420]]

![[Assets/m5-2/18e-comets.png|420]] ![[Assets/m5-2/18h-phone-object.png|200]]

## Open for the user

1. **Pushing** `m5-2-comets-and-picking`: done on December 22.
2. **Merging** PRs #9 to #12, and PRs for the later branches.
3. **The calls** in §8 of the M5 and M5.2 specs, for the user to check.

## Handoff

M5.2 is complete on `m5-2-comets-and-picking`, which was pushed on December 22. Repeat the complete hardware suite before a release. The design spec puts spacecraft and missions next (M6). Try a tap on a dot on a real iPhone.

## Documentation check, December 22

The user: "make sure the documenation is up to date". Every document that mentions the populations was checked against the code and data. Corrected:

- The browser test count in [[Start here]] (345, not 334).
- The "Using the app" table in `docs/SETUP.md`: populations, clicking a dot, `obj=` links and searching for an asteroid or comet.
- The comet orbits and checks in [[JPL Horizons]], and the JPL page link in [[JPL Small-Body Database]].
- The picked object in the store table of [[state]] and in [[Structure]].
- A link from the M5 spec to the M5.2 spec, and the download size in a test comment.

The sources register gave only a new date when regenerated, so it was left as it was. The links in the vault all resolve, apart from the sample in `Welcome.md`.
