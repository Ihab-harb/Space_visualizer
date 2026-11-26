---
title: M2b.5 Chapters and the mission timeline — Design Spec
date: 2026-11-26
status: written on the builder's judgement at the user's request; for the user to read
tags: [spec, m2b, explore, chapters]
---

# M2b.5 Chapters and the mission timeline — Design Spec

Back to [[Home]] · Follows [[2026-11-19-m2b4b-fields-and-aurora-design]] · Roadmap: [[2026-11-26-roadmap-next-five-steps]] (Step 2) · Handbook: [[Rules]], [[Methodology]]

## 1. Intent
M2 spec §8 promises "per-body chapters in the bottom bar that play themselves" and a "mission timeline". They are the last two M2b views. When they are done, M2b is complete.

**How this spec was made:** the user chose "use your judgement" for the spec (2026-11-26). Every design choice is the builder's call, marked *(my call)*, and §11 lists them for the user to check. Nothing is built before the user has read this spec and its plan.

**What a chapter is:** a short, self-playing story about one body. It moves the camera and Explore through views that already exist (Surface, Interior, Fields), with one caption at a time. It is the sael.net "self-playing chapters" idea, built from data the app already has.

## 2. Goals, non-goals, anti-goals
**Goals**
- Every body with a details file (the Sun, eight planets, the Moon) has chapters, built from its cited data.
- Up to five chapters per body, in this order: **Overview, Surface, Interior, Fields, Missions**. A chapter with nothing to show is left out.
- Chapters play by themselves and can be paused, resumed, stepped and jumped to. Any input in the scene pauses them.
- A **mission timeline**: the body's key missions on a time axis, each one cited. It opens from Explore, and the Missions chapter opens it too.
- They start from the normal view (a **Chapters** button in the bottom bar, or key **C**) and inside Explore (the chapter bar, or **C**).
- A link can open a chapter: `?target=<id>&chapter=<chapter>`.

**Non-goals**
- New data, new sources or pipeline changes. Chapters only show values that are already cited.
- Chapters that change the simulation time (for example, a jump to an eclipse). The Tour never changes time, and chapters follow it. *(my call; see §11)*
- Sound or narration.
- Hand-written stories per body.

**Anti-goals (a failure even if it works)**
- A caption with a number that has no citation.
- A caption sentence written by us that states a fact. Our own words only join cited values and quoted sentences.
- Chapters that fight the user: a scene drag, a key or a click that does not stop the playback at once.

## 3. Approaches
- **A. Chapters generated from the details data by a pure function (chosen).** `buildChapters` turns a body's catalogue facts and details file into chapters, beats and captions. Each caption is a list of parts: joining words, cited values and quoted sentences. It works for all ten bodies at once, and a test checks every caption of every committed details file.
- B. Hand-written chapter scripts per body (a curated JSON with quotes). Richer stories, but each sentence needs a source and a quote check. That is another pipeline, and ten bodies of curation work.
- C. A video-like timeline of the camera (keyframes). Cinematic, but brittle: every change to a view breaks the keyframes. It also cannot react to the date, the screen shape or the data.

The roadmap planned to split M2b.5 into the engine and then the content. With approach A, the content comes from the data, so there is **one section**. *(my call)*

## 4. Chapters and beats
A **chapter** has an id, a title and one or more **beats**. A beat sets one Explore scene (view, feature, layer, missions panel) and shows one caption.

| Chapter | When it is present | Beats |
|---|---|---|
| **Overview** | Always (if a caption can be made) | 1. Surface view, no feature. Caption: the drawer's narrative sentences (orbit, then gas or field), without the live distance. 2. Only for a body with a stated discovery (Uranus, Neptune): who found it, when and how. |
| **Surface** | The body has landmarks | Up to 3 beats, one for each of the top-ranked landmarks. Each beat selects the landmark (the camera turns to it). Caption: its name, then its quoted sentence. |
| **Interior** | The body has interior layers | 1. Exploded view. Caption: the layers from the outside in, each with its cited bound. 2. Half-section, with the innermost layer selected. Caption: its name, then its quoted composition sentence. If it has none, its cited extent. |
| **Fields** | Always | 1. Fields view. A dipole body shows its cited tilt and magnetopause rows. A body without a dipole shows its cited sentence ("No global magnetic field", or the Sun's and the Moon's note). 2. Only where an official sentence says the body has aurora: that sentence. |
| **Missions** | The body has missions | Up to 3 beats: the first mission, the first one that stayed (orbiter, lander, rover, probe or sample return), and the latest. Each beat opens the timeline with that mission marked. Caption: name, agency, type and launch date. |

**Caption rule (tested):** a caption is made of parts. A **value** part is a cited value. A **quote** part is a cited, quoted sentence, shown in quotation marks. A **text** part is joining words only. A text part never contains a digit. That is checked for every caption of every committed details file. A citation mark `[n]` follows each cited part. Two cited parts in a row from the same source share one mark, placed after the second.

**Beat length** *(my call)*: reading time at 3.3 words a second, plus 1.5 s when the view changes, plus a 1.5 s pause. It is clamped to 6–16 s.

## 5. Playing
- **Start:** the Chapters button in the bottom bar, or **C** with a body selected, opens Explore on that body and plays from Overview. In Explore, the bar's Play button or **C** starts or resumes the chapters.
- **While playing:** the cards (feature, layer, Fields) and the composition strip are hidden. The caption carries the beat. *(my call: playing is the cinematic mode; pausing gives back the full Explore with its cards.)* The camera drifts slowly around the body (1.5° a second), except under reduced motion and during a turn.
- **Pause:** the Pause button; **C**; any key (Esc only pauses); any pointer, wheel or touch input outside the chapter bar. A paused beat keeps its scene, so the user can look closer. The cards for that scene then show.
- **Resume:** Play continues the beat from where it stopped, and sets the beat's scene again.
- **Step:** Previous and Next go one beat back or on. A chapter's button in the list jumps to its first beat.
- **End:** after the last beat the chapters stop on it. Play then reads **Replay** and starts again from Overview.
- **Close:** ✕ on the bar ends the chapters; Explore stays open.
- **Leave:** leaving Explore, or choosing another body, ends the chapters.

## 6. The chapter bar
- It sits at the bottom of Explore, in the slot of the composition strip. Before the chapters start, it is one button: **▶ Play chapters** (key C).
- Once started, it has the caption (large, editorial type), the controls (Previous, Play or Pause, Next, ✕), the list of chapters with the current one marked, and a thin progress line for the beat. On a phone, the list becomes "2 / 5 · Interior".
- A citation in the caption pauses the chapters and opens the bar's own Sources list, with focus on that source.
- Accessibility: the bar is a region named "Chapters". The caption is a polite live region. The current chapter has `aria-current="step"`. The controls never pause the chapters by being clicked (they are marked `data-chapter-control`). C has `aria-keyshortcuts`.
- **On a phone, an open card or the missions panel hides the bar**, and they only show while paused. While playing, the bar stays, with its Pause button. Closing the card or panel brings the bar back. *(my call: the Fields sheet and the bar cannot share the bottom of a phone screen.)*
- On a wide screen, the missions panel sits above the bar.

## 7. The mission timeline
- A panel in Explore, opened by a **Missions** button next to the composition strip. It is open during the Missions chapter. Esc or ✕ closes it.
- A horizontal time axis runs from the first launch to the latest date, rounded to decades, with ticks every 10 years (every 20 for spans over 80 years). An ongoing mission runs to the present year and has an open end.
- One row per mission, in launch order. Each row shows a bar from launch to end (with an arrival mark), the name, the agency, the type and outcome tags, the dates and a citation. The panel has its own Sources list.
- The mission marked by the current beat is highlighted (`aria-current="true"`).
- When a beat opens it, focus does not move. When the user opens it, focus goes to ✕.

## 8. Links and keys
- `chapter=overview|surface|interior|fields|missions` with a valid `target` opens Explore paused on that chapter's first beat (`explore=1` is implied). A chapter the body does not have falls back to the first chapter. If `view=` is also given, the chapter wins.
- **C**: in Explore it plays or pauses the chapters (or starts them); outside Explore it starts them for the selected body. All the other keys keep their meaning, and while chapters play they also pause them.

## 9. Testing
- **Unit tests:** the chapter rules for each body kind (fixtures and all ten committed details files); the caption rule (cited parts, no digits in text parts, every source has a citation number); beat lengths; stepping; the store; the player with fake timers (advance, pause, resume, end, normalise); the interrupt; the timeline layout; the bar and the panel; keys; the URL; the camera drift.
- **End-to-end** (`e2e/chapters.spec.ts`): open by link, play, step, pause on a drag, pause on Esc, start from the bottom bar, the missions timeline, the auto-advance, and leaving mid-play.
- **Goldens:** four chapter views (Earth Overview, Mars Interior, Venus Missions, phone Mars Surface), each reviewed in the screenshot-and-refine loop.

## 10. Out of scope
Time jumps; per-body hand-written stories; sound; chapters for bodies without a details file; a timeline in the facts drawer (it keeps its list); chapters in Exhibit mode (M2c).

## 11. My calls, for the user to check
1. **One section, not two.** Chapters come from the data, so there is no content stage.
2. **No time jumps.** A chapter never changes the date. Time-based beats (eclipses, arrivals) could come later.
3. **Cards are hidden while playing** and come back on pause.
4. **Esc only pauses.** It does not also close something or leave Explore.
5. **Beat length** is 6 to 16 s, from the word count.
6. **Three landmarks and three missions** at most per chapter.
7. **The camera drifts** at 1.5° a second while playing.
8. **On a phone, an open card or the missions panel hides the bar**, and both wait until a pause.
9. **The bar's Sources list** is separate from the chart's, so a caption citation always has a target.

## 12. Amended while building
- **§4, the `none` Fields lead is a cited value, not a quote** (Ruling 1). "No global magnetic field" is our wording, so it is a `value` part with its source; only an `other` note, which is page text, stays a quote.
- **§7, the chart and the missions panel are exclusive** (Ruling 4). Opening one closes the other, because they overlap at the bottom of the screen.
- **§6, on a phone an open chart also hides the bar.** The spec named the card and the missions panel; the chart sits in the same place.
- **§5, on a phone the FeatureList and LayerList buttons are hidden while playing.** Only the bar shows; they come back on a pause.
- **§7, the layout module is `src/ui/explore/timelineLayout.ts`** (Ruling 3), not `missionTimeline.ts`, because Windows resolved `./MissionTimeline` to the `.ts` file.
- **§5, a missing or failed details file ends the session quietly** (Ruling 2). The idle Play button is then disabled.
- **§4, `keyMissions` takes the first mission, then the next mission of a staying type after it.** When the first mission already stayed (Earth: Sputnik 1), the second pick is the next one (Explorer 1). Kept.
- **§5, on a wide screen the "All features" list button stays while playing.** Only the phone hides it. Kept.
- **§4, the interior layer names are cited parts** (final review I2). Each name is cited by the layer's composition source, else its state source, else its bound's source; a layer with no source keeps a text name. A beat whose caption has no cited part is dropped.
- **§4, a repeated landmark quote is skipped** (final review M2). The Surface chapter takes the next landmark instead, still at most three beats.
- **§4, the Earth Fields caption names the dipole pole** (final review M1): "Dipole pole: 80.65° N, 72.68° W", not "Tilt: ...". The Missions caption and the panel tag show "sample return" (M3).
- **§6, the progress line does not jump on a pause.** It reads its start offset once and the CSS animation keeps its own time (Task 8).
