import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseSatellitePhysical } from './jplSatPhys';
import { SOURCE_SPECS } from './registry';

const page = readFileSync('pipeline/fixtures/jpl-sats-phys.html', 'utf8');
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

  it('skips only the n/a rows (Nereid, 802)', () => {
    expect(table.has(802)).toBe(false);
    const rows = page.split(/<tr\b[^>]*>/i).filter((r) => /<td class="text-left">/.test(r));
    const na = rows.filter((r) => />\s*n\/a\s*</i.test(r)).length;
    expect(na).toBeGreaterThan(0);
    expect(table.size).toBe(rows.length - na);
  });

  it('throws when a header column is renamed or missing', () => {
    expect(() => parseSatellitePhysical(page.replace('Mean Radius&nbsp; (km)', 'Mean Radius&nbsp; (m)'))).toThrow(/mean radius/i);
    expect(() => parseSatellitePhysical(page.replace('Mean Density&nbsp; (g/cm<sup>3</sup>)', 'Bulk&nbsp; (g/cm<sup>3</sup>)'))).toThrow(/density/i);
    expect(() => parseSatellitePhysical(page.replace(/GM&nbsp; \(km<sup>3<\/sup>\/s<sup>2<\/sup>\)/, 'GM'))).toThrow(/GM/);
  });

  it('throws naming a data row with the wrong cell count', () => {
    const broken = page.replace(/<td class="text-center">\s*0\.00135\s*/, '');
    expect(broken).not.toBe(page);
    expect(() => parseSatellitePhysical(broken)).toThrow(/Io|501/);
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
