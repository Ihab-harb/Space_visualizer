import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DESCRIPTION_PAGES } from '../sources/nasaScience';
import { EXHIBIT_PENDING, MOON_SPECS } from './moonSpecs';

describe('MOON_SPECS', () => {
  it('lists the eleven moons of spec §3, in order, with unique ids', () => {
    expect(MOON_SPECS.map((m) => m.id)).toEqual(['phobos', 'deimos', 'io', 'europa', 'ganymede', 'callisto', 'mimas', 'enceladus', 'titan', 'iapetus', 'triton']);
    expect(new Set(MOON_SPECS.map((m) => m.id)).size).toBe(11);
    expect(new Set(MOON_SPECS.map((m) => m.naifId)).size).toBe(11);
  });

  it('matches spec §3 for NAIF id, parent, system barycentre and sheet', () => {
    const table = MOON_SPECS.map((m) => [m.id, m.naifId, m.parentId, m.systemNaifId, m.sheet]);
    expect(table).toEqual([
      ['phobos', 401, 'mars', 4, 'mars'], ['deimos', 402, 'mars', 4, 'mars'],
      ['io', 501, 'jupiter', 5, 'jupiter'], ['europa', 502, 'jupiter', 5, 'jupiter'], ['ganymede', 503, 'jupiter', 5, 'jupiter'], ['callisto', 504, 'jupiter', 5, 'jupiter'],
      ['mimas', 601, 'saturn', 6, 'saturn'], ['enceladus', 602, 'saturn', 6, 'saturn'], ['titan', 606, 'saturn', 6, 'saturn'], ['iapetus', 608, 'saturn', 6, 'saturn'],
      ['triton', 801, 'neptune', 8, 'neptune'],
    ]);
  });

  it('has a committed table, a check file and a NASA Science page for each moon', () => {
    for (const { id } of MOON_SPECS) {
      expect(existsSync(`public/data/solar-system/ephemeris/${id}.json`), id).toBe(true);
      expect(existsSync(`pipeline/reference/ephemeris-checks/${id}.json`), id).toBe(true);
      expect(DESCRIPTION_PAGES, id).toHaveProperty(id);
    }
  });

  it('starts with every moon Exhibit-pending', () => {
    expect([...EXHIBIT_PENDING]).toEqual(MOON_SPECS.map((m) => m.id));
  });
});
