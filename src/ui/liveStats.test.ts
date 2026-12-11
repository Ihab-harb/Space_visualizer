import { describe, expect, it } from 'vitest';
import type { EphemerisTable } from '../core/catalog/schema';
import { createCatalog } from '../core/catalog/catalog';
import { makeCatalogFiles, makeEllipseMoon, makeEllipseTable, makeMoon, makeMoonTable, MOON_TABLE_RANGE } from '../test/fixtures';
import { bodyState } from '../core/ephemeris/state';
import { systemState } from '../core/ephemeris/system';
import { distance } from '../core/math/vec3';
import { citationModel } from './citations';
import { liveStats, outOfRangeNote } from './liveStats';

const f = makeCatalogFiles();
const catalog = createCatalog(f.regions, f.sources, [f.bodies]);

describe('liveStats', () => {
  it('gives distances from the Sun and Earth plus light time, cited to the position model', () => {
    const s = liveStats(catalog, catalog.bodyById.get('jupiter')!, 2451545);
    expect(s.fromSunKm).toBeGreaterThan(7e8);
    expect(s.fromEarthKm).toBeGreaterThan(5e8);
    expect(s.lightTimeS).toBeCloseTo(s.fromEarthKm! / 299792.458, 6);
    expect(s.sourceId).toBe('jpl-approx-pos');
  });
  it('has no distance to itself and cites Earth’s model for the fixed Sun', () => {
    expect(liveStats(catalog, catalog.bodyById.get('earth')!, 2451545).fromEarthKm).toBeNull();
    const sun = liveStats(catalog, catalog.bodyById.get('sun')!, 2451545);
    expect(sun.fromSunKm).toBeNull();
    expect(sun.sourceId).toBe('jpl-approx-pos');
  });
});

describe('liveStats for the Moon', () => {
  const mf = makeCatalogFiles();
  mf.bodies.bodies.push(makeMoon());
  const moonCatalog = createCatalog(mf.regions, mf.sources, [mf.bodies], new Map([['moon', makeMoonTable()]]));
  it("gives the Moon's distance from Earth near 384,400 km, and from its parent", () => {
    const s = liveStats(moonCatalog, moonCatalog.bodyById.get('moon')!, 2451545 + 3);
    expect(s.fromEarthKm!).toBeGreaterThan(356000);
    expect(s.fromEarthKm!).toBeLessThan(407000);
    expect(s.fromParentKm).toBeCloseTo(s.fromEarthKm!, 6);
    expect(s.sourceId).toBe('jpl-horizons');
  });
  it('cites the mean elements, not Horizons, for dates outside the table', () => {
    const moon = moonCatalog.bodyById.get('moon')!;
    const out = liveStats(moonCatalog, moon, MOON_TABLE_RANGE.to + 100);
    expect(out.sourceId).toBe('jpl-sats-elem');
    expect(liveStats(moonCatalog, moon, MOON_TABLE_RANGE.to - 1).sourceId).toBe('jpl-horizons');
  });
  it('keeps the citation numbering the same across the table edge', () => {
    const moon = moonCatalog.bodyById.get('moon')!;
    const inside = citationModel(moonCatalog, moon);
    expect(inside.order).toContain('jpl-sats-elem');
    expect(inside.order).toContain('jpl-horizons');
    const after = liveStats(moonCatalog, moon, MOON_TABLE_RANGE.to + 100).sourceId!;
    expect(inside.numbers.get(after)).toBeGreaterThan(0);
  });
  it('gives the Moon a phase and gives planets none', () => {
    const phase = liveStats(moonCatalog, moonCatalog.bodyById.get('moon')!, 2451545 + 3).phase;
    expect(phase).not.toBeNull();
    expect(phase!.illuminatedFraction).toBeGreaterThanOrEqual(0);
    expect(phase!.illuminatedFraction).toBeLessThanOrEqual(1);
    expect(liveStats(moonCatalog, moonCatalog.bodyById.get('jupiter')!, 2451545).phase).toBeNull();
  });
  it('has no parent distance for a planet whose parent is the Sun', () => {
    expect(liveStats(moonCatalog, moonCatalog.bodyById.get('jupiter')!, 2451545).fromParentKm).toBeNull();
  });
  it('measures Earth from the Sun using the Earth that is off the barycentre', () => {
    const e = liveStats(moonCatalog, moonCatalog.bodyById.get('earth')!, 2451545 + 3);
    expect(e.fromSunKm).not.toBeNull();
    const jd = 2451545 + 3;
    const states = systemState(moonCatalog.bodies, moonCatalog.ephemerisTables, jd);
    const emb = bodyState(moonCatalog.bodyById.get('earth')!, jd).positionKm;
    const offset = distance(emb, states.get('earth')!.positionKm);
    const moon = moonCatalog.bodyById.get('moon')!;
    const r = distance(states.get('moon')!.positionKm, states.get('earth')!.positionKm);
    const mu = Number((moon.orbit as { barycentre: { massRatio: { value: number } } }).barycentre.massRatio.value);
    expect(Math.abs(offset - mu * r) / (mu * r)).toBeLessThan(1e-6);
  });
});

describe('liveStats for a moon of another planet', () => {
  const jf = makeCatalogFiles();
  jf.bodies.bodies.push(makeMoon(), makeEllipseMoon('io', 'jupiter'));
  const ioFile = { ...makeEllipseTable(), startJdTdb: MOON_TABLE_RANGE.from };
  const c = createCatalog(jf.regions, jf.sources, [jf.bodies], new Map<string, EphemerisTable>([['moon', makeMoonTable()], ['io', ioFile]]));
  const io = c.bodyById.get('io')!;

  it('gives a phase only for the Moon', () => {
    const jd = MOON_TABLE_RANGE.from + 3;
    expect(liveStats(c, c.bodyById.get('moon')!, jd).phase).not.toBeNull();
    expect(liveStats(c, io, jd).phase).toBeNull();
    expect(liveStats(c, c.bodyById.get('jupiter')!, jd).phase).toBeNull();
  });
  it('is in range inside the table and gives the distance from the parent', () => {
    const s = liveStats(c, io, MOON_TABLE_RANGE.from + 3);
    expect(s.inRange).toBe(true);
    expect(s.fromParentKm).toBeGreaterThan(4e5);
  });
  it('is out of range, with no distances, past the table end', () => {
    const s = liveStats(c, io, MOON_TABLE_RANGE.from + 100);
    expect(s).toMatchObject({ inRange: false, fromParentKm: null, fromEarthKm: null, fromSunKm: null, lightTimeS: null, phase: null, sourceId: null });
  });
  it('is in range for the Moon past its table (mean elements) and for planets', () => {
    expect(liveStats(c, c.bodyById.get('moon')!, MOON_TABLE_RANGE.to + 100).inRange).toBe(true);
    expect(liveStats(c, c.bodyById.get('jupiter')!, 2451545).inRange).toBe(true);
  });
  it('words the out-of-range note from the years of the table range', () => {
    expect(outOfRangeNote(io)).toBe('Position known from 2000 to 2000 only.');
  });
});
