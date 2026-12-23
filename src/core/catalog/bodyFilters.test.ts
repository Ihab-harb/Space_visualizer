import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { createCatalog } from './catalog';
import { searchCatalog } from './search';
import { filterCatalog, parseFilters, writeFilters, type BodyFilters } from './bodyFilters';
import type { EphemerisTable } from './schema';

const read = (name: string) => JSON.parse(readFileSync('public/data/' + name + '.json', 'utf8'));
const file = read('solar-system/bodies');
const tables = new Map<string, EphemerisTable>();
for (const b of file.bodies) if (b.orbit.table) tables.set(b.id, read('solar-system/ephemeris/' + b.id));
const all = createCatalog(read('regions'), read('sources'), [file], tables, read('solar-system/search'));
const ids = (filters: BodyFilters, jd = 2461317.5) => filterCatalog(all, filters, 'all', jd).bodies.map(b => b.id);

it('preserves the unfiltered fast path and combines category, group and size', () => {
  expect(filterCatalog(all, {}, 'all', 2451545)).toBe(all);
  const visible = filterCatalog(all, { categories: ['asteroid'], radius: { max: 9 } }, 'near-earth', 2451545);
  expect([...visible.bodyById.keys()]).toEqual(['eros', 'itokawa', 'ryugu']);
  expect(searchCatalog(visible.search, 'Rheasilvia')).toHaveLength(0);
  expect(searchCatalog(visible.search, '162173')[0]?.bodyId).toBe('ryugu');
  expect(searchCatalog(visible.search, '433')[0]?.bodyId).toBe('eros');
  expect(ids({ radius: { min: 8.42, max: 8.42 } })).toEqual(['eros']);
  expect(ids({ categories: [] })).toEqual([]);
});

it('keeps parentless bodies and missing periods distinct from zero', () => {
  expect(ids({ parent: 'earth' })).toEqual(['moon']);
  expect(ids({ parent: 'earth', unknown: ['parent'] })).toEqual(['sun', 'moon']);
  expect(ids({ period: { max: 0 } })).toEqual([]);
  expect(ids({ period: { max: 0 }, unknown: ['period'] })).toContain('vesta');
  expect(ids({ period: { max: 1 }, parent: 'mars' })).toEqual(['phobos']);
});

it('indexes only structured discovery dates and combines unknown switches independently', () => {
  expect(ids({ year: { min: 1877, max: 1877 } })).toEqual(['phobos', 'deimos']);
  expect(ids({ year: { min: 2005 }, categories: ['dwarf-planet'] })).toEqual(['eris']);
  expect(ids({ year: { min: 2005 }, categories: ['dwarf-planet'], unknown: ['year'] })).toEqual(['eris', 'makemake', 'haumea']);
  expect(ids({ year: { min: 2005 }, period: { max: 0 }, unknown: ['period'] })).toEqual(['eris']);
});

it('uses full-system positions at the date, including moons with hidden parents', () => {
  expect(ids({ parent: 'earth', distance: { min: .9, max: 1.1 } })).toEqual(['moon']);
  expect(ids({ distance: { max: 0 } }, 2433282.5)).toEqual(['sun']);
  expect(ids({ distance: { max: 0 }, unknown: ['distance'] }, 2433282.5)).toContain('halley');
  expect(ids({ categories: ['planet'], distance: { min: .99, max: 1.01 } }, 2451545)).not.toContain('earth');
  expect(ids({ categories: ['planet'], distance: { min: .99, max: 1.01 } }, 2451635)).toContain('earth');
});

it('round trips bounds and empty sets, rejects malformed fields and retains other query state', () => {
  const p = new URLSearchParams('small=comet&pause=1');
  const f: BodyFilters = { categories: [], period: { min: 0, max: 12 }, unknown: ['period'], parent: 'sun' };
  writeFilters(p, f);
  expect(parseFilters(p)).toEqual(f);
  writeFilters(p, {});
  expect(p.toString()).toBe('small=comet&pause=1');
  expect(parseFilters(new URLSearchParams('cat=bad&year=1.1,2&radius=9,2&distance=,NaN&period=1,&parent=__proto__'))).toEqual({ period: { min: 1 } });
});
