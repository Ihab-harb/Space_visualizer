import { expect, it } from 'vitest';
import { createCatalog } from './catalog';
import { searchCatalog } from './search';
import { filterSmallBodies, parseSmallFilter } from './smallBodyFilter';
import { makeCatalogFiles, makeTableBody } from '../../test/fixtures';

const files = makeCatalogFiles();
const small = (id: string, group: 'near-earth' | 'comet' | 'main-belt') => {
  const b = makeTableBody();
  b.id = id;
  b.name = id;
  b.category = group === 'comet' ? 'comet' : 'asteroid';
  b.orbit.smallBody = { group, fullName: id, designation: id, orbitClass: 'test', epochJdTdb: 2461317.5 };
  return b;
};
const vesta = small('vesta', 'main-belt');
delete vesta.orbit.smallBody;
files.bodies.bodies.push(vesta, small('eros','near-earth'), small('halley','comet'), small('pallas','main-belt'));
const all = createCatalog(files.regions, files.sources, [files.bodies]);
all.search.places.push({ name: 'Rheasilvia', id: 'rheasilvia', bodyId: 'vesta' });

it.each([
  ['all', ['vesta','eros','halley','pallas']], ['none', []], ['near-earth', ['eros']],
  ['main-belt', ['vesta','pallas']], ['comet', ['halley']],
] as const)('keeps %s consistent across search, places, bodies and ids', (value, ids) => {
  const result = filterSmallBodies(all, value);
  expect(result.bodies.filter(b => ['asteroid','comet'].includes(b.category)).map(b => b.id)).toEqual(ids);
  expect(result.bodyById.has('sun')).toBe(true);
  expect(result.bodyById.has('earth')).toBe(true);
  expect(result.search.bodies.map(b => b.id)).toEqual(result.bodies.map(b => b.id));
  expect(searchCatalog(result.search, 'Rheasilvia').length).toBe(Number(result.bodyById.has('vesta')));
  expect(result.ephemerisTables).toBe(all.ephemerisTables);
});
it('rejects unknown query values without hiding objects', () => {
  expect(parseSmallFilter('toString')).toBe('all');
  expect(parseSmallFilter('bad')).toBe('all');
  expect(parseSmallFilter('comet')).toBe('comet');
  expect(filterSmallBodies(all, 'all')).toBe(all);
});
