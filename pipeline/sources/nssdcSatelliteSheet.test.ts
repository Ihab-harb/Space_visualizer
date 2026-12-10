import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SATELLITE_SHEETS, planetSheetSpec, satelliteSheetSpec, satelliteSheetUrl } from './registry';
import { SATELLITE_SYNC_NOTE, parseMarsSatellites, parseSatelliteSheet, readSatelliteSyncNote } from './nssdcSatelliteSheet';

const read = (f: string) => readFileSync(`pipeline/fixtures/${f}`, 'utf8');
const jovian = read('joviansatfact.html');
const saturnian = read('saturniansatfact.html');
const neptunian = read('neptuniansatfact.html');
const mars = read('planets/marsfact.html');

describe('parseSatelliteSheet', () => {
  it('reads Io from both tables', () => {
    expect(parseSatelliteSheet(jovian).get('io')).toEqual({
      name: 'Io', massKg: 8.932e22, radiusText: '1821.5', radiiKm: null, densityKgM3: 3530, albedo: 0.62,
      semiMajorAxisKm: 421800, orbitalPeriodDays: 1.769138, retrograde: false, rotation: { kind: 'synchronous' },
      inclinationDeg: 0.04, eccentricity: 0.004,
    });
  });

  it('removes thousands commas', () => {
    expect(parseSatelliteSheet(saturnian).get('titan')?.massKg).toBeCloseTo(1.3455e23, -15);
    expect(parseSatelliteSheet(saturnian).get('titan')?.semiMajorAxisKm).toBe(1221870);
  });

  it('reads three radii', () => {
    const mimas = parseSatelliteSheet(saturnian).get('mimas')!;
    expect(mimas.radiusText).toBe('208 x 197 x 191');
    expect(mimas.radiiKm).toEqual([208, 197, 191]);
  });

  it('keeps a two-value albedo as text', () => {
    expect(parseSatelliteSheet(saturnian).get('iapetus')?.albedo).toBe('0.05 / 0.5');
    // The scaled mass has no float noise: 1.81 x 10^21, not 1.8100000000000003e+21.
    expect(parseSatelliteSheet(saturnian).get('iapetus')?.massKg).toBe(1.81e21);
  });

  it('reads a retrograde orbit', () => {
    const triton = parseSatelliteSheet(neptunian).get('triton')!;
    expect(triton.orbitalPeriodDays).toBe(5.876854);
    expect(triton.retrograde).toBe(true);
    expect(triton.inclinationDeg).toBe(157.345);
    expect(triton.massKg).toBe(2.14e22);
    expect(triton.semiMajorAxisKm).toBe(354760);
  });

  it('takes the mass and distance scales from the column headers (row 155)', () => {
    const scaled = jovian.replace('Mass<br />(10<sup>20</sup> kg)', 'Mass<br />(10<sup>21</sup> kg)');
    expect(scaled).not.toBe(jovian);
    expect(parseSatelliteSheet(scaled).get('io')?.massKg).toBeCloseTo(8.932e23, -10);
    const km = jovian.replace('axis<br />(10<sup>3</sup>km)', 'axis<br />(10<sup>4</sup>km)');
    expect(km).not.toBe(jovian);
    expect(parseSatelliteSheet(km).get('io')?.semiMajorAxisKm).toBe(4218000);
  });

  it('throws on an unknown unit header', () => {
    const bad = jovian.replace('Mass<br />(10<sup>20</sup> kg)', 'Mass<br />(10<sup>x</sup> kg)');
    expect(() => parseSatelliteSheet(bad)).toThrow(/NSSDCA satellite sheet: unknown unit "Mass \(10x kg\)"/);
  });
});

describe('parseMarsSatellites', () => {
  it('reads Phobos and Deimos', () => {
    const m = parseMarsSatellites(mars);
    expect(m.get('phobos')).toMatchObject({
      name: 'Phobos', massKg: 1.06e16, semiMajorAxisKm: 9378, orbitalPeriodDays: 0.31891, rotation: { kind: 'days', days: 0.31891 },
      radiiKm: [13.0, 11.4, 9.1], densityKgM3: 1900, albedo: 0.07, inclinationDeg: 1.08, eccentricity: 0.0151, retrograde: false,
    });
    expect(m.get('deimos')?.eccentricity).toBe(0.0005);
    expect(m.get('deimos')?.massKg).toBe(2.4e15);
  });

  it('throws on an unknown mass unit', () => {
    expect(() => parseMarsSatellites(mars.replace('Mass (10<sup>15</sup> kg)', 'Mass (10<sup>q</sup> kg)'))).toThrow(/unknown unit/);
  });
});

describe('sync footnote', () => {
  it('is found on the pages', () => {
    expect(SATELLITE_SYNC_NOTE).toBe('S indicates synchronous rotation - the rotation period is the same as the orbital period');
    for (const page of [jovian, saturnian, neptunian]) expect(readSatelliteSyncNote(page)).toBe(SATELLITE_SYNC_NOTE);
  });

  it('throws when the footnote is missing', () => {
    expect(() => readSatelliteSyncNote(jovian.replace('S indicates synchronous rotation', 'S indicates something'))).toThrow(/synchronous/);
  });
});

describe('satellite sheet registry', () => {
  it('maps bodies to pages and sources', () => {
    expect(SATELLITE_SHEETS).toEqual({ mars: 'marsfact.html', jupiter: 'joviansatfact.html', saturn: 'saturniansatfact.html', neptune: 'neptuniansatfact.html' });
    expect(satelliteSheetUrl('jupiter')).toBe('https://nssdc.gsfc.nasa.gov/planetary/factsheet/joviansatfact.html');
    expect(satelliteSheetSpec('saturn', 'Saturnian').id).toBe('nssdca-saturnian-satellite-fact-sheet');
    expect(satelliteSheetSpec('jupiter', 'Jovian').id).toBe('nssdca-jovian-satellite-fact-sheet');
    expect(satelliteSheetSpec('neptune', 'Neptunian').id).toBe('nssdca-neptunian-satellite-fact-sheet');
  });

  it('does not take the id from the free-text title', () => {
    expect(satelliteSheetSpec('jupiter', 'Jupiter').id).toBe('nssdca-jovian-satellite-fact-sheet');
    expect(satelliteSheetSpec('saturn', 'x').id).toBe('nssdca-saturnian-satellite-fact-sheet');
    expect(satelliteSheetSpec('neptune', 'Neptune').id).toBe('nssdca-neptunian-satellite-fact-sheet');
    expect(satelliteSheetSpec('jupiter', 'Jupiter').url).toBe(satelliteSheetUrl('jupiter'));
    expect(satelliteSheetSpec('mars', 'Mars')).toEqual(planetSheetSpec('mars', 'Mars'));
  });
});
