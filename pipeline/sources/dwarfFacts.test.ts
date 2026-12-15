import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import quotes from '../reference/dwarf-facts.json' with { type: 'json' };
import { asteroidFacts, outerFacts, parseGravityConstant, plutoFacts } from './dwarfFacts';

const pluto = readFileSync('pipeline/fixtures/plutofact.html', 'utf8');
const asteroids = readFileSync('pipeline/fixtures/asteroidfact.html', 'utf8');

it('distinguishes Pluto from the Earth column and the separate Charon block', () => {
  const pair = plutoFacts(pluto);
  expect(pair.pluto.massKg?.value).toBe(1.303e22);
  expect(pair.pluto.siderealRotationHours?.value).toBe(-153.2928);
  expect(pair.pluto.perihelionKm?.value).toBe(4434987000);
  expect(pair.pluto.hasRingSystem?.value).toBe(false);
  expect(pair.charon.massKg?.value).toBe(1.586e21);
  expect(pair.charon.meanDistanceFromParentKm?.value).toBe(19596);
  expect(pair.charon.siderealRotationHours?.value).toBeCloseTo(153.2928);
  expect(pair.charon.orbitalEccentricity?.value).toBe(0);
  expect(pair.charon.orbitalPeriodDays?.sourceId).toBe('nssdca-pluto-fact-sheet');
});

it('rejects changed scales, swapped headings and missing Charon rows', () => {
  for (const [before, after] of [['24</sup>', '25</sup>'], ['21</sup>', '22</sup>'], ['Pluto &nbsp;', 'Mars &nbsp;'],
    ['distance from Pluto (km)', 'distance from Pluto (m)'], ['Charon (P1)', 'Styx (P5)']] as const) {
    expect(() => plutoFacts(pluto.replace(before, after)), before).toThrow();
  }
});

it('reads the numbered Ceres and Vesta rows and checks the units', () => {
  const pair = asteroidFacts(asteroids);
  expect(pair.ceres.massKg?.value).toBe(9.393e20);
  expect(pair.ceres.semiMajorAxisAu?.value).toBe(2.768);
  expect(pair.ceres.siderealRotationHours?.value).toBe(9.074);
  expect(pair.vesta.orbitalPeriodYears?.value).toBe(3.63);
  expect(pair.vesta.orbitalInclinationDeg?.value).toBe(7.14);
  for (const [from, to] of [['15</sup>', '18</sup>'], ['4</td>', '5</td>'], ['5.342 hrs', '5.342 days'], ['~Mass', 'GM']] as const) {
    expect(() => asteroidFacts(asteroids.replace(from, to)), from).toThrow();
  }
});

it('reads G from the JPL row in SI and rejects other units', () => {
  const html = readFileSync('pipeline/fixtures/jpl-astro-par.html', 'utf8');
  expect(parseGravityConstant(html)).toBeCloseTo(6.67430e-11, 20);
  expect(() => parseGravityConstant(html.replace('kg', 'g'))).toThrow();
});

it.each(['eris', 'makemake', 'haumea'] as const)('requires the complete NASA sentences for %s', id => {
  const q = quotes[id];
  const text = Object.values(q).join(' ');
  expect(() => outerFacts(id, text.replace(q.rotation, ''))).toThrow(/rotation/);
  expect(() => outerFacts(id, text.replace(q.diameter, q.diameter.replace('kilometers', 'miles')))).toThrow(/diameter/);
  expect(outerFacts(id, text).facts.hasRingSystem?.value).toBe(id === 'haumea');
});
