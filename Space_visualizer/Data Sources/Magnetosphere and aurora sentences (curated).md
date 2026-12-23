---
title: Magnetosphere and aurora sentences (curated)
publisher: NASA, ESA
url: https://science.nasa.gov/
used-for: [magnetopause distances, aurora sentences, auroral latitude, Mars crustal-field note]
tags: [data-source]
---

# Magnetosphere and aurora sentences (curated)

Back to [[Home]] · Plan: [[2026-11-19-m2b4b-fields-and-aurora]] · Spec: [[2026-11-19-m2b4b-fields-and-aurora-design]]

- **Publisher:** NASA science, mission and image pages, and ESA pages (the official hosts in `OFFICIAL_HOSTS`).
- **Used for:** the Fields view in Explore (M2b.4b): where the magnetopause is drawn, which planets get aurora, Earth's oval latitude, and the Mars note on its card. The dipole strength, tilt, offset and surface field still come from the [[NSSDCA Planet Fact Sheets]].
- **Where the values live:** `pipeline/reference/fields.json`, described in `pipeline/reference/README.md` ("Fields").
- **The quote rule:** every value keeps the exact sentence it came from, copied by script from the fetched page. The build fails if the sentence is not on the page, is shorter than 6 words, or does not contain the recorded number in its unit (radii as "N radii" or "N to M times the radius of …"; km with number words one to twenty and "million"; degrees next to "degree" or "°"). No research papers.
- **Conversion:** the upper value of a range is the drawn nose distance (`noseRadii`). A km quote is divided by the field's own model radius from the fact sheet (Jupiter 71,398 km). The card shows the quote's own form.
- **Verified by:** `verifyFields` in `pipeline/sources/fields.ts`.
- **Licence:** NASA public domain (NASA media usage guidelines); ESA text quoted with attribution (ESA terms of use).
- **Accuracy / caveats:** a magnetopause distance changes with the solar wind; the sources give a typical range. Only the nose distance is data; the drawn shape is illustrative. The card's "not stated" means no allowed page gives the value.
- **How it is refreshed:** `npm run data` fetches each page to `pipeline/raw/ref-<sourceId>.html`; `npm run data:offline` uses the cache.
- **Built by:** `pipeline/build/buildDetails.ts` into the `fields` block of each details file.

## Pages used

### Magnetopause
- **Earth.** "Earth's Magnetosphere" (NASA image article): https://www.nasa.gov/image-article/earths-magnetosphere/ (`nasa-image-earths-magnetosphere`)
  - Sentence: "The solar wind compresses its sunward side to a distance of only 6 to 10 times the radius of the Earth."
  - Values: from 6, to 10, unit radii; nose 10 radii.
- **Jupiter.** "Voyager Mission Fact Sheet" (NASA Science): https://science.nasa.gov/mission/voyager/fact-sheet/ (`nasa-voyager-fact-sheet`)
  - Sentence: "These particles and fields comprise the jovian magnetosphere, or magnetic environment, which extends three to seven million kilometers toward the Sun, and stretches in a windsock shape at least as far as Saturn's orbit -- a distance of 750 million kilometers (460 million miles)."
  - Values: from 3,000,000, to 7,000,000, unit km; nose 98.041962 radii (7,000,000 ÷ 71,398 km).

### Aurora
- **Earth.** "Facts About Earth" (NASA Science): https://science.nasa.gov/earth/facts/ (registered as `nasa-science-earth`; `fields.json` names it `nasa-science-earth-facts`, aliased by URL)
  - Sentence: "These air molecules then begin to glow and cause aurorae, or the northern and southern lights."
- **Jupiter.** "Jupiter Facts" (NASA Science): https://science.nasa.gov/jupiter/facts/ (`nasa-science-jupiter-facts`)
  - Sentence: "Jupiter's magnetic field also causes some of the solar system's most spectacular aurorae at the planet's poles."
- **Saturn.** "Saturn Facts" (NASA Science): https://science.nasa.gov/saturn/facts/ (`nasa-science-saturn-facts`)
  - Sentence: "Cassini showed that at least some of Saturn's aurorae are like Jupiter's and are largely unaffected by the solar wind."
- **Uranus.** "Uranus Facts" (NASA Science): https://science.nasa.gov/uranus/facts/ (`nasa-science-uranus-facts`)
  - Sentence: "Uranus has auroras, but they are not in line with the poles like they are on Earth, Jupiter, and Saturn."
- **Neptune.** "NASA's Webb Captures Neptune's Auroras For First Time" (NASA Science): https://science.nasa.gov/missions/webb/nasas-webb-captures-neptunes-auroras-for-first-time/ (`nasa-webb-neptune-auroras`)
  - Sentence: "For the first time, NASA’s James Webb Space Telescope has captured bright auroral activity on Neptune."

### Auroral latitude
- **Earth.** "Origin of high-latitude auroras revealed" (ESA): https://www.esa.int/Science_Exploration/Space_Science/Cluster/Origin_of_high-latitude_auroras_revealed (`esa-cluster-high-latitude-auroras`)
  - Sentence: "Normally, the main region for this impressive display is the ‘auroral oval’, which lies at around 65–70 degrees north or south of the equator, encircling the polar caps."
  - Values: from 65, to 70 degrees. Ruling: the oval is drawn at that latitude about the magnetic pole, which is what "encircling the polar caps" describes; the card quotes the sentence as written.
- Jupiter, Saturn, Uranus and Neptune: no page states a latitude. Their ovals are drawn at an illustrative 70 degrees, and the card says "position illustrative".

### Mars note
- **Mars.** "Crustal fields on Mars" (ESA Mars Express): https://sci.esa.int/web/mars-express/-/58555-crustal-fields-on-mars (`esa-mars-express-crustal-fields`)
  - Sentence: "Mars has no global magnetic field, but does have many pockets of strong magnetism locked up in its crust, as indicated in this map, based on measurements made with NASA's Mars Global Surveyor (MGS)."

## Sentences considered and dropped
- **Earth, NASA Science "Magnetospheres"** (https://science.nasa.gov/heliophysics/focus-areas/magnetosphere-ionosphere/): "about six to 10 times the radius of the Earth". The same values, but in words; kept as a second choice.
- **Jupiter, NASA Science Jupiter facts:** "It balloons 600,000 to 2 million miles (1 to 3 million kilometers) toward the Sun (seven to 21 times the diameter of Jupiter itself) …". It disagrees with the Voyager sheet, and the ranges do not overlap. The user chose the recommendation, the Voyager sheet (2026-11-19: "go with your recommendation on these and continue").
- **Saturn, NASA "Saturn's Magnetosphere"** (https://science.nasa.gov/resource/saturns-magnetosphere/): the bow shock "between 20 and 35 times Saturn's radius". The bow shock is not the magnetopause.
- **Uranus, NTRS abstract "Magnetic fields at Uranus"** (https://ntrs.nasa.gov/citations/19860059520): "a magnetopause at 18.0 UR". A research paper.
- **Mercury and Neptune:** only NASA technical reports and papers (for example NASA TM 86114, Mercury 1.45 R). Not allowed for field sentences; the rule stays (the user, same answer).
- **Saturn, second choice, NASA Cassini "Saturn's Magnetosphere"** (https://science.nasa.gov/mission/cassini/science/magnetosphere/): "For example, Cassini's cameras took images of auroras formed by charged particles slamming into the planet's upper atmosphere." Kept as a second choice.
- **Neptune, the Voyager sheet:** "The spacecraft also detected auroras, but much weaker than those on Earth and other planets." Its subject is unclear on its own. The Webb page also says "Instead of being confined to the planet’s northern and southern poles, Neptune’s auroras are located at the planet’s geographic mid-latitudes"; that agrees with ovals about a 47° tilted axis, but is not used.
- **Mercury, ESA's BepiColombo MIXS page:** an "auroral zone" the instrument aims to confirm. An aim, not a finding, so Mercury gets no aurora.
- **Mars:** two JPL pages on crustal magnetism refused the script (HTTP 403) and were not used.

## Tilt conventions (not shown as quotes)
The fact sheets' "Longitude of tilt" is read with a per-body convention (`TILT_CONVENTION` in `src/core/fields/dipole.ts`). The pages behind it, from the research log in the plan:
- **Jupiter, west:** NASA SPDF Voyager magnetometer page (https://spdf.gsfc.nasa.gov/pub/data/voyager/documents/vgrmag_website/planetary.html): "Longitude for standard System III is measured west."
- **Neptune, east:** NTRS abstract "The magnetic field of Neptune" (https://ntrs.nasa.gov/citations/19920029286): "tilted by 47 deg toward 72 deg west longitude", which is 288° east.
- **Uranus, east, southern end:** from the Q3 coefficients in JPL Publication 15-7 (NTRS 20160009378, Table 3). No page states it in words; the derivation is in the plan. These pages fix a reading of a fact-sheet value; no number on screen is quoted from them.
