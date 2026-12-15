import type { Body, SourcedValue } from '../../src/core/catalog/schema';
import { cellText, parseHtml } from '../lib/html';
import quotes from '../reference/dwarf-facts.json' with { type: 'json' };
import { sheetText } from './nssdcPlanetSheet';
import { pageText, quoteOnPage } from './quotedReference';
import { planetSheetSpec } from './registry';

type Facts = Body['facts'];
const cite = (sourceId: string) => (value: number | boolean, note?: string): SourcedValue =>
  note ? { value, sourceId, note } : { value, sourceId };

function numberIn(text: string, pattern: RegExp, label: string): number {
  const match = pattern.exec(text);
  if (!match) throw new Error('Missing or malformed ' + label + ' in "' + text + '"');
  const value = Number(match[1]!.replace(/,/g, ''));
  if (!Number.isFinite(value)) throw new Error('Invalid number in ' + label);
  return value;
}

const scalar = /^(-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)$/;
const scaled = (value: number, factor: number) => Number((value * factor).toPrecision(12));

/** Preserve the superscripts in row names so a changed unit or order of magnitude fails the build. */
export function plutoFacts(html: string): { pluto: Facts; charon: Facts } {
  const doc = parseHtml(html);
  const fact = cite(planetSheetSpec('pluto', 'Pluto').id);
  const rows = new Map<string, string>();
  for (const table of doc.querySelectorAll('table')) {
    const [header, ...data] = table.querySelectorAll('tr');
    const column = header?.querySelectorAll('th,td').findIndex(c => cellText(c) === 'Pluto') ?? -1;
    if (column < 1) continue;
    for (const row of data) {
      const cells = row.querySelectorAll('th,td');
      if (cells[0] && cells[column]) rows.set(sheetText(cells[0].innerHTML).trim(), cellText(cells[column]));
    }
  }
  const p = (name: string, multiplier = 1, note?: string) =>
    fact(scaled(numberIn(rows.get(name) ?? '', scalar, name), multiplier), note);
  const rings = rows.get('Planetary ring system');
  if (rings !== 'Yes' && rings !== 'No') throw new Error('Missing Pluto ring system row');
  const pluto: Facts = {
    massKg: p('Mass (10²⁴ kg)', 1e24), meanRadiusKm: p('Volumetric mean radius (km)'),
    densityKgM3: p('Mean density (kg/m³)'), surfaceGravityMS2: p('Surface Gravity (mean) (m/s²)'),
    escapeVelocityKmS: p('Escape velocity (km/s)'), geometricAlbedo: p('Geometric albedo'),
    moonCount: p('Number of natural satellites'), hasRingSystem: fact(rings === 'Yes'),
    orbitalPeriodDays: p('Sidereal orbit period (days)'), perihelionKm: p('Perihelion (10⁶ km)', 1e6),
    aphelionKm: p('Aphelion (10⁶ km)', 1e6), meanOrbitalVelocityKmS: p('Mean orbital velocity (km/s)'),
    orbitalInclinationDeg: p('Orbit inclination (deg)'), orbitalEccentricity: p('Orbit eccentricity'),
    siderealRotationHours: p('Sidereal rotation period (hrs)', 1, 'The negative sign indicates retrograde rotation.'),
    lengthOfDayHours: p('Length of day (hrs)'), obliquityDeg: p('Obliquity to orbit (deg)'),
  };

  const block = /<h2>\s*Charon \(P1\)\s*<\/h2>\s*<pre>([\s\S]*?)<\/pre>/i.exec(html);
  if (!block) throw new Error('Missing Charon section on Pluto sheet');
  const lines = sheetText(block[1]!).split('\n').map(line => line.trim());
  const c = (label: string, multiplier = 1, note?: string) => {
    const line = lines.find(s => s.startsWith(label + ' '));
    return fact(scaled(numberIn(line?.slice(label.length).trim() ?? '', scalar, label), multiplier), note);
  };
  const charon: Facts = {
    meanDistanceFromParentKm: c('Mean distance from Pluto (km)'),
    orbitalPeriodDays: c('Sidereal orbit period (days)'), siderealRotationHours: c('Sidereal rotation period (days)', 24),
    orbitalInclinationDeg: c('Orbital inclination to Pluto (deg)', 1, 'Relative to Pluto.'),
    orbitalEccentricity: c('Orbital eccentricity'), massKg: c('Mass (10²¹ kg)', 1e21),
    densityKgM3: c('Mean density (kg/m³)'), surfaceGravityMS2: c('Surface gravity (m/s²)'),
    escapeVelocityKmS: c('Escape velocity (km/s)'), geometricAlbedo: c('Geometric Albedo'),
  };
  return { pluto, charon };
}

/** The asteroid sheet has a two-row header. The first and last cells each span two columns. */
export function asteroidFacts(html: string): { ceres: Facts; vesta: Facts } {
  const fact = cite(planetSheetSpec('asteroid', 'Asteroid').id);
  const date = /Orbit values for epoch JD [\d.]+ \((\d{4}-\d{2}-\d{2})\)/.exec(sheetText(html));
  if (!date) throw new Error('Missing asteroid orbit epoch');
  const epoch = 'NSSDCA orbit for ' + date[1] + '.';
  const rows = parseHtml(html).querySelectorAll('tr');
  const headings = (i: number) => rows[i]?.querySelectorAll('th').map(c => sheetText(c.innerHTML).trim()).join('|');
  if (headings(0) !== 'Asteroid|Diameter|~Mass|Rotation|Orbital|Spectral|Semi-major|Orbital|Orbital|Asteroid'
      || headings(1) !== 'Number and Name|(km)|(10¹⁵kg)|Period|Period|Class|Axis|Eccentricity|Inclination|Number and Name') {
    throw new Error('Unexpected NSSDCA asteroid sheet headings or units');
  }
  const data = rows.map(row => row.querySelectorAll('td').map(cellText));
  function read(number: string, name: string): Facts {
    const row = data.find(c => c[0] === number && c[1] === name);
    if (!row || row[10] !== number || row[11] !== name) throw new Error('Missing asteroid row for ' + name);
    return {
      massKg: fact(scaled(numberIn(row[3]!, scalar, name), 1e15), 'Approximate mass.'),
      siderealRotationHours: fact(numberIn(row[4]!, /^([\d.]+) hrs$/, name)),
      orbitalPeriodYears: fact(numberIn(row[5]!, /^([\d.]+) yrs$/, name), epoch),
      semiMajorAxisAu: fact(numberIn(row[7]!, /^([\d.]+) AU$/, name), epoch),
      orbitalEccentricity: fact(numberIn(row[8]!, scalar, name), epoch),
      orbitalInclinationDeg: fact(numberIn(row[9]!, /^([\d.]+) deg$/, name), epoch),
    };
  }
  return { ceres: read('1', 'Ceres'), vesta: read('4', 'Vesta') };
}

export function parseGravityConstant(html: string): number {
  const row = parseHtml(html).querySelectorAll('tr').map(t => t.querySelectorAll('td').map(cellText))
    .find(c => c[0] === 'Newtonian constant of gravitation' && c[1] === 'G');
  const mantissa = numberIn(row?.[2] ?? '', /^(\d+\.\d+) \(± [\d.]+\) x 10-11 kg-1 m3 s-2$/, 'JPL gravitational constant');
  if (mantissa <= 0) throw new Error('Invalid JPL gravitational constant');
  return mantissa * 1e-11;
}

export function checkedDescription(id: keyof typeof quotes, html: string): Body['description'] {
  const text = quotes[id].description;
  if (!quoteOnPage(text, pageText(html))) throw new Error(id + ': missing NASA description');
  return { text, sourceId: 'nasa-science-' + id };
}

/** Read the metric quantities from the verified NASA sentences, keeping rounded values approximate. */
export function outerFacts(id: 'eris' | 'makemake' | 'haumea', html: string): { facts: Facts; diameterKm: number } {
  const q = quotes[id];
  const page = pageText(html);
  for (const [key, sentence] of Object.entries(q)) {
    if (!quoteOnPage(sentence, page)) throw new Error(id + ': missing NASA ' + key + ' sentence');
  }
  const fact = cite('nasa-science-' + id);
  const diameterKm = numberIn(q.diameter, /\((?:about )?([\d,]+) kilometers\)/, id);
  const hours = numberIn(q.rotation.replace('22 and a half', '22.5'), /every ([\d.]+) hours/, id);
  const count = /has two known moons/.test(q.moons) ? 2 : /has (?:one provisional|a very small) moon/.test(q.moons) ? 1 : null;
  if (!count || !/(?:no known rings|to have rings)/.test(q.rings)) throw new Error(id + ': unexpected moons or rings sentence');
  const facts: Facts = {
    [q.diameter.includes('equatorial') ? 'equatorialDiameterKm' : 'diameterKm']: fact(diameterKm, 'Approximate diameter.'),
    meanDistanceFromSunKm: fact(scaled(numberIn(q.distance, /\(([\d.]+) billion kilometers\)/, id), 1e9), 'Approximate distance.'),
    orbitalPeriodYears: fact(numberIn(q.year, /takes (\d+) Earth years/, id), 'Approximate period.'),
    siderealRotationHours: fact(hours, 'Approximate period. This model has no orientation data.'),
    moonCount: fact(count, id === 'makemake' ? 'Provisional moon.' : undefined),
    hasRingSystem: fact(q.rings.includes('to have rings'), id === 'haumea' ? 'The ring is omitted from this model.' : undefined),
  };
  return { facts, diameterKm };
}
