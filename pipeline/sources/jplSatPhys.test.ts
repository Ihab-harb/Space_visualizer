import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseSatellitePhysical } from './jplSatPhys';
import { SOURCE_SPECS } from './registry';

const table = parseSatellitePhysical(readFileSync('pipeline/fixtures/jpl-sats-phys.html', 'utf8'));

describe('parseSatellitePhysical', () => {
  it('reads Phobos', () => {
    const phobos = table.get(401)!;
    expect(phobos.gm).toEqual({ value: 0.0007087, sigma: 0.0000006, ref: 'MAR097' });
    expect(phobos.meanRadiusKm.value).toBe(11.08);
    expect(phobos.meanRadiusKm.sigma).toBe(0.04);
  });

  it('reads Io', () => {
    expect(table.get(501)?.meanRadiusKm).toMatchObject({ value: 1821.49, sigma: 0.5 });
    expect(table.get(501)?.densityGcm3.value).toBe(3.5276);
  });

  it('has every one of the eleven moons', () => {
    for (const id of [401, 402, 501, 502, 503, 504, 601, 602, 606, 608, 801]) expect(table.has(id)).toBe(true);
  });

  it('throws on a page with no rows', () => {
    expect(() => parseSatellitePhysical('<table></table>')).toThrow(/JPL satellite physical parameters/);
  });
});

describe('registry', () => {
  it('lists the JPL page', () => {
    expect(SOURCE_SPECS.jplSatPhys).toMatchObject({ id: 'jpl-sats-phys', url: 'https://ssd.jpl.nasa.gov/sats/phys_par/' });
  });
});
