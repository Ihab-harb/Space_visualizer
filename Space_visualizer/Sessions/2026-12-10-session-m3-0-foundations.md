---
title: M3.0 foundations publication
date: 2026-12-10
tags: [session, m3, ephemeris]
---

# M3.0 foundations publication

All eighteen M3 tables and their paired Horizons checks are published on the local foundations branch. They cover JD 2378499.5 through 2470172.5 TDB and occupy 7,560,495 bytes. All eighteen meet the planned accuracy limits. [[0013-moon-and-dwarf-planet-positions#Published measurements|Published measurements]]

The production generator reproduced the measured Deimos, Europa and Ganymede candidates with matching SHA-256 hashes. Their largest position errors were 6.272418, 99.125352 and 300.042077 km. Phobos uses its 2,438,099-byte allowance and measured 4.667469 km against 5 km. The largest paired-segment jump for each of these four bodies was below twice its distance target. [[2026-12-10-session-m3-validation]]

The runtime reads the new tables, evaluates positions and draws a sampled orbit across one satellite period. Tests cover the model identifier, reference mismatches, boundary selection, range and path. The data test checks all eighteen body IDs, replays the saved samples and worst positions, and enforces each size allowance.

A second offline generation of all eighteen bodies reproduced all 36 table and check files byte for byte in about 4 minutes 15 seconds.

The final publication run passed 1,965 unit tests, typecheck, the production build and all nine app browser tests. Suppressing the Phobos pair in the test directory listings made the completeness check fail on 17 of 18. The previous renderer run passed 81 app, interface and golden checks. Its separate Sun close-up GPU test settled at Low on both M2 and M3. [[2026-12-10-session-m3-validation#Camera precision and GPU checks|GPU measurements]]

The next program step is M3.1. Its views, search index and layers use the ten existing catalogue bodies. M3.2 adds the major moons to the app and M3.3 adds the dwarf planets. [[2026-11-27-next-ten-steps]]
